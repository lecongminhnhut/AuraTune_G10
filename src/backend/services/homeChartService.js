// Group 020 (Home and Charts): ranking rules for popular tracks, charts, featured artists and
// new albums. Pure functions so the order can be tested without a database.
//
// Public play counts come from public_play_events. Personal history can be deleted without
// changing these counts. songs.total_plays is a lifetime counter without dates, so it cannot
// rank a period and is not used here.

import { isCatalogPlaybackEligible } from '../utils/songPlayback.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const CHART_PERIODS = Object.freeze({ day: 1, week: 7, month: 30 });
export const DEFAULT_PERIOD = 'week';

export function parsePeriod(value) {
  if (value === undefined || value === '') return DEFAULT_PERIOD;
  return typeof value === 'string' && Object.hasOwn(CHART_PERIODS, value) ? value : null;
}

// Start of a rolling period: the last 1, 7 or 30 days up to `now`.
export function periodStart(period, now = new Date()) {
  return new Date(now.getTime() - CHART_PERIODS[period] * DAY_MS);
}

export function parseLimit(value, fallback, max) {
  if (value === undefined || value === '') return fallback;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 1 && limit <= max ? limit : null;
}

// Numeric ids compare as numbers (2 before 10); other ids compare as text.
export function compareIds(a, b) {
  const left = String(a);
  const right = String(b);
  if (/^\d+$/.test(left) && /^\d+$/.test(right)) {
    return left.length - right.length || (left < right ? -1 : left > right ? 1 : 0);
  }
  return left.localeCompare(right);
}

