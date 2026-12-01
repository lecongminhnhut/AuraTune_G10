import { getPersonalizedRecommendations } from '../../services/recommendationService.js';
import { getMoodContextRecommendations } from '../../services/moodRecommendationService.js';
import { foldMusicText } from '../../../../shared/agentMusicIntent.js';
import { eligibleTracks, trackResult } from './agentCatalogAdapter.js';
import { workflowProblem } from './agentWorkflowRunner.js';

export function rankPublicTracks(tracks, view, query) {
  const filtered = view === 'genre' ? tracks.filter(track => foldMusicText(track.genre || '') === foldMusicText(query || '')) : tracks;
  if (view === 'new_releases') {
    return [...filtered].sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || '') || a.id.localeCompare(b.id));
  }
  return [...filtered].sort((a, b) => b.playCount - a.playCount || a.id.localeCompare(b.id));
}

function songItems(data) {
  return (data?.items || []).filter(item => !item.type || item.type === 'song' || item.type === 'track')
    .map(item => ({ ...item, id: item.target_id ?? item.id }));
}

export function createAgentDiscoveryAdapter({ getStore, getTrack, personalized = getPersonalizedRecommendations, history }) {
  return {
    'catalog.discover': async input => {
      const { view, limit = 5, query } = input.args;
      let tracks = [];
      let source;
      if (view === 'personalized') {
        const response = await personalized({ type: 'song', limit, signal: input.signal }).catch(() => null);
        input.assertSession();
        if (response?.success && response.data?.user_id === getStore().currentUser?.id &&
            !response.data?.is_fallback && !response.data?.is_service_degraded) {
          tracks = await eligibleTracks(songItems(response.data), { limit }, input, getTrack);
        }
        source = tracks.length ? 'Dành cho bạn' : 'Đang thịnh hành';
      } else if (view === 'mood') {
        const response = await getMoodContextRecommendations(query, { type: 'song', signal: input.signal, bypassCache: true });
        if (!response.success) throw workflowProblem('Chưa có đề xuất theo tâm trạng này.', 'NO_DISCOVERY_MATCH');
        tracks = await eligibleTracks(songItems(response.data), { limit }, input, getTrack);
        source = 'Theo tâm trạng ' + query;
      } else if (view === 'recent') {
        if (!history) throw workflowProblem('Lịch sử nghe hiện chưa khả dụng.', 'HISTORY_UNAVAILABLE');
        tracks = await eligibleTracks(await history(input), { limit }, input, getTrack);
        source = 'Nghe gần đây';
      } else {
        source = view === 'new_releases' ? 'Phát hành mới' : view === 'genre' ? 'Thể loại ' + query : 'Bảng xếp hạng';
      }
      if (['charts', 'new_releases', 'genre'].includes(view) || view === 'personalized' && !tracks.length) {
        const rows = rankPublicTracks(getStore().publicTracks || [], view, query).slice(0, 50);
        tracks = await eligibleTracks(rows, { limit }, input, getTrack);
      }
      if (!tracks.length) throw workflowProblem('Chưa có bài khả dụng trong nguồn được yêu cầu.', 'NO_DISCOVERY_MATCH');
      return { result: trackResult(tracks, source) };
    },
  };
}
