import { findSongById, findLegacyAudioUrlBySongId, listCatalogSongs, SongLookupError } from '../repositories/songRepository.js';
import { resolveAudioSource } from '../utils/audioSource.js';
import { parseByteRange } from '../utils/httpRange.js';
import { parseLyrics } from '../utils/lyrics.js';
import { workflowSongEvidence } from '../services/catalogValidationService.js';
import { openLegacyManagedSource } from '../services/managedMediaAdapter.js';
import { hasManagedMediaAdapter, isCatalogPlaybackEligible } from '../utils/songPlayback.js';

// Endpoint bài hát cho trình phát (Group 040: 041 điều khiển phát, 042 tiến trình/tua).

const SONG_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

export function createListSongs({ managedMedia = null, listCatalog = listCatalogSongs } = {}) {
  return async function listSongs(req, res) {
    res.set?.('Cache-Control', 'no-store');
    const limit = Math.min(200, Math.max(1, Number.parseInt(req.query.limit, 10) || 100));
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    try {
      const includeUnavailable = req.query.include_unavailable === '1';
      const { songs, hasMore } = await listCatalog({ limit, offset, includeUnavailable, managedMediaReady: hasManagedMediaAdapter(managedMedia) });
      return res.json({
        success: true,
        data: songs.map(({ management_artist_id, ...song }) => song),
        pagination: { limit, offset, next_offset: hasMore ? offset + limit : null, has_more: hasMore },
        error: null,
      });
    } catch (error) {
      return handleUnexpected(res, error);
    }
  };
}
export const listSongs = createListSongs();

function sendError(res, status, error, message) {
  return res.status(status).json({ success: false, error, message });
}

function handleUnexpected(res, error) {
  if (error instanceof SongLookupError) {
    console.error('Song lookup failed:', error.cause?.message ?? error.cause);
    return sendError(res, 503, 'song_lookup_failed', 'Không tra cứu được bài hát, vui lòng thử lại.');
  }
  console.error('Song endpoint error:', error);
  if (res.headersSent) return res.destroy(error);
  return sendError(res, 500, 'internal_error', 'Lỗi hệ thống khi xử lý bài hát.');
}

async function findRequestedSong(req, res, lookup=findSongById) {
  const { id } = req.params;
  if (!SONG_ID_PATTERN.test(id)) {
    sendError(res, 400, 'invalid_song_id', 'Mã bài hát không hợp lệ.');
    return null;
  }
  const song = await lookup(id);
  if (!song) sendError(res, 404, 'song_not_found', 'Không tìm thấy bài hát.');
  return song;
}

// GET /api/v1/songs/:id
export function createGetSong({ lookup = findSongById, managedMedia = null, workflowCatalog, lookupLegacyAudio, openLegacyManaged } = {}) {
  return async function getSong(req, res) {
    try {
      res.set?.('Cache-Control', 'private, no-store');
      const playbackOnly = req.query?.view === 'playback';
      const song = await findRequestedSong(req, res, (id) => lookup(id, { includeCredits: !playbackOnly }));
      if (!song) return undefined;
      const isActive = isCatalogPlaybackEligible(song, hasManagedMediaAdapter(managedMedia));
      if (playbackOnly) {
        return res.json({ success: true, data: { id: song.song_id, is_active: isActive } });
      }
      return res.json({
        success: true,
        data: {
          id: song.song_id,
          title: song.title,
          artist: song.artist,
          artist_id: song.artist_id ?? null,
          artist_credits: song.artist_credits ?? [],
          album: song.album,
          album_id: song.album_id ?? null,
          genre: song.genre ?? null,
          cover_url: song.cover_url ?? null,
          duration: song.duration,
          is_active: isActive,
          stream_url: `/api/v1/songs/${encodeURIComponent(song.song_id)}/stream`,
          ...(req.query?.view === 'workflow' ? await workflowSongEvidence(song, {
            catalog: workflowCatalog,
            openAudio: (item) => openSongAudio(item, { managedMedia, lookupLegacyAudio, openLegacyManaged }),
          }) : {}),
        },
      });
    } catch (error) {
      return handleUnexpected(res, error);
    }
  };
}

export const getSong = createGetSong();

