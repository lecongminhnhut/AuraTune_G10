import { supabase } from '../../database/supabaseClient.js';
import { normalizeSong } from './songRepository.js';
import { addSongCredits } from './songCredits.js';
import { fromPlaylistRow } from './playlistRepository.js';
import { isCatalogItemAvailable as isAvailable, isCatalogPlaybackEligible } from '../utils/songPlayback.js';

// Master catalog fixtures aligned with src/frontend/src/utils/mockData.js
export const CATALOG_SONGS = [
  { id: 't1', song_id: 't1', title: 'Nàng thơ', subtitle: 'Hoàng Dũng', artist: 'Hoàng Dũng', artist_id: 'hoang-dung', album: '25', album_id: 'al-25', genre: 'ballad', duration: 261, total_plays: 1200000, is_active: true, deleted_at: null, image_url: 'rose' },
  { id: 't2', song_id: 't2', title: 'Bước qua mùa cô đơn', subtitle: 'Vũ.', artist: 'Vũ.', artist_id: 'vu', album: 'Một vạn năm', album_id: 'al-mot-van-nam', genre: 'indie', duration: 248, total_plays: 986000, is_active: true, deleted_at: null, image_url: 'night' },
  { id: 't3', song_id: 't3', title: 'Có em', subtitle: 'Madihu, Low G', artist: 'Madihu, Low G', artist_id: 'madihu', album: 'Có em', album_id: 'al-co-em', genre: 'rnb', duration: 224, total_plays: 842000, is_active: true, deleted_at: null, image_url: 'sunset' },
  { id: 't4', song_id: 't4', title: 'Thích em hơi nhiều', subtitle: 'Wren Evans', artist: 'Wren Evans', artist_id: 'wren-evans', album: 'Loi Choi', album_id: 'al-loi-choi', genre: 'vpop', duration: 192, total_plays: 765000, is_active: true, deleted_at: null, image_url: 'violet' },
  { id: 't5', song_id: 't5', title: 'Chuyện rằng', subtitle: 'Thịnh Suy', artist: 'Thịnh Suy', artist_id: 'thinh-suy', album: 'Chuyện rằng', album_id: 'al-chuyen-rang', genre: 'indie', duration: 253, total_plays: 652000, is_active: true, deleted_at: null, image_url: 'ocean' },
  { id: 't6', song_id: 't6', title: 'Tình đắng như ly cà phê', subtitle: '大木, Nân', artist: '大木, Nân', artist_id: 'nan', album: 'Tình đắng', album_id: 'al-tinh-dang', genre: 'vpop', duration: 217, total_plays: 601000, is_active: true, deleted_at: null, image_url: 'forest' },
  { id: 't7', song_id: 't7', title: '3107', subtitle: 'W/n, Duongg, Nâu', artist: 'W/n, Duongg, Nâu', artist_id: 'wn', album: '3107', album_id: 'al-3107', genre: 'rnb', duration: 222, total_plays: 588000, is_active: true, deleted_at: null, image_url: 'aurora' },
  { id: 't8', song_id: 't8', title: 'Midnight Coffee', subtitle: 'AuraTune Studio', artist: 'AuraTune Studio', artist_id: 'auratune-studio', album: 'Lofi bên cửa sổ', album_id: 'al-lofi-cua-so', genre: 'lofi', duration: 204, total_plays: 24000, is_active: true, deleted_at: null, image_url: 'ocean' },
  { id: 't9', song_id: 't9', title: 'Rainy Window', subtitle: 'AuraTune Studio', artist: 'AuraTune Studio', artist_id: 'auratune-studio', album: 'Lofi bên cửa sổ', album_id: 'al-lofi-cua-so', genre: 'lofi', duration: 178, total_plays: 18000, is_active: true, deleted_at: null, image_url: 'night' },
  { id: 't10', song_id: 't10', title: 'Slow Afternoon', subtitle: 'AuraTune Studio', artist: 'AuraTune Studio', artist_id: 'auratune-studio', album: 'Deep Focus', album_id: 'al-deep-focus', genre: 'chill', duration: 252, total_plays: 21000, is_active: true, deleted_at: null, image_url: 'forest' },
  // Deleted/Inactive song fixture for FR-008 hydration testing
  { id: 'deleted-song-99', song_id: 'deleted-song-99', title: 'Deleted Song', is_active: false, deleted_at: '2026-01-01' },
];

