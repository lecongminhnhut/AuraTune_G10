import { searchMetadata } from '../../services/searchApi.js';
import { foldMusicText } from '../../../../shared/agentMusicIntent.js';
import { playlistApi } from '../../services/playlistApi.js';
import { catalogLabel, eligibleTracks, trackResult, workflowTrack } from './agentCatalogAdapter.js';
import { matchingPlaylistName, workflowPlaylistId } from './agentWorkflowReferences.js';
import { workflowClarification, workflowProblem } from './agentWorkflowRunner.js';

export const playlistUnavailable = () => workflowProblem('Playlist này không khả dụng với tài khoản hiện tại.', 'PLAYLIST_UNAVAILABLE');

export async function resolvePlaylistRead(reference, input, api = playlistApi, search = searchMetadata) {
  let id = workflowPlaylistId(reference, input.startContext.references);
  if (id.startsWith('ref:playlist:name:')) {
    const name = id.slice('ref:playlist:name:'.length);
    const [owned, publicMatches] = await Promise.all([
      api.list({ signal: input.signal }),
      search({ q: name, limit: 20, type: 'playlists' }, { signal: input.signal }).catch(() => ({ data: [] })),
    ]);
    const matches = matchingPlaylistName(id, [...(owned ?? []), ...(publicMatches.data ?? [])]);
    if (input.choiceId && !matches.some(item => String(item.id ?? item.playlist_id) === input.choiceId)) {
      throw workflowProblem('Playlist đã chọn không còn khả dụng. Hãy chọn lại.', 'STALE_REFERENCE');
    }
    if (matches.length > 1) {
      const choices = matches.map(playlist => ({
        choiceId: String(playlist.id ?? playlist.playlist_id), label: catalogLabel(playlist) + ' · ' +
          (typeof playlist.owner === 'string' && playlist.owner || playlist.owner?.display_name || playlist.owner_name || String(playlist.id ?? playlist.playlist_id)),
      }));
      if (!choices.some(choice => choice.choiceId === input.choiceId)) throw workflowClarification('Có nhiều playlist cùng tên. Bạn muốn dùng playlist nào?', choices);
      id = input.choiceId;
    } else if (matches.length === 1) {
      id = String(matches[0].id ?? matches[0].playlist_id);
    } else {
      throw playlistUnavailable();
    }
  }
  try {
    const playlist = await api.get(id, { signal: input.signal, cache: 'no-store' });
    if (String(playlist?.id ?? playlist?.playlist_id) === id) return { id, playlist };
  } catch (error) {
    if (![403, 404].includes(error.status)) throw error;
  }
  throw playlistUnavailable();
}

export function createAgentPlaylistRead({ api = playlistApi, getTrack = workflowTrack, search = searchMetadata } = {}) {
  return {
    'playlist.get': async input => {
      const { playlist } = await resolvePlaylistRead(input.args.playlistId, input, api, search);
      const filters = input.args.selection || {};
      const metadataQuery = foldMusicText(filters.query || '').replace(/(?:\bnhac\b|\bkhong loi\b|\binstrumental\b|\bindie viet\b|[,;])/gu, '').trim();
      const rows = (playlist.songs || []).filter(song => !metadataQuery ||
        foldMusicText([song.title, song.artist, song.album, song.genre].filter(Boolean).join(' ')).includes(metadataQuery));
      const tracks = await eligibleTracks(rows, filters, input, getTrack);
      if (!tracks.length) throw workflowProblem('Playlist này không có bài khả dụng khớp yêu cầu.', 'NO_PLAYLIST_MATCH');
      return { result: trackResult(tracks, catalogLabel(playlist), filters.limit) };
    },
  };
}
