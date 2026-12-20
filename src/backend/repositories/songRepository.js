import { supabase } from '../../database/supabaseClient.js';
import { demoSongs } from '../data/demoSongs.js';
import { isSupportedLegacyManagedAudioUrl } from '../services/managedMediaAdapter.js';
import { isCatalogItemAvailable, isCatalogPlaybackEligible } from '../utils/songPlayback.js';
import { addSongCredits } from './songCredits.js';

// Tra cứu bài hát cho trình phát (Group 040).
// Thứ tự: bảng `songs` trên Supabase (khi đã cấu hình và đã có bảng) -> danh mục demo.
// Schema thật (scripts/seedMusicCatalog.js, searchRepository): songs(song_id, title, album_id,
// audio_url = URL Cloudinary, duration, genre, total_plays, image_url) -> albums -> artists.

const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);
const INVALID_INPUT_CODES = new Set(['22P02']); // ví dụ: song_id là bigint nhưng mã truyền vào là 't1'
const MISSING_RELATION_CODES = new Set(['42703', 'PGRST200']); // thiếu cột hoặc quan hệ để nhúng album/nghệ sĩ
const SONG_SELECT = '*, song_id:song_id::text, management_artist_id:management_artist_id::text, albums(album_id, title, image_url, release_date, artists(artist_id:artist_id::text, name))';

let songsTableMissing = false;

export class SongLookupError extends Error {
  constructor(cause) {
    super('Không tra cứu được bài hát.');
    this.name = 'SongLookupError';
    this.cause = cause;
  }
}

export function parseDurationSeconds(value) {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  if (/^\d+(\.\d+)?$/.test(value.trim())) return Number(value);
  const parts = value.trim().split(':').map(Number);
  if (parts.length < 2 || parts.some((part) => !Number.isFinite(part))) return null;
  return parts.reduce((total, part) => total * 60 + part, 0);
}

const relation = (value) => (Array.isArray(value) ? value[0] ?? null : value ?? null);

const normalizeLegacySourceUrl = (row) => {
  const raw = row.audio_url ?? row.file_url ?? null;
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return isSupportedLegacyManagedAudioUrl(trimmed) ? trimmed : null;
};

export function normalizeSong(row) {
  const album = relation(row.albums);
  const artist = relation(row.artists) ?? relation(album?.artists);
  const managed = row.management_artist_id != null;
  const legacySourceUrl = managed ? normalizeLegacySourceUrl(row) : null;

  const song = {
    song_id: String(row.song_id ?? row.id),
    title: row.title ?? '',
    artist: artist?.name ?? row.artist ?? row.artist_name ?? null,
    artist_id: artist?.artist_id != null ? String(artist.artist_id) : null,
    album: album?.title ?? row.album ?? row.album_title ?? null,
    album_id: row.album_id != null ? String(row.album_id) : null,
    genre: row.genre ?? null,
    duration: parseDurationSeconds(row.duration ?? row.duration_seconds),
    cover_url: row.image_url ?? album?.image_url ?? null,
    release_date: album?.release_date ? String(album.release_date).slice(0, 10) : '',
    track_number: row.track_number ?? null,
    audio_url: managed ? null : (row.audio_url ?? row.file_url ?? null),
    lyrics: typeof row.lyrics === 'string' ? row.lyrics : null,
    managed,
    management_artist_id: managed ? String(row.management_artist_id) : null,
    is_active: isCatalogItemAvailable(row) && (!managed || (row.artist_preference === 'active' && row.manager_public === true)) &&
      (row.is_active ?? (row.status ? row.status === 'active' : true)),
    source: 'database',
  };

  Object.defineProperties(song, {
    has_legacy_audio: { value: Boolean(legacySourceUrl), enumerable: false },
    _legacyAudioUrl: { value: legacySourceUrl, enumerable: false },
  });

  return song;
}

async function withManagerVisibility(rows, client = supabase) {
  const ids=[...new Set(rows.filter(row=>row.management_artist_id!=null).map(row=>String(row.management_artist_id)))];
  if(!ids.length)return rows;
  const {data,error}=await client.from('artist_profile_public').select('id:id::text').in('id',ids);
  if(error && !MISSING_TABLE_CODES.has(error.code))throw new SongLookupError(error);
  const visible=new Set((data || []).map(row=>String(row.id)));
  return rows.map(row=>({...row,manager_public:row.management_artist_id!=null && visible.has(String(row.management_artist_id))}));
}

let embedUnavailable = false;

// Lấy kèm album/nghệ sĩ; nếu Supabase chưa có quan hệ để nhúng thì đọc riêng bảng songs.
async function selectSongs(applyFilter, client = supabase, table = 'songs') {
  let withEmbed = !embedUnavailable;
  let withManagerId = true;
  while (true) {
    const select = withEmbed
      ? (withManagerId ? SONG_SELECT : SONG_SELECT.replace('management_artist_id:management_artist_id::text, ', ''))
      : `*, song_id:song_id::text${withManagerId ? ', management_artist_id:management_artist_id::text' : ''}`;
    const result = await applyFilter(client.from(table).select(select));
    if (!result.error) return result;
    if (result.error.code === '42703' && withManagerId &&
        result.error.message?.includes('management_artist_id')) {
      withManagerId = false;
      continue;
    }
    if (withEmbed && MISSING_RELATION_CODES.has(result.error.code)) {
      withEmbed = false;
      embedUnavailable = true;
      continue;
    }
    if (result.error.code === '42703' && withManagerId) {
      withManagerId = false;
      continue;
    }
    return result;
  }
}