// Genre text is compared without case, accents, spaces or punctuation ("Soul-RnB" = "soulrnb").
export function genreKey(value) {
  return String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// The app genre taxonomy (frontend config/genres.js, Studio uploads store these ids). Legacy
// catalog rows hold free text instead ("Soul-RnB", "Ballad"), so each taxonomy genre also
// lists the spellings that mean it. Database text is not rewritten.
export const GENRE_TAXONOMY = Object.freeze([
  { id: 'vpop', name: 'V-Pop', aliases: ['V-Pop', 'VPop', 'Viet Pop', 'Vietnamese Pop', 'Nhạc Trẻ'] },
  { id: 'indie', name: 'Indie Việt', aliases: ['Indie', 'Indie Việt', 'Vietnamese Indie'] },
  { id: 'rnb', name: 'R&B / Soul', aliases: ['R&B', 'RnB', 'R&B / Soul', 'RnB / Soul', 'Soul', 'Soul-RnB', 'Soul / R&B', 'Rhythm and Blues'] },
  { id: 'lofi', name: 'Lofi', aliases: ['Lofi', 'Lo-fi', 'Lo fi'] },
  { id: 'ballad', name: 'Ballad', aliases: ['Ballad'] },
  { id: 'chill', name: 'Chill / Focus', aliases: ['Chill', 'Chill / Focus', 'Focus'] },
]);

const TAXONOMY_BY_KEY = new Map();
for (const genre of GENRE_TAXONOMY) {
  for (const spelling of [genre.id, genre.name, ...genre.aliases]) TAXONOMY_BY_KEY.set(genreKey(spelling), genre);
}

// The chart genre a text belongs to: a taxonomy genre when the text is one of its spellings,
// otherwise the text itself, keyed by genreKey (so "Vinahouse" and "vinahouse" are one genre).
// Null for empty text.
export function chartGenre(value) {
  const key = genreKey(value);
  if (!key) return null;
  const known = TAXONOMY_BY_KEY.get(key);
  if (known) return { id: known.id, name: known.name };
  return { id: key, name: String(value).trim().replace(/\s+/g, ' ') };
}

// Chip list for the Charts page: every genre with at least one available track, taxonomy
// genres first in taxonomy order, then the others by track count (most first) and name.
export function listChartGenres(songs, { managedMediaReady = false } = {}) {
  const found = new Map();
  for (const song of (songs ?? []).filter((item) => isAvailableSong(item, managedMediaReady))) {
    const genre = chartGenre(song.genre);
    if (!genre) continue;
    const entry = found.get(genre.id) ?? { ...genre, song_count: 0 };
    entry.song_count += 1;
    found.set(genre.id, entry);
  }
  const order = new Map(GENRE_TAXONOMY.map((genre, index) => [genre.id, index]));
  return [...found.values()].sort((a, b) => (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity)
    || b.song_count - a.song_count || a.name.localeCompare(b.name, 'vi'));
}

export function countPlays(rows) {
  const plays = new Map();
  for (const row of rows ?? []) {
    if (row?.song_id == null) continue;
    const id = String(row.song_id);
    plays.set(id, (plays.get(id) ?? 0) + 1);
  }
  return plays;
}

// The available songs of public artists, as a Map of song id -> artist id: the songs that count
// for an artist in rankArtists.
export function mapArtistSongs(songs, publicArtists = [], { managedMediaReady = false } = {}) {
  const publicIds = new Set((publicArtists ?? []).map((artist) => String(artist.id ?? artist.artist_id)));
  return new Map((songs ?? [])
    .filter((song) => isAvailableSong(song, managedMediaReady) && song.artist_id != null && publicIds.has(String(song.artist_id)))
    .map((song) => [String(song.song_id), String(song.artist_id)]));
}

// Unique listeners are counted separately from plays. A listener who plays several
// tracks by the same artist in the selected period counts once for that artist.
export function countArtistListeners(rows, artistBySong) {
  const listeners = new Map();
  for (const row of rows ?? []) {
    if (row?.listener_id == null || row?.song_id == null) continue;
    const artistId = artistBySong.get(String(row.song_id));
    if (!artistId) continue;
    if (!listeners.has(artistId)) listeners.set(artistId, new Set());
    listeners.get(artistId).add(String(row.listener_id));
  }
  return new Map([...listeners].map(([id, ids]) => [id, ids.size]));
}

export const isAvailableSong = (song, managedMediaReady = false) => Boolean(song?.song_id &&
  isCatalogPlaybackEligible(song, managedMediaReady) && (song.managed || song.audio_url));

export function compareAlbumTracks(a, b) {
  const position = (song) => song.track_number == null ? Infinity : Number(song.track_number);
  return position(a) - position(b) || compareIds(a.song_id ?? a.id, b.song_id ?? b.id);
}

// Tracks ranked by plays in the period, highest first (024-FR-003, FR-004). Tracks with the same
// period plays are ordered by all-time plays (`totalPlays`), then by song id, so a period
// without plays still lists the genre's tracks, by total plays. `ranked_by` is 'total' when no
// listed track has a play in the period. Every available track is ranked, so a chart shorter
// than `limit` means the catalog is shorter. `genre` is any spelling of a chart genre.
export function rankSongs(songs, plays, { genre = '', limit = 20, managedMediaReady = false, totalPlays = plays } = {}) {
  const wanted = genre ? (chartGenre(genre)?.id ?? null) : '';
  const ranked = (songs ?? [])
    .filter((song) => isAvailableSong(song, managedMediaReady))
    .filter((song) => wanted === '' || (wanted !== null && chartGenre(song.genre)?.id === wanted))
    .map((song) => ({
      ...song,
      play_count: plays.get(String(song.song_id)) ?? 0,
      total_play_count: totalPlays.get(String(song.song_id)) ?? 0,
    }))
    .sort((a, b) => b.play_count - a.play_count || b.total_play_count - a.total_play_count || compareIds(a.song_id, b.song_id));
  return {
    total: ranked.length,
    ranked_by: ranked.some((song) => song.play_count > 0) ? 'period' : 'total',
    items: ranked.slice(0, limit).map((song, index) => ({ rank: index + 1, ...song })),
  };
}

// Artists ranked by all their tracks' plays (021-FR-013). Only artists in `publicArtists`
// (the artist_profile_public view, Group 091) are ranked, so a hidden profile never reaches a
// guest. They also need an available track, so every card leads to something to play.
// `unique_listener_count` is null when `listenerCounts` is not known.
export function rankArtists(songs, plays, publicArtists = [], { limit = 5, managedMediaReady = false, listenerCounts = null } = {}) {
  const profiles = new Map((publicArtists ?? []).map((artist) => [String(artist.id ?? artist.artist_id), artist]));
  const totals = new Map();
  for (const song of (songs ?? []).filter((song) => isAvailableSong(song, managedMediaReady))) {
    const id = song.artist_id == null ? null : String(song.artist_id);
    const profile = id && profiles.get(id);
    if (!profile) continue;
    const entry = totals.get(id) ?? { id, name: profile.name ?? song.artist ?? '', image_url: profile.image_url ?? null, play_count: 0, song_count: 0, unique_listener_count: listenerCounts ? listenerCounts.get(id) ?? 0 : null };
    entry.play_count += plays.get(String(song.song_id)) ?? 0;
    entry.song_count += 1;
    totals.set(id, entry);
  }
  const ranked = [...totals.values()].sort((a, b) => b.play_count - a.play_count || compareIds(a.id, b.id));
  return { total: ranked.length, items: ranked.slice(0, limit) };
}

const relation = (value) => (Array.isArray(value) ? value[0] ?? null : value ?? null);
const releaseDate = (value) => (value ? String(value).slice(0, 10) : null);

// Albums newest first (025-FR-002). Albums without a release date come last; ties use the
// higher album id first, so the order is stable. Tracks are added by withAlbumTracks, after the
// limit, from a read of those albums' songs.
export function sortNewAlbums(albums, { limit = 5 } = {}) {
  const sorted = (albums ?? [])
    .map((album) => {
      const artist = relation(album.artists);
      return {
        id: String(album.album_id ?? album.id),
        title: album.title ?? '',
        artist: { id: artist?.artist_id != null ? String(artist.artist_id) : (album.artist_id != null ? String(album.artist_id) : null), name: artist?.name ?? null },
        cover_url: album.image_url ?? null,
        release_date: releaseDate(album.release_date),
      };
    })
    .sort((a, b) => {
      if (a.release_date !== b.release_date) {
        if (!a.release_date) return 1;
        if (!b.release_date) return -1;
        return a.release_date < b.release_date ? 1 : -1;
      }
      return compareIds(b.id, a.id);
    });
  return { total: sorted.length, items: sorted.slice(0, limit) };
}

export function withAlbumTracks(albums, songs, { managedMediaReady = false } = {}) {
  const tracksByAlbum = new Map();
  for (const song of (songs ?? []).filter((song) => isAvailableSong(song, managedMediaReady))) {
    if (song.album_id == null) continue;
    const id = String(song.album_id);
    if (!tracksByAlbum.has(id)) tracksByAlbum.set(id, []);
    tracksByAlbum.get(id).push(song);
  }
  return (albums ?? []).map((album) => ({
    ...album, track_ids: (tracksByAlbum.get(album.id) ?? []).sort(compareAlbumTracks).map((song) => String(song.song_id)),
  }));
}