export const CATALOG_ALBUMS = [
  { id: 'al-25', title: '25', subtitle: 'Hoàng Dũng', artist_id: 'hoang-dung', release_year: 2022, track_count: 9, cover: 'rose', is_active: true, deleted_at: null },
  { id: 'al-mot-van-nam', title: 'Một vạn năm', subtitle: 'Vũ.', artist_id: 'vu', release_year: 2022, track_count: 8, cover: 'night', is_active: true, deleted_at: null },
  { id: 'al-co-em', title: 'Có em', subtitle: 'Madihu', artist_id: 'madihu', release_year: 2023, track_count: 6, cover: 'sunset', is_active: true, deleted_at: null },
  { id: 'al-loi-choi', title: 'Loi Choi', subtitle: 'Wren Evans', artist_id: 'wren-evans', release_year: 2023, track_count: 10, cover: 'violet', is_active: true, deleted_at: null },
  { id: 'al-chuyen-rang', title: 'Chuyện rằng', subtitle: 'Thịnh Suy', artist_id: 'thinh-suy', release_year: 2020, track_count: 5, cover: 'ocean', is_active: true, deleted_at: null },
  { id: 'al-tinh-dang', title: 'Tình đắng', subtitle: 'Nân', artist_id: 'nan', release_year: 2021, track_count: 4, cover: 'forest', is_active: true, deleted_at: null },
  { id: 'al-3107', title: '3107', subtitle: 'W/n', artist_id: 'wn', release_year: 2019, track_count: 7, cover: 'aurora', is_active: true, deleted_at: null },
  { id: 'al-lofi-cua-so', title: 'Lofi bên cửa sổ', subtitle: 'AuraTune Studio', artist_id: 'auratune-studio', release_year: 2026, track_count: 12, cover: 'ocean', is_active: true, deleted_at: null },
  { id: 'al-deep-focus', title: 'Deep Focus', subtitle: 'AuraTune Studio', artist_id: 'auratune-studio', release_year: 2026, track_count: 10, cover: 'forest', is_active: true, deleted_at: null },
];

export const CATALOG_ARTISTS = [
  { id: 'hoang-dung', title: 'Hoàng Dũng', subtitle: 'Ca sĩ, nhạc sĩ', bio: 'Ca sĩ, nhạc sĩ với giọng hát ấm', follower_count: 154000, cover: 'rose', is_active: true, deleted_at: null },
  { id: 'vu', title: 'Vũ.', subtitle: 'Nghệ sĩ Indie Pop', bio: 'Nghệ sĩ indie nổi tiếng', follower_count: 128500, cover: 'night', is_active: true, deleted_at: null },
  { id: 'madihu', title: 'Madihu', subtitle: 'R&B / Soul', bio: 'Giọng ca trẻ mang màu sắc R&B', follower_count: 92000, cover: 'sunset', is_active: true, deleted_at: null },
  { id: 'wren-evans', title: 'Wren Evans', subtitle: 'V-Pop hiện đại', bio: 'Nghệ sĩ trẻ với phong cách pop', follower_count: 110000, cover: 'violet', is_active: true, deleted_at: null },
  { id: 'thinh-suy', title: 'Thịnh Suy', subtitle: 'Indie Việt', bio: 'Nhạc mộc mạc', follower_count: 85000, cover: 'ocean', is_active: true, deleted_at: null },
  { id: 'auratune-studio', title: 'AuraTune Studio', subtitle: 'Phòng thu nội bộ', bio: 'Nhạc không lời tập trung', follower_count: 45000, cover: 'forest', is_active: true, deleted_at: null },
];

export const CATALOG_PLAYLISTS = [
  { id: 'aura-mix', title: 'Aura Mix hôm nay', subtitle: 'Tuyển tập thịnh hành', description: 'Một chút dịu dàng', track_count: 24, is_official: true, cover: 'aurora', is_active: true, deleted_at: null },
  { id: 'lofi-chill', title: 'Lofi bên cửa sổ', subtitle: 'AuraTune Official', description: 'Nhịp beat chậm rãi để tập trung', track_count: 32, is_official: true, cover: 'ocean', is_active: true, deleted_at: null },
  { id: 'deep-focus', title: 'Deep Focus', subtitle: 'AuraTune Official', description: 'Không gian âm thanh tối giản', track_count: 20, is_official: true, cover: 'forest', is_active: true, deleted_at: null },
  { id: 'indie-viet', title: 'Indie Việt dịu êm', subtitle: 'AuraTune Official', description: 'Những câu chuyện nhỏ', track_count: 18, is_official: true, cover: 'sunset', is_active: true, deleted_at: null },
  { id: 'dem-thanh-pho', title: 'Đêm thành phố', subtitle: 'Minh Anh', description: 'Những thanh âm mềm mại', track_count: 18, is_official: false, cover: 'night', is_active: true, deleted_at: null },
];

let useInMemoryOnly = process.env.NODE_ENV === 'test';
export const CATALOG_TYPES = ['song', 'album', 'artist', 'playlist'];

export function setUseInMemory(value) {
  useInMemoryOnly = Boolean(value);
}

const FIXTURES = {
  song: CATALOG_SONGS,
  album: CATALOG_ALBUMS,
  artist: CATALOG_ARTISTS,
  playlist: CATALOG_PLAYLISTS,
};