// Đọc theo từng trang, sắp theo song_id để không bỏ sót hay lặp bài nào giữa các trang.
async function readActiveSongPages(client, applyFilter, { pageSize = 1000, maxRows = 50000 } = {}) {
  const rows = [];
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const { data, error } = await selectSongs(
      (query) => applyFilter(query).order('song_id', { ascending: true }).range(offset, offset + pageSize - 1),
      client,
    );
    if (error) throw new SongLookupError(error);
    rows.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
  }
  const songs = (await withManagerVisibility(rows, client)).map(normalizeSong).filter((song) => song.is_active);
  return addSongCredits(client, songs);
}

// Toàn bộ bài đang hoạt động (Group 020 xếp hạng trên cả danh mục trước khi cắt theo limit).
export async function listAllCatalogSongs({ client = supabase, pageSize, maxRows } = {}) {
  if (!client) throw new SongLookupError(new Error('Supabase is not configured'));
  return readActiveSongPages(client, (query) => query, { pageSize, maxRows });
}

// Bài đang hoạt động của các album đã chọn (Group 020: album mới trên Home).
export async function listSongsByAlbumIds(albumIds, { client = supabase, pageSize } = {}) {
  const ids = [...new Set((albumIds ?? []).map(String))].filter((id) => /^\d+$/.test(id));
  if (!ids.length) return [];
  if (!client) throw new SongLookupError(new Error('Supabase is not configured'));
  return readActiveSongPages(client, (query) => query.in('album_id', ids), { pageSize });
}

async function findInDatabase(songId, client = supabase) {
  if (!client || songsTableMissing) return { song: null };
  const { data, error } = await selectSongs((query) => query.eq('song_id', songId).maybeSingle(), client);
  if (!error) return { song: data ? normalizeSong((await withManagerVisibility([data], client))[0]) : null };
  if (MISSING_TABLE_CODES.has(error.code)) {
    songsTableMissing = true;
    console.warn('Bảng songs chưa có trên Supabase; trình phát dùng danh mục demo.');
    return { song: null };
  }
  if (INVALID_INPUT_CODES.has(error.code)) return { song: null };
  return { song: null, error };
}

export async function findSongById(songId, { client = supabase, includeCredits = false } = {}) {
  const { song, error } = await findInDatabase(songId, client);
  if (song) return includeCredits ? (await addSongCredits(client, [song]))[0] : song;
  const demo = demoSongs.find((item) => item.song_id === songId);
  if (demo) return { ...demo };
  if (error) throw new SongLookupError(error);
  return null;
}

export async function listCatalogSongs({ limit = 100, offset = 0, client = supabase, managedMediaReady = false, includeUnavailable = false } = {}) {
  if (!client) throw new SongLookupError(new Error('Supabase is not configured'));
  const { data, error } = await selectSongs((query) => query
    .order('total_plays', { ascending: false })
    .order('song_id', { ascending: true })
    .range(offset, offset + limit), client, 'playable_catalog_songs');
  if (error) throw new SongLookupError(error);

  // Advance by view rows so source validation can leave a short page without skipping results.
  const rows = data ?? [];
  const candidates = rows.slice(0, limit).map(row => normalizeSong({ ...row, manager_public: true }));
  const canPlay = (song) => isCatalogPlaybackEligible(song, managedMediaReady);
  const songs = includeUnavailable ? candidates.filter(isCatalogItemAvailable) : candidates.filter(canPlay);
  if (includeUnavailable) {
    for (const song of songs) song.is_playable = canPlay(song) && Boolean(song.managed || song.audio_url);
  }
  return { songs: await addSongCredits(client, songs), hasMore: rows.length > limit };
}

// Chỉ dùng nội bộ tại backend (/stream) để lấy URL nguồn cũ của bài managed chưa có bản ghi upload.
export async function findLegacyAudioUrlBySongId(songId, { client = supabase } = {}) {
  if (!client || songsTableMissing) return null;
  const { data, error } = await selectSongs((query) => query.eq('song_id', songId).maybeSingle(), client);
  if (error || !data) return null;
  return normalizeLegacySourceUrl(data);
}

// Metadata cho nhiều bài (đọc lại lịch sử nghe). Mã không có trong database thì lấy từ danh mục demo;
// lỗi database không chặn việc đọc lịch sử, chỉ làm thiếu metadata.
export async function findSongsByIds(songIds, { client = supabase } = {}) {
  const ids = [...new Set(songIds.map(String))];
  const found = new Map();
  const numericIds = ids.filter((id) => /^\d+$/.test(id));
  if (client && !songsTableMissing && ids.length) {
    let { data, error } = await selectSongs((query) => query.in('song_id', ids), client);
    // Cột song_id kiểu số không nhận mã 't1': thử lại chỉ với các mã dạng số.
    if (error && INVALID_INPUT_CODES.has(error.code) && numericIds.length) {
      ({ data, error } = await selectSongs((query) => query.in('song_id', numericIds), client));
    }
    if (error) console.warn('Không đọc được metadata bài hát cho lịch sử nghe:', error.message);
    const songs = (await withManagerVisibility(data ?? [], client)).map(normalizeSong);
    for (const song of await addSongCredits(client, songs)) found.set(song.song_id, song);
  }
  for (const id of ids) {
    if (found.has(id)) continue;
    const demo = demoSongs.find((item) => item.song_id === id);
    if (demo) found.set(id, { ...demo });
  }
  return found;
}
