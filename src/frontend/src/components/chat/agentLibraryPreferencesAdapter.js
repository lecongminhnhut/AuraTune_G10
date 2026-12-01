import { playlistApi } from '../../services/playlistApi.js';
import { resolvePlaylistRead } from './agentPlaylistRead.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

export function createAgentLibraryPreferences({ getStore, resolveTrack, api = playlistApi }) {
  const refresh = () => { void getStore().refreshRemoteLibrary?.(); };

  return {
    'library.like': async input => {
      const track = await resolveTrack(input.args.songId, input);
      const liked = input.args.liked;
      const read = async () => {
        const ids = await api.liked({ signal: input.signal, cache: 'no-store' });
        if (!Array.isArray(ids)) throw workflowProblem('Chưa xác minh được thư viện.', 'LIBRARY_UNVERIFIED', { unverified: true });
        return ids.map(String).includes(track.id);
      };
      const before = await read();
      return {
        apply: async () => {
          input.assertSession();
          if (before !== liked) await api.setLiked(track.id, liked, { signal: input.signal });
          if (await read() !== liked) throw workflowProblem('Chưa xác minh được lượt thích.', 'LIKE_UNVERIFIED', { unverified: true });
          refresh();
          return verified((liked ? 'Đã thích ' : 'Đã bỏ thích ') + track.title + '.',
            { kind: 'feature', targetId: track.id, effect: liked ? 'liked' : 'unliked' });
        },
      };
    },
    'library.bookmark': async input => {
      const { id, playlist } = await resolvePlaylistRead(input.args.playlistId, input, api);
      if (playlist.status !== 'Public') throw workflowProblem('Chỉ lưu được playlist công khai.', 'PLAYLIST_UNAVAILABLE');
      return {
        apply: async () => {
          input.assertSession();
          if (!playlist.isBookmarked) await api.bookmark(id, { signal: input.signal });
          const items = await api.list({ signal: input.signal, cache: 'no-store' });
          if (!items?.some(item => String(item.id) === id && item.isBookmarked)) {
            throw workflowProblem('Chưa xác minh được playlist đã lưu.', 'BOOKMARK_UNVERIFIED', { unverified: true });
          }
          refresh();
          return verified('Đã lưu playlist ' + playlist.title + '.', { kind: 'playlist', playlistId: id });
        },
      };
    },
  };
}
