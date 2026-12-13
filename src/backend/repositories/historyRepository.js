import { supabase } from '../../database/supabaseClient.js';
import { demoSongs } from '../data/demoSongs.js';

let forceSimulateDbError = false;

// In-memory playback events for offline development and testing
const inMemoryHistory = [
  // Seed history for u-demo matching seedHistory in frontend
  { id: 'h-seed-0', user_id: 'u-demo', song_id: 't1', listened_duration: 261, played_at: new Date(Date.now() - 1 * 3600 * 1000).toISOString() },
  { id: 'h-seed-1', user_id: 'u-demo', song_id: 't8', listened_duration: 204, played_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString() },
  { id: 'h-seed-2', user_id: 'u-demo', song_id: 't9', listened_duration: 178, played_at: new Date(Date.now() - 4 * 3600 * 1000).toISOString() },
  { id: 'h-seed-3', user_id: 'u-demo', song_id: 't2', listened_duration: 248, played_at: new Date(Date.now() - 26 * 3600 * 1000).toISOString() },
  { id: 'h-seed-4', user_id: 'u-demo', song_id: 't1', listened_duration: 261, played_at: new Date(Date.now() - 29 * 3600 * 1000).toISOString() },
  { id: 'h-seed-5', user_id: 'u-demo', song_id: 't3', listened_duration: 224, played_at: new Date(Date.now() - 49 * 3600 * 1000).toISOString() },
  { id: 'h-seed-6', user_id: 'u-demo', song_id: 't10', listened_duration: 252, played_at: new Date(Date.now() - 54 * 3600 * 1000).toISOString() },
  { id: 'h-seed-7', user_id: 'u-demo', song_id: 't5', listened_duration: 120, played_at: new Date(Date.now() - 74 * 3600 * 1000).toISOString() },
  { id: 'h-seed-8', user_id: 'u-demo', song_id: 't8', listened_duration: 204, played_at: new Date(Date.now() - 97 * 3600 * 1000).toISOString() },
  { id: 'h-seed-9', user_id: 'u-demo', song_id: 't4', listened_duration: 192, played_at: new Date(Date.now() - 123 * 3600 * 1000).toISOString() },
];

let useInMemoryOnly = process.env.NODE_ENV === 'test';

export function setUseInMemory(value) {
  useInMemoryOnly = Boolean(value);
}

export function setSimulateDbError(value) {
  forceSimulateDbError = Boolean(value);
}

export function setInMemoryHistory(records) {
  useInMemoryOnly = true;
  inMemoryHistory.length = 0;
  if (Array.isArray(records)) {
    inMemoryHistory.push(...records);
  }
}

export function addInMemoryHistory(record) {
  inMemoryHistory.push(record);
}

export function clearInMemoryHistory(userId) {
  if (!userId) {
    inMemoryHistory.length = 0;
    return;
  }
  const remaining = inMemoryHistory.filter((item) => item.user_id !== userId);
  inMemoryHistory.length = 0;
  inMemoryHistory.push(...remaining);
}

/**
 * Execute dynamic aggregation query for Feature 101.
 * Purely deterministic SQL/database statistical aggregation (FR-003, FR-009).
 * Parameterized with strictly bound userId = $1 (FR-005, FR-006).
 */