async function openSongAudio(song, {
  managedMedia, lookupLegacyAudio = findLegacyAudioUrlBySongId, openLegacyManaged = openLegacyManagedSource,
} = {}) {
  if (!song.managed) return resolveAudioSource(song);
  let source = null;
  if (hasManagedMediaAdapter(managedMedia)) {
    try { source = await managedMedia.open(song.song_id); } catch { /* try the legacy source */ }
  }
  if (!source && song.has_legacy_audio) {
    try {
      const url = song._legacyAudioUrl ?? (await lookupLegacyAudio(song.song_id));
      if (url) source = await openLegacyManaged(url);
    } catch { /* managed audio is temporarily unavailable */ }
  }
  return source && source.type !== 'redirect' && Number.isSafeInteger(source.size) && source.size > 0 &&
    typeof source.createReadStream === 'function' ? source : null;
}

// GET /api/v1/songs/:id/lyrics — Feature 044 (T031): time-stamped lines from `songs.lyrics`,
// or plain lyrics when there are no time stamps; both empty when the song has no lyrics.
export function createGetSongLyrics({ lookup = findSongById } = {}) {
  return async (req, res) => {
    try {
      res.set('Cache-Control', 'private, no-cache');
      const song = await findRequestedSong(req, res, lookup);
      if (!song) return undefined;
      if (!song.is_active) return sendError(res, 410, 'song_unavailable', 'Bài hát này hiện không khả dụng.');
      const { synced, plain } = parseLyrics(song.lyrics);
      return res.json({
        success: true,
        data: { song_id: song.song_id, has_lyrics: synced.length > 0 || plain !== null, synced, plain },
      });
    } catch (error) {
      return handleUnexpected(res, error);
    }
  };
}

export const getSongLyrics = createGetSongLyrics();

// GET|HEAD /api/v1/songs/:id/stream — hỗ trợ Range để tua và tải dần (200 / 206 / 416).
export function createStreamSong({
  lookup = findSongById,
  lookupLegacyAudio = findLegacyAudioUrlBySongId,
  managedMedia = null,
  openLegacyManaged = openLegacyManagedSource,
} = {}) {
  return async function streamSong(req, res) {
    try {
      const song = await findRequestedSong(req, res, lookup);
      if (!song) return undefined;
      if (!song.is_active) return sendError(res, 410, 'song_unavailable', 'Bài hát này hiện không khả dụng.');

      // Managed media must come from a trusted adapter, never directly from public audio_url.
      // An already-open HTTP response may finish; every new request rechecks eligibility.
      const source = await openSongAudio(song, { managedMedia, lookupLegacyAudio, openLegacyManaged });
      if (!source && song.managed) return sendError(res, 503, 'media_unavailable', 'Không thể phát bài hát lúc này.');
      if (!source) return sendError(res, 404, 'audio_not_found', 'Bài hát chưa có tệp âm thanh.');
      if (source.type === 'redirect') return res.redirect(302, source.url);

      const range = parseByteRange(req.headers.range, source.size);
      if (range === 'unsatisfiable') {
        res.set('Content-Range', `bytes */${source.size}`);
        return sendError(res, 416, 'range_not_satisfiable', 'Đoạn dữ liệu yêu cầu nằm ngoài tệp âm thanh.');
      }

      const { start, end } = range ?? { start: 0, end: source.size - 1 };
      res.status(range ? 206 : 200).set({
        'Accept-Ranges': 'bytes',
        'Content-Type': source.contentType,
        'Content-Length': String(end - start + 1),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      if (range) res.set('Content-Range', `bytes ${start}-${end}/${source.size}`);
      if (req.method === 'HEAD') return res.end();

      const stream = source.createReadStream({ start, end });
      stream.on('error', (error) => {
        if (song.managed) {
          if (res.headersSent) return res.destroy();
          res.removeHeader('Accept-Ranges');
          res.removeHeader('Content-Range');
          res.removeHeader('Content-Length');
          res.removeHeader('Content-Type');
          return sendError(res, 503, 'media_unavailable', 'Không thể phát bài hát lúc này.');
        } else {
          handleUnexpected(res, error);
        }
      });
      res.on('close', () => stream.destroy());
      return stream.pipe(res);
    } catch (error) {
      return handleUnexpected(res, error);
    }
  };
}
export const streamSong=createStreamSong();
