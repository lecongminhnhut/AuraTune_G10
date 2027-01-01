import { searchMetadata } from '../../services/searchApi.js';
import { searchLyrics } from '../../services/aiLyricsSearchApi.js';
import { getMoodContextRecommendations } from '../../services/moodRecommendationService.js';
import { apiFetch, API_BASE_URL } from '../../services/sessionApiClient.js';
import { foldMusicText, normalizeMusicName } from '../../../../shared/agentMusicIntent.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

export const catalogId = item => String(item?.id ?? item?.song_id ?? '');
export const catalogLabel = item => item.title || item.name || catalogId(item);

export async function workflowTrack(id, { signal, assertSession } = {}) {
  assertSession?.();
  const path = '/songs/' + encodeURIComponent(id) + '?view=workflow';
  const response = await apiFetch(path, { cache: 'no-store', signal });
  if ([403, 404, 410].includes(response.status)) return null;
  if (!response.ok) throw workflowProblem('Tạm thời không đọc được bài trong catalog.', 'CATALOG_UNAVAILABLE', { retryable: true });
  const payload = await response.json();
  const song = payload.data;
  if (!payload.success || catalogId(song) !== id || song.is_active !== true || song.playable !== true ||
      !['database', 'demo'].includes(song.catalogSource)) return null;
  return {
    ...song, id, cover: 'aurora', coverArt: song.cover_url,
    artistId: song.artist_id, albumId: song.album_id,
    audioUrl: API_BASE_URL.replace(/\/$/u, '') + '/songs/' + encodeURIComponent(id) + '/stream',
  };
}

export function matchesCatalogFilters(track, filters) {
  if (filters.artist && (normalizeMusicName(track.title ?? '') !== normalizeMusicName(filters.query) ||
      normalizeMusicName(track.artist ?? '') !== normalizeMusicName(filters.artist))) return false;
  if (filters.instrumental && track.filterEvidence?.instrumental !== true) return false;
  if (filters.genre && foldMusicText(filters.genre) === 'indie viet') return track.filterEvidence?.indieViet === true;
  if (filters.genre) return foldMusicText(track.genre || '') === foldMusicText(filters.genre);
  return true;
}

export async function eligibleTracks(rows, filters, input, getTrack = workflowTrack) {
  const ids = [...new Set(rows.map(catalogId).filter(Boolean))].slice(0, 50);
  const hydrated = (await Promise.all(ids.map(id => getTrack(id, input)))).filter(Boolean);
  const matches = hydrated.filter(track => matchesCatalogFilters(track, filters));
  if (!matches.length && (filters.instrumental || filters.genre && foldMusicText(filters.genre) === 'indie viet')) {
    throw workflowProblem('Chưa tìm được bài có dữ liệu catalog xác nhận đúng bộ lọc.', 'MISSING_FILTER_EVIDENCE');
  }
  return matches.slice(0, filters.limit ?? 50);
}

export function trackResult(tracks, label, limit) {
  const names = tracks.map(catalogLabel);
  const summary = label + ' · ' + names.join(', ') + (limit && tracks.length < limit ? ' (' + tracks.length + '/' + limit + ' bài)' : '');
  return verified(summary, { kind: 'catalog', items: tracks.map(track => ({ entityType: 'track', id: track.id, label: catalogLabel(track) })) });
}

function responseItems(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

async function ranked(input, offset) {
  const { args, signal } = input;
  const { query, mode, entityType = 'tracks' } = args;
  const exactTitle = mode === 'metadata' && args.limit === 1 && entityType === 'tracks';
  const limit = exactTitle || args.instrumental || args.genre || args.artist ? 50 : args.limit;
  let data;
  if (mode === 'semantic') {
    const params = new URLSearchParams({ mode, q: query, limit: String(limit) });
    const response = await apiFetch('/search?' + params, { cache: 'no-store', signal });
    if (!response.ok) throw workflowProblem('Tìm kiếm theo mô tả tạm thời không khả dụng.', 'CATALOG_UNAVAILABLE', { retryable: true });
    data = (await response.json()).data;
  } else if (mode === 'lyrics') {
    data = (await searchLyrics({ q: query, limit }, { signal })).data;
  } else if (mode === 'mood') {
    data = (await getMoodContextRecommendations(query, { type: 'song', limit, signal, bypassCache: true })).data;
  } else {
    const response = await searchMetadata({ q: query, type: entityType, limit, offset: offset || undefined }, { signal });
    return { rows: responseItems(response.data), nextOffset: args.artist ? response.pagination?.next_offset : undefined };
  }
  return { rows: responseItems(data) };
}

export function createAgentCatalogAdapter({ search = ranked, getTrack = workflowTrack } = {}) {
  return {
    'catalog.search': async input => {
      const { args } = input;
      let offset = 0;
      while (true) {
        let rows;
        let nextOffset;
        try {
          const result = await search(input, offset);
          if (Array.isArray(result)) rows = result;
          else ({ rows, nextOffset } = result);
        } catch (error) {
          throw error.workflowResult ? error : workflowProblem('Tìm kiếm tạm thời không khả dụng.', 'CATALOG_UNAVAILABLE', { retryable: true });
        }
        if (args.entityType && args.entityType !== 'tracks') {
          const known = new Set(['track', 'artist', 'album', 'playlist']);
          const items = rows.filter(row => known.has(row.type) && catalogId(row)).map(row => ({
            entityType: row.type, id: catalogId(row), label: catalogLabel(row),
          }));
          if (items.length) return { result: verified('Kết quả · ' + items.map(item => item.label).join(', '), { kind: 'catalog', items }) };
        }
        const exactTitle = args.mode === 'metadata' && args.limit === 1;
        if (exactTitle) {
          rows = rows.filter(row => foldMusicText(catalogLabel(row)) === foldMusicText(args.query));
        }
        const tracks = await eligibleTracks(rows.filter(item => !item.type || item.type === 'track' || item.type === 'song'),
          exactTitle ? { ...args, limit: 50 } : args, input, getTrack);
        if (exactTitle && (tracks.length > 1 || input.choiceId)) {
          const selected = tracks.find(track => input.choiceId === 'track:' + track.id);
          if (selected) return { result: trackResult([selected], 'Kết quả', 1) };
          if (input.choiceId) throw workflowProblem('Bản đã chọn không còn khả dụng.', 'NO_CATALOG_MATCH');
          return {
            summary: 'Có nhiều bài cùng tên. Bạn chọn bản nào?',
            choices: tracks.map(track => ({ choiceId: 'track:' + track.id, label: [track.title, track.artist, track.id].filter(Boolean).join(' · ') })),
          };
        }
        if (tracks.length) return { result: trackResult(tracks, 'Kết quả', args.limit) };
        if (!Number.isInteger(nextOffset) || nextOffset <= offset) break;
        offset = nextOffset;
      }
      throw workflowProblem('Không tìm thấy bài khả dụng khớp với yêu cầu.', 'NO_CATALOG_MATCH');
    },
  };
}