export async function findListeningAnalysis(userId, range = 'all', options = {}) {
  if (forceSimulateDbError) {
    const error = new Error('Database connection timed out or query failed');
    error.code = 'DATABASE_ERROR';
    throw error;
  }

  if (!userId) {
    throw new Error('User ID is required for listening analysis query');
  }

  const nowMs = options.now ? new Date(options.now).getTime() : Date.now();

  // Calculate cutoff date based on range ('7', '30', or 'all')
  let cutoffDate = null;
  if (range === '7') {
    cutoffDate = new Date(nowMs - 7 * 24 * 3600 * 1000);
  } else if (range === '30') {
    cutoffDate = new Date(nowMs - 30 * 24 * 3600 * 1000);
  }

  // If Supabase client is connected and not forcing in-memory mode
  const database = options.client || (!useInMemoryOnly ? supabase : null);
  if (database && !options.useInMemory) {
    try {
      const selectPlaybackRows = () => database
        .from('listening_history')
        .select(`
          history_id,
          user_id,
          song_id:song_id::text,
          duration_listened,
          played_at,
          songs (
            song_id:song_id::text,
            genre,
            title,
            albums ( artists ( artist_id:artist_id::text, name ) )
          )
        `)
        .eq('user_id', userId)
        .not('user_id', 'is', null)
        .not('song_id', 'is', null)
        .gte('duration_listened', 30)
        .gte('played_at', new Date(nowMs - 365 * 24 * 3600 * 1000).toISOString());

      let query = selectPlaybackRows();
      if (cutoffDate) {
        query = query.gte('played_at', cutoffDate.toISOString());
      }

      const rows = await fetchAllRows(query);
      // The trend is a fixed seven local-calendar-day window, independent of
      // the selected summary range (including the 7-day range crossing DST).
      const trendCutoff = new Date(nowMs - 8 * 24 * 3600 * 1000).toISOString();
      const trendRows = await fetchAllRows(selectPlaybackRows().gte('played_at', trendCutoff));
      if (rows) {
        return processRawPlaybackRows(rows, { ...options, trendRows });
      }
    } catch (err) {
      if (err.code === 'DATABASE_ERROR') throw err;
      const dbErr = new Error(`Database aggregation error: ${err.message}`);
      dbErr.code = 'DATABASE_ERROR';
      throw dbErr;
    }
  }

  // In-memory aggregation fallback (offline & testing)
  return executeInMemoryAggregation(userId, cutoffDate, options);
}

function processRawPlaybackRows(rows, options = {}) {
  const customSongs = options.customSongs || {};
  const eligibleRows = rows.filter((row) => {
    return (
      row.user_id &&
      row.song_id &&
      typeof row.duration_listened === 'number' &&
      row.duration_listened >= 30
    );
  });

  const totalPlays = eligibleRows.length;
  const uniqueTracksCount = new Set(eligibleRows.map((r) => r.song_id)).size;
  const totalDurationSeconds = eligibleRows.reduce((sum, r) => sum + r.duration_listened, 0);

  const genreMap = new Map();
  const artistMap = new Map();
  const trackMap = new Map();
  eligibleRows.forEach((row) => {
    const custom = customSongs[row.song_id];
    const song = custom !== undefined ? custom : (row.songs || demoSongs.find((s) => s.song_id === row.song_id || s.id === row.song_id));
    addSongStats({ song, row, duration: row.duration_listened, genreMap, artistMap, trackMap });
  });

  return {
    totalPlays,
    uniqueTracksCount,
    totalDurationSeconds,
    genreBreakdown: Array.from(genreMap.values()),
    artistBreakdown: Array.from(artistMap.values()),
    trackBreakdown: Array.from(trackMap.values()),
    dailyTrend: buildDailyTrend(options.trendRows || eligibleRows, options.timeZone, options.now),
  };
}

async function fetchAllRows(query) {
  const allRows = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await query.range(offset, offset + pageSize - 1);
    if (error) {
      const dbErr = new Error(`Database aggregation error: ${error.message}`);
      dbErr.code = 'DATABASE_ERROR';
      throw dbErr;
    }
    allRows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return allRows;
}

