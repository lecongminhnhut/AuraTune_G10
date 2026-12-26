import { Router } from 'express';
import { homeRepository } from '../repositories/homeRepository.js';
import { hasManagedMediaAdapter } from '../utils/songPlayback.js';
import {
  mapArtistSongs,
  parseLimit,
  parsePeriod,
  periodStart,
  rankArtists,
  rankSongs,
  sortNewAlbums,
  withAlbumTracks,
  chartGenre,
  listChartGenres,
} from '../services/homeChartService.js';

// Group 020 (Home and Charts), API contract section 2.2:
//   GET /songs/popular     top tracks of the week for Home (limit, default 5)
//   GET /charts/songs      chart for period=day|week|month (default week), genre, limit (default 20),
//                          with the genres that have available tracks
//   GET /charts/artists    public artists for period=day|week|month: plays and unique listeners
//   GET /albums/new        newest albums with their available tracks (limit, default 5)
//   GET /artists/featured  public artist profiles with the most plays (limit, default 5)
// Charts and featured artists rank every active catalog track before the limit is applied.
// Mounted before /songs/:id, /albums/:id and /artists/:id so these paths are not read as ids.

const MAX_LIMIT = 50;
const success = (message, data) => ({ success: true, message, data, error: null });
const failure = (message, code) => ({ success: false, message, data: null, error: { code, details: [] } });

export function createHomeRouter(repository = homeRepository, { now = () => new Date(), managedMedia = null } = {}) {
  const router = Router();
  const managedMediaReady = hasManagedMediaAdapter(managedMedia);

  // Newly loaded surfaces must observe current moderation/Artist eligibility.
  const send = (res, message, data, { cache = 'no-store' } = {}) => {
    res.set('Cache-Control', cache);
    return res.status(200).json(success(message, data));
  };
  const unavailable = (res, label, error) => {
    console.error(`${label} failed:`, error?.cause?.message ?? error?.message ?? error);
    return res.status(503).json(failure('Không tải được dữ liệu, vui lòng thử lại.', 'SERVICE_UNAVAILABLE'));
  };
  const invalid = (res, message) => res.status(400).json(failure(message, 'VALIDATION_ERROR'));

  // `genre` in the answer is the chart genre id the filter resolved to (null for all genres);
  // `genres` lists the genres that have available tracks, for the Charts page chips.
  async function chart(period, genre, limit, { withGenres = false } = {}) {
    const since = periodStart(period, now());
    const [songs, plays, totalPlays] = await Promise.all([repository.listSongs(), repository.listPlayCounts(since), repository.listPlayCounts(null)]);
    const { items, total, ranked_by } = rankSongs(songs, plays, { genre, limit, managedMediaReady, totalPlays });
    const data = { period, since: since.toISOString(), genre: genre ? (chartGenre(genre)?.id ?? genre) : null, ranked_by, total, items };
    return withGenres ? { ...data, genres: listChartGenres(songs, { managedMediaReady }) } : data;
  }

  // Public artists ranked by plays since `since` (all plays when null). Plays and listeners cover
  // the whole period; a listener counts once per artist however many of their songs they played.
  async function artistRanking(since, limit) {
    const [songs, artists, plays] = await Promise.all([
      repository.listSongs(),
      repository.listPublicArtists(),
      since ? repository.listPlayCounts(since) : new Map(),
    ]);
    const lifetimeStats = await repository.listArtistPlayStats(artists.map(artist => artist.id ?? artist.artist_id));
    const artistsBySong = mapArtistSongs(songs, lifetimeStats);
    const listenerCounts = await repository.listArtistListenerCounts(since, artistsBySong);
    return rankArtists(plays, artists, artistsBySong, { limit, listenerCounts, lifetimeStats, lifetime: !since });
  }

  router.get('/songs/popular', async (req, res) => {
    const limit = parseLimit(req.query.limit, 5, MAX_LIMIT);
    if (limit === null) return invalid(res, `limit phải là số nguyên từ 1 đến ${MAX_LIMIT}.`);
    try {
      return send(res, 'Popular songs retrieved.', await chart('week', '', limit));
    } catch (error) {
      return unavailable(res, 'Popular songs', error);
    }
  });

  router.get('/charts/songs', async (req, res) => {
    const period = parsePeriod(req.query.period);
    if (!period) return invalid(res, 'period phải là day, week hoặc month.');
    const limit = parseLimit(req.query.limit, 20, MAX_LIMIT);
    if (limit === null) return invalid(res, `limit phải là số nguyên từ 1 đến ${MAX_LIMIT}.`);
    const genre = typeof req.query.genre === 'string' ? req.query.genre.trim() : '';
    if (genre.length > 64) return invalid(res, 'genre quá dài.');
    try {
      return send(res, 'Chart retrieved.', await chart(period, genre, limit, { withGenres: true }));
    } catch (error) {
      return unavailable(res, 'Chart', error);
    }
  });

  router.get('/charts/artists', async (req, res) => {
    const period = parsePeriod(req.query.period);
    if (!period) return invalid(res, 'period phải là day, week hoặc month.');
    const limit = parseLimit(req.query.limit, 20, MAX_LIMIT);
    if (limit === null) return invalid(res, `limit phải là số nguyên từ 1 đến ${MAX_LIMIT}.`);
    try {
      const since = periodStart(period, now());
      return send(res, 'Artist chart retrieved.', { period, since: since.toISOString(), ...await artistRanking(since, limit) });
    } catch (error) {
      return unavailable(res, 'Artist chart', error);
    }
  });

  router.get('/albums/new', async (req, res) => {
    const limit = parseLimit(req.query.limit, 5, MAX_LIMIT);
    if (limit === null) return invalid(res, `limit phải là số nguyên từ 1 đến ${MAX_LIMIT}.`);
    try {
      const { albums, total } = await repository.listAlbums({ limit });
      const { items } = sortNewAlbums(albums, { limit });
      const songs = items.length ? await repository.listSongsByAlbum(items.map((album) => album.id)) : [];
      return send(res, 'New albums retrieved.', { total, items: withAlbumTracks(items, songs, { managedMediaReady }) });
    } catch (error) {
      return unavailable(res, 'New albums', error);
    }
  });

  router.get('/artists/featured', async (req, res) => {
    const limit = parseLimit(req.query.limit, 5, MAX_LIMIT);
    if (limit === null) return invalid(res, `limit phải là số nguyên từ 1 đến ${MAX_LIMIT}.`);
    try {
      return send(res, 'Featured artists retrieved.', await artistRanking(null, limit), { cache: 'no-store' });
    } catch (error) {
      return unavailable(res, 'Featured artists', error);
    }
  });

  return router;
}

export default createHomeRouter();
