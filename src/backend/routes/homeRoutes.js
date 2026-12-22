import { Router } from 'express';
import { homeRepository } from '../repositories/homeRepository.js';
import { hasManagedMediaAdapter } from '../utils/songPlayback.js';
import {
  countPlays,
  countArtistListeners,
  parseLimit,
  parsePeriod,
  periodStart,
  rankArtists,
  rankSongs,
  sortNewAlbums,
  withAlbumTracks,
} from '../services/homeChartService.js';

// Group 020 (Home and Charts), API contract section 2.2:
//   GET /songs/popular     top tracks of the week for Home (limit, default 5)
//   GET /charts/songs      chart for period=day|week|month (default week), genre, limit (default 20)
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

  async function chart(period, genre, limit) {
    const since = periodStart(period, now());
    const [songs, rows] = await Promise.all([repository.listSongs(), repository.listPlayRows(since)]);
    const { items, total } = rankSongs(songs, countPlays(rows), { genre, limit, managedMediaReady });
    return { period, since: since.toISOString(), genre: genre || null, total, items };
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
      return send(res, 'Chart retrieved.', await chart(period, genre, limit));
    } catch (error) {
      return unavailable(res, 'Chart', error);
    }
  });

  router.get('/charts/artists', async (req, res) => {
    const period = parsePeriod(req.query.period);
    if (!period) return invalid(res, 'period pháº£i lÃ  day, week hoáº·c month.');
    const limit = parseLimit(req.query.limit, 20, MAX_LIMIT);
    if (limit === null) return invalid(res, `limit pháº£i lÃ  sá»‘ nguyÃªn tá»« 1 Ä‘áº¿n ${MAX_LIMIT}.`);
    try {
      const since = periodStart(period, now());
      const [songs, rows, artists] = await Promise.all([
        repository.listSongs(), repository.listPlayRows(since), repository.listPublicArtists(),
      ]);
      const listenerCounts = countArtistListeners(songs, rows, artists, { managedMediaReady });
      const ranked = rankArtists(songs, countPlays(rows), artists, { limit, managedMediaReady, listenerCounts });
      return send(res, 'Artist chart retrieved.', { period, since: since.toISOString(), ...ranked });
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
      const [songs, rows, artists] = await Promise.all([repository.listSongs(), repository.listPlayRows(null), repository.listPublicArtists()]);
      const listenerCounts = countArtistListeners(songs, rows, artists, { managedMediaReady });
      return send(res, 'Featured artists retrieved.', rankArtists(songs, countPlays(rows), artists, { limit, managedMediaReady, listenerCounts }), { cache: 'no-store' });
    } catch (error) {
      return unavailable(res, 'Featured artists', error);
    }
  });

  return router;
}

export default createHomeRouter();