function executeInMemoryAggregation(userId, cutoffDate, options = {}) {
  const customSongs = options.customSongs || {};
  const songMap = new Map(demoSongs.map((s) => [s.song_id, s]));
  const nowMs = options.now ? new Date(options.now).getTime() : Date.now();

  const eligibleRows = inMemoryHistory.filter((entry) => {
    if (entry.user_id !== userId) return false;
    if (!entry.song_id) return false;
    const duration = entry.duration_listened ?? entry.listened_duration;
    if (!duration || duration < 30) return false;
    const playedAt = new Date(entry.played_at).getTime();
    if (!Number.isFinite(playedAt) || playedAt < nowMs - 365 * 24 * 3600 * 1000) return false;
    if (cutoffDate) {
      if (playedAt < cutoffDate.getTime()) return false;
    }
    return true;
  });

  const totalPlays = eligibleRows.length;
  const uniqueTracksCount = new Set(eligibleRows.map((r) => r.song_id)).size;
  const totalDurationSeconds = eligibleRows.reduce((sum, r) => sum + (r.duration_listened ?? r.listened_duration), 0);

  const genreMap = new Map();
  const artistMap = new Map();
  const trackMap = new Map();
  eligibleRows.forEach((row) => {
    const custom = customSongs[row.song_id];
    const song = custom !== undefined ? custom : songMap.get(row.song_id);
    addSongStats({ song, row, duration: row.duration_listened ?? row.listened_duration, genreMap, artistMap, trackMap });
  });

  return {
    totalPlays,
    uniqueTracksCount,
    totalDurationSeconds,
    genreBreakdown: Array.from(genreMap.values()),
    artistBreakdown: Array.from(artistMap.values()),
    trackBreakdown: Array.from(trackMap.values()),
    dailyTrend: buildDailyTrend(inMemoryHistory.filter((entry) => {
      const duration = entry.duration_listened ?? entry.listened_duration;
      const playedAt = Date.parse(entry.played_at);
      return entry.user_id === userId && Boolean(entry.song_id) && duration >= 30 &&
        Number.isFinite(playedAt) && playedAt >= nowMs - 8 * 24 * 3600 * 1000;
    }), options.timeZone, options.now),
  };
}

function addSongStats({ song, row, duration, genreMap, artistMap, trackMap }) {
  const genres = Array.isArray(song?.genres) ? song.genres : [song?.genre];
  for (const genre of genres) {
    if (typeof genre !== 'string' || !genre.trim()) continue;
    const genreName = genre.trim();
    const item = genreMap.get(genreName) || { genreName, accumulatedSeconds: 0, playsCount: 0 };
    item.accumulatedSeconds += duration;
    item.playsCount += 1;
    genreMap.set(genreName, item);
  }
  const relations = Array.isArray(song?.artists) ? song.artists : song?.artists;
  const album = Array.isArray(song?.albums) ? song.albums[0] : song?.albums;
  const artist = relations?.[0] ?? relations ?? (Array.isArray(album?.artists) ? album.artists[0] : album?.artists);
  const artistName = artist?.name ?? song?.artist;
  const artistId = artist?.artist_id ?? song?.artist_id ?? artistName;
  if (artistName) {
    const key = String(artistId);
    const item = artistMap.get(key) || { artistId: key, artistName, accumulatedSeconds: 0, playsCount: 0 };
    item.accumulatedSeconds += duration;
    item.playsCount += 1;
    artistMap.set(key, item);
  }
  const trackId = String(row.song_id);
  const item = trackMap.get(trackId) || { songId: trackId, title: song?.title ?? '', artistName: artistName ?? null, playsCount: 0 };
  item.playsCount += 1;
  trackMap.set(trackId, item);
}

function dateKey(date, timeZone) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(key, offset) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function buildDailyTrend(rows, timeZone = 'UTC', nowValue = undefined) {
  const now = nowValue ? new Date(nowValue) : new Date();
  const days = new Map();
  const today = dateKey(now, timeZone);
  for (let offset = 6; offset >= 0; offset -= 1) {
    days.set(shiftDateKey(today, -offset), 0);
  }
  for (const row of rows) {
    const key = dateKey(new Date(row.played_at), timeZone);
    if (days.has(key)) days.set(key, days.get(key) + (row.duration_listened ?? row.listened_duration));
  }
  return [...days].map(([date, durationSeconds]) => ({ date, durationSeconds }));
}
