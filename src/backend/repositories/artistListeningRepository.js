import { readLifetimeSongCounts } from './publicPlayCounts.js';

const PAGE_SIZE = 1000;
const BASE_SONG_COLUMNS = 'song_id:song_id::text,total_plays';
const missingRelation = new Set(['PGRST205', '42P01']);

async function readRows(client, table, columns, order) {
  const rows = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = client.from(table).select(columns);
    for (const key of order) query = query.order(key, { ascending: true });
    const { data, error } = await query.range(offset, offset + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

async function readSongs(client) {
  const optional = new Map([
    ['management_artist_id', 'management_artist_id:management_artist_id::text'],
    ['featured_artist_id', 'featured_artist_id:featured_artist_id::text'],
    ['deleted_at', 'deleted_at'],
  ]);
  for (;;) {
    try {
      return await readRows(client, 'songs', [BASE_SONG_COLUMNS, ...optional.values()].join(','), ['song_id']);
    } catch (error) {
      const missing = [...optional.keys()].find(name => error.message?.includes(name));
      if (error.code !== '42703' || !missing) throw error;
      optional.delete(missing);
    }
  }
}

async function readCredits(client) {
  try {
    return await readRows(client, 'artist_song_credits', 'song_id:song_id::text,artist_id:artist_id::text', ['song_id', 'artist_id']);
  } catch (error) {
    if (!missingRelation.has(error.code)) throw error;
    return [];
  }
}

// Public play totals are attributed by ID and kept separate from Studio ownership.
// The credit relation can already contain the featured artist, so each pair is a set entry.
export async function readArtistPlayStats(client, artistIds) {
  const byArtist = new Map(artistIds.map(id => [String(id), { playCount: 0, songIds: [] }]));
  if (!byArtist.size) return { byArtist, songs: new Map(), playCounts: new Map() };

  const [rows, credits] = await Promise.all([
    readSongs(client),
    readCredits(client),
  ]);
  const bySong = new Map();
  for (const credit of credits) {
    if (credit.artist_id == null) continue;
    const ids = bySong.get(credit.song_id) ?? new Set();
    ids.add(credit.artist_id);
    bySong.set(credit.song_id, ids);
  }

  const songs = new Map();
  for (const song of rows) {
    const feature = song.featured_artist_id ?? null;
    const contributors = bySong.get(song.song_id) ?? new Set();
    // Studio uploads with no main credit may already carry a direct artist ID on the song.
    if (song.management_artist_id != null && ![...contributors].some(id => id !== feature)) {
      contributors.add(song.management_artist_id);
    }
    if (feature != null) contributors.add(feature);
    for (const id of contributors) {
      const artist = byArtist.get(id);
      if (!artist) continue;
      artist.songIds.push(song.song_id);
      songs.set(song.song_id, song);
    }
  }

  const playCounts = await readLifetimeSongCounts(client, [...songs.values()]);
  for (const artist of byArtist.values()) {
    for (const songId of artist.songIds) {
      const count = playCounts.get(songId);
      if (count == null) { artist.playCount = null; break; }
      artist.playCount += count;
    }
  }
  return { byArtist, songs, playCounts };
}