export { isAvailable };

export function isPublicSong(row, publicArtistIds) {
  const managerId = row.manager_ref ?? row.management_artist_id;
  return isAvailable(row) && (managerId == null ||
    (row.artist_preference === 'active' && publicArtistIds.has(String(managerId))));
}

export function indexCatalog(entities) {
  return Object.fromEntries(Object.entries(entities).map(([type, rows]) => [
    type, new Map(rows.filter(isAvailable).map((row) => [String(row.id), row])),
  ]));
}

async function readRows(table, columns, order, filter = (query) => query) {
  const rows = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await filter(supabase.from(table).select(columns).order(order))
      .range(offset, offset + pageSize - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

async function readPublicArtists() {
  try {
    return await readRows('artist_profile_public', 'id:id::text,name,biography,image_url', 'id');
  } catch (error) {
    // Older deployments have no public artist profile route backed by this view.
    if (error.code === 'PGRST205' || error.code === '42P01') return [];
    throw error;
  }
}

export function recommendationSongs(songRows, publicArtistIds, albumsById, managedMediaReady) {
  return songRows.filter((row) => isPublicSong(row, publicArtistIds))
    .map((row) => {
      const album = albumsById.get(row.album_ref);
      const song = normalizeSong({
        manager_public: true,
        ...row, song_id: row.catalog_id, album_id: album?.catalog_id ?? null,
        albums: album && { ...album, artists: { ...album.artists, artist_id: album.artist_ref } },
      });
      if ((!song.managed && !song.audio_url) || !isCatalogPlaybackEligible(song, managedMediaReady)) return null;
      return {
        ...song, id: song.song_id, image_url: song.cover_url,
        total_plays: Number(row.total_plays) || 0, mood_tags: row.mood_tags,
      };
    }).filter(Boolean);
}

/** Read a request-local snapshot of the public catalog. Keep bigint IDs lossless. */
export async function loadCatalog(managedMediaReady = false) {
  if (useInMemoryOnly) return indexCatalog(FIXTURES);
  if (!supabase) throw new Error('Supabase catalog is not configured');

  const songColumns = '*, catalog_id:song_id::text, album_ref:album_id::text';
  const [songRows, albumRows, artists, playlistRows] = await Promise.all([
    readRows('songs', songColumns + ', manager_ref:management_artist_id::text', 'song_id')
      .catch((error) => {
        if (error.code !== '42703') throw error;
        return readRows('songs', songColumns, 'song_id');
      }),
    readRows('albums', '*, catalog_id:album_id::text, artist_ref:artist_id::text, artists(name)', 'album_id'),
    readPublicArtists(),
    readRows('playlists', '*, catalog_id:playlist_id::text, playlist_songs(song_ref:song_id::text)', 'playlist_id',
      (query) => query.eq('status', 'Public')),
  ]);

  const publicArtistIds = new Set(artists.map((row) => row.id));
  const albumsById = new Map(albumRows.filter(isAvailable).map((row) => [row.catalog_id, row]));
  const publicSongs = recommendationSongs(songRows, publicArtistIds, albumsById, managedMediaReady);
  const songs = await addSongCredits(supabase, publicSongs);
  const songsById = new Map(songs.map((song) => [song.id, song]));
  const albumTracks = new Map();
  const artistTracks = new Map();
  for (const song of songs) {
    for (const [groups, id] of [[albumTracks, song.album_id], [artistTracks, song.artist_id]]) {
      if (!id) continue;
      if (!groups.has(id)) groups.set(id, []);
      groups.get(id).push(song.id);
    }
  }
  const playlists = playlistRows.filter(isAvailable).map((row) => {
    const playlist = fromPlaylistRow({ ...row, playlist_id: row.catalog_id });
    const songIds = (row.playlist_songs || []).map((link) => link.song_ref).filter((id) => songsById.has(id));
    return {
      id: playlist.id, title: playlist.title, description: playlist.description, status: playlist.status,
      is_official: playlist.is_official, image_url: playlist.cover_url, mood_tags: row.mood_tags,
      track_count: songIds.length, song_ids: songIds,
    };
  }).filter((playlist) => playlist.track_count > 0);

  return indexCatalog({
    song: songs,
    album: [...albumsById.values()].filter((row) => albumTracks.has(row.catalog_id)).map((row) => ({
      id: row.catalog_id, title: row.title, subtitle: row.artists?.name,
      artist_id: row.artist_ref, image_url: row.image_url,
      release_year: Number(String(row.release_date || '').slice(0, 4)) || null,
      song_ids: albumTracks.get(row.catalog_id) || [],
      track_count: albumTracks.get(row.catalog_id)?.length || 0,
    })),
    artist: artists.map((row) => ({
      ...row, bio: row.biography, song_ids: artistTracks.get(row.id) || [],
    })),
    playlist: playlists,
  });
}
