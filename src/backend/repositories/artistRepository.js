import { normalizeSong } from './songRepository.js';
import { isAvailableSong } from '../services/homeChartService.js';
import { addSongCredits } from './songCredits.js';

const ID_PATTERN = /^(?:0|-?[1-9]\d{0,18})$/;
const MIN_ID = -9223372036854775808n;
const MAX_ID = 9223372036854775807n;

export function isArtistId(value) {
  if (typeof value !== 'string' || !ID_PATTERN.test(value)) return false;
  const id = BigInt(value);
  return id >= MIN_ID && id <= MAX_ID;
}

function imageUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch { return null; }
}

async function readFeaturedSongs(client, id, managedMediaReady) {
  const songs = [];
  const pageSize = 100;
  for (let offset = 0; songs.length < 5; offset += pageSize) {
    const { data, error } = await client.rpc('artist_profile_song_candidates', { p_artist_id: id, p_offset: offset, p_limit: pageSize });
    if (error?.code === 'PGRST202' || error?.code === '42883') return null;
    if (error || !Array.isArray(data)) throw new Error('Artist content unavailable', { cause: error });
    for (const row of data) {
      const song = normalizeSong({ ...row, manager_public: true });
      if (isAvailableSong(song, managedMediaReady)) songs.push({ id: song.song_id, title: song.title });
      if (songs.length === 5) break;
    }
    if (data.length < pageSize) break;
  }
  return songs;
}

async function readArtistTracks(client, id, managedMediaReady) {
  const songs = new Map();
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await client.rpc('artist_profile_tracks', { p_artist_id: id, p_offset: offset, p_limit: pageSize });
    if (error || !Array.isArray(data)) throw new Error('Artist track list unavailable', { cause: error });
    for (const row of data) {
      if (!isArtistId(row.song_id) || typeof row.title !== 'string' || !row.title.trim() || !/^\d+$/.test(row.play_count ?? '')) {
        throw new Error('Invalid artist track metadata');
      }
      if (songs.has(row.song_id)) continue;
      const song = normalizeSong({ ...row, manager_public: true });
      song.play_count = row.play_count;
      song.is_playable = isAvailableSong(song, managedMediaReady);
      songs.set(row.song_id, song);
    }
    if (data.length < pageSize) break;
  }
  const credited = await addSongCredits(client, [...songs.values()]);
  return credited.map(song => ({
    id: song.song_id, title: song.title, artist: song.artist, artist_id: song.artist_id,
    artist_credits: song.artist_credits, album_id: song.album_id, album: song.album,
    cover_url: imageUrl(song.cover_url), duration: song.duration,
    play_count: song.play_count, is_playable: song.is_playable,
  }));
}

async function readArtistCards(client, artistId, section, items) {
  if (!items.length) return [];
  const ids = items.map(item => item.id);
  const isAlbum = section === 'albums';
  const { data, error } = await (isAlbum
    ? client.from('albums').select('id:album_id::text,title,image_url,release_date,songs!inner()')
      .eq('artist_id', artistId).eq('artist_profile_public', true).in('album_id', ids)
    : client.from('playlists').select('id:playlist_id::text,title:name,cover_url,description')
      .eq('status', 'Public').eq('is_official', true).in('playlist_id', ids));
  if (error || !Array.isArray(data)) throw new Error('Artist media cards unavailable', { cause: error });

  const rows = new Map(data.map(row => [row.id, row]));
  return ids.filter(id => rows.has(id)).map(id => {
    const row = rows.get(id);
    return isAlbum
      ? { id, title: row.title, cover_url: imageUrl(row.image_url), release_date: row.release_date ?? null }
      : { id, title: row.title, cover_url: imageUrl(row.cover_url), description: row.description ?? null };
  });
}

export function createArtistRepository({ getClient = async () => (await import('../../database/supabaseClient.js')).supabase, managedMediaReady = false } = {}) {
  return {
    async readContent(id, section, { allSongs = false, details = false } = {}) {
      if (!isArtistId(id) || !['songs', 'albums', 'playlists'].includes(section)) throw new TypeError('Invalid request');
      const client = await getClient();
      if (!client) throw new Error('Artist storage unavailable');
      if (section === 'songs' && allSongs) return readArtistTracks(client, id, managedMediaReady);

      const featured = section === 'songs' ? await readFeaturedSongs(client, id, managedMediaReady) : null;
      const { data, error } = featured ? { data: featured } : await client.rpc('artist_profile_content', { p_artist_id: id, p_section: section });
      if (error) {
        const failure = new Error('Artist content unavailable', { cause: error });
        if (error.code === 'P0404') failure.notFound = true;
        throw failure;
      }
      if (!Array.isArray(data) || section === 'songs' && data.length > 5 || section === 'playlists' && data.length > 6) throw new Error('Invalid content');
      const seen = new Set();
      const items = data.map(item => {
        const validId = section === 'playlists' ? /^[A-Za-z0-9_-]{1,128}$/.test(item?.id) : isArtistId(item?.id);
        if (!validId || typeof item.id !== 'string' || seen.has(item.id) || typeof item.title !== 'string' || !item.title.trim()) throw new Error('Invalid content');
        seen.add(item.id);
        return { id: item.id, title: item.title };
      });
      return details && section !== 'songs' ? readArtistCards(client, id, section, items) : items;
    },
    async findPublicArtistById(id) {
      if (!isArtistId(id)) throw new TypeError('Invalid Artist ID');
      const client = await getClient();
      if (!client) throw new Error('Artist storage unavailable');
      // A single SQL view applies parent/account policy and casts int8 to text
      // before PostgREST JSON. No raw rows, second account query or demo fallback.
      const { data, error } = await client.from('artist_profile_public')
        .select('id,name,image_url,biography').eq('id', id).maybeSingle();
      if (error) throw new Error('Artist storage unavailable');
      if (!data) return null;
      if (typeof data.id !== 'string' || data.id !== id || typeof data.name !== 'string' || !data.name.trim()) {
        throw new Error('Invalid Artist identity source');
      }
      return {
        id: data.id,
        name: data.name.trim(),
        imageUrl: imageUrl(data.image_url),
        biography: typeof data.biography === 'string' && data.biography.trim() ? data.biography : null,
      };
    },
  };
}
