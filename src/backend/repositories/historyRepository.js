import { supabase } from '../../database/supabaseClient.js';
import { demoSongs } from '../data/demoSongs.js';
import { orderPlaybackRows } from './listeningHistoryRepository.js';
import { creditedArtistIds, readSongCredits } from './songCredits.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const demoSongsById = new Map(demoSongs.map(song => [song.song_id, song]));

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

/** Aggregate the selected summary range and the fixed local-calendar trend from the same plays. */
export async function findListeningAnalysis(userId, range = 'all', options = {}) {
  if (forceSimulateDbError) {
    const error = new Error('Database connection timed out or query failed');
    error.code = 'DATABASE_ERROR';
    throw error;
  }
  if (!userId) throw new Error('User ID is required for listening analysis query');

  const nowMs = options.now == null ? Date.now() : new Date(options.now).getTime();
  const summaryDays = range === '7' ? 7 : range === '30' ? 30 : 365;
  const summaryStart = nowMs - summaryDays * DAY_MS;
  // Include the entire oldest local day even when the week crosses a DST change.
  const trendStart = nowMs - 8 * DAY_MS;
  const database = options.client || (!useInMemoryOnly ? supabase : null);
  let rows = inMemoryHistory;
  let creditsBySong = new Map();

  if (database && !options.useInMemory) {
    try {
      const since = new Date(Math.min(summaryStart, trendStart)).toISOString();
      const until = new Date(nowMs).toISOString();
      const selectRows = () => database
        .from('listening_history')
        .select(`
          id:history_id::text,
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
        .not('song_id', 'is', null)
        .gte('duration_listened', 30)
        .gte('played_at', since)
        .lte('played_at', until);
      rows = await fetchPlaybackRows(selectRows);
      creditsBySong = await readSongCredits(database, rows.map(row => row.song_id));
    } catch (error) {
      throw Object.assign(new Error(`Database aggregation error: ${error.message}`), { code: 'DATABASE_ERROR' });
    }
  }

  return aggregatePlaybackRows(rows, userId, { nowMs, summaryStart, trendStart }, options, creditsBySong, !database || options.useInMemory);
}

async function fetchPlaybackRows(selectRows) {
  const rows = [];
  let cursor = null;
  while (true) {
    const { data, error } = await orderPlaybackRows(selectRows(), cursor).limit(1000);
    if (error) throw error;
    // A project's row cap may be lower than the requested page size.
    if (!data?.length) return rows;
    rows.push(...data);
    const last = data.at(-1);
    cursor = { playedAt: last.played_at, id: last.id };
  }
}

function aggregatePlaybackRows(rows, userId, { nowMs, summaryStart, trendStart }, options, creditsBySong, offline) {
  const customSongs = options.customSongs || {};
  const genreMap = new Map();
  const artistMap = new Map();
  const trackMap = new Map();
  const trendRows = [];
  let totalPlays = 0;
  let totalDurationSeconds = 0;

  for (const row of rows) {
    if (row.user_id !== userId || !row.song_id) continue;
    const duration = row.duration_listened ?? row.listened_duration;
    const playedAt = Date.parse(row.played_at);
    if (!Number.isFinite(duration) || duration < 30 || !Number.isFinite(playedAt) || playedAt > nowMs) continue;

    if (playedAt >= trendStart) trendRows.push(row);
    if (playedAt < summaryStart) continue;

    totalPlays += 1;
    totalDurationSeconds += duration;
    const custom = customSongs[row.song_id];
    const song = custom !== undefined ? custom : (row.songs ?? demoSongsById.get(row.song_id));
    addSongStats({ song, row, duration, genreMap, artistMap, trackMap, credits: creditsBySong.get(String(row.song_id)), offline });
  }

  return {
    totalPlays,
    uniqueTracksCount: trackMap.size,
    totalDurationSeconds,
    genreBreakdown: [...genreMap.values()],
    artistBreakdown: [...artistMap.values()],
    trackBreakdown: [...trackMap.values()],
    dailyTrend: buildDailyTrend(trendRows, nowMs, options.timeZone),
  };
}

function addSongStats({ song, row, duration, genreMap, artistMap, trackMap, credits, offline }) {
  const genres = (Array.isArray(song?.genres) ? song.genres : [song?.genre])
    .flatMap((genre) => typeof genre === 'string' ? genre.split(/\s*[,;|]\s*/u) : [genre]);
  for (const genre of genres) {
    if (typeof genre !== 'string' || !genre.trim()) continue;
    const genreName = genre.trim();
    const item = genreMap.get(genreName) || { genreName, accumulatedSeconds: 0, playsCount: 0 };
    item.accumulatedSeconds += duration;
    item.playsCount += 1;
    genreMap.set(genreName, item);
  }
  const album = Array.isArray(song?.albums) ? song.albums[0] : song?.albums;
  const relations = song?.artists ?? album?.artists;
  const legacyCredits = (Array.isArray(relations) ? relations : [relations])
    .filter(artist => artist?.artist_id != null).map(artist => ({ id: String(artist.artist_id), name: artist.name }));
  const songCredits = credits ?? song?.artist_credits ?? legacyCredits;
  const artistId = song?.artist_id ?? (legacyCredits.length === 1 ? legacyCredits[0].id : null);
  const artistName = song?.artist ?? (legacyCredits.length === 1 ? legacyCredits[0].name : null);
  const byId = new Map(songCredits.map(credit => [String(credit.id), credit.name]));
  const ids = creditedArtistIds({ ...song, artist_id: artistId, artist_credits: songCredits });
  const countArtist = (id, name) => {
    if (!name) return;
    const key = id ?? name;
    const item = artistMap.get(key) || { artistId: id, artistKey: key, artistName: name, accumulatedSeconds: 0, playsCount: 0 };
    item.accumulatedSeconds += duration;
    item.playsCount += 1;
    artistMap.set(key, item);
  };
  for (const id of ids) countArtist(id, byId.get(id) ?? (id === String(artistId) ? artistName : null));
  if (offline && ids.size === 0) countArtist(null, artistName);
  const trackId = String(row.song_id);
  const main = songCredits.filter(credit => !credit.is_featured);
  const displayName = main.length === 1 ? main[0].name : artistName;
  const item = trackMap.get(trackId) || { songId: trackId, title: song?.title ?? '', artistName: displayName ?? null, playsCount: 0 };
  item.playsCount += 1;
  trackMap.set(trackId, item);
}

function dateKey(date, formatter) {
  const parts = formatter.formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(key, offset) {
  const date = new Date(`${key}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function buildDailyTrend(rows, nowMs, timeZone = 'UTC') {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  });
  const days = new Map();
  const today = dateKey(new Date(nowMs), formatter);
  for (let offset = 6; offset >= 0; offset -= 1) {
    days.set(shiftDateKey(today, -offset), 0);
  }
  for (const row of rows) {
    const key = dateKey(new Date(row.played_at), formatter);
    if (days.has(key)) days.set(key, days.get(key) + (row.duration_listened ?? row.listened_duration));
  }
  return [...days].map(([date, durationSeconds]) => ({ date, durationSeconds }));
}
