import { albumApi } from '../../services/sessionApiClient.js';
import { playlistApi } from '../../services/playlistApi.js';
import { followArtistApi } from '../../services/followArtistService.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

export function createAgentLibraryRead({ getStore, resolveTrack }) {
  return {
    'library.list': async input => {
      const options = { cache: 'no-store', signal: input.signal };
      const groups = await Promise.allSettled([
        playlistApi.list(options), playlistApi.liked(options),
        albumApi.getSavedAlbums(options), followArtistApi.list(null, options),
      ]);
      input.assertSession();
      const types = ['playlist', 'track', 'album', 'artist'];
      const unavailable = [];
      const items = [];
      for (let i = 0; i < groups.length; i++) {
        const outcome = groups[i];
        const type = types[i];
        const value = outcome.status === 'fulfilled' ? outcome.value : null;
        const rows = type === 'album' ? value?.data : value;
        if (!Array.isArray(rows)) { unavailable.push(type); continue; }
        if (type === 'track') {
          const results = await Promise.allSettled(rows.slice(0, 50).map(id => resolveTrack(String(id), input)));
          items.push(...results.flatMap(result => result.status === 'fulfilled' ?
            [{ entityType: type, id: result.value.id, label: result.value.title }] : []));
        } else {
          items.push(...rows.map(row => ({ entityType: type, id: String(row.id), label: row.title || row.name })));
        }
      }
      if (unavailable.length === groups.length) throw workflowProblem('Thư viện tạm thời không khả dụng.', 'LIBRARY_UNAVAILABLE', { retryable: true });
      const named = { playlist: 'playlist', album: 'album đã lưu', track: 'bài đã thích', artist: 'nghệ sĩ theo dõi' };
      void getStore().refreshRemoteLibrary?.();
      return {
        result: verified((items.length ? 'Thư viện · ' + items.map(item => item.label).join(', ') : 'Chưa có mục nào để hiển thị.') +
          (unavailable.length ? ' Chưa đọc được ' + unavailable.map(type => named[type]).join(', ') + '.' : ''), { kind: 'catalog', items }),
      };
    },
  };
}
