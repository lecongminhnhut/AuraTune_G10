import { albumApi } from '../../services/sessionApiClient.js';
import { getAlbumDetails } from '../../services/albumDetailsService.js';
import { eligibleTracks, trackResult } from './agentCatalogAdapter.js';
import { resolveNamedCatalogId } from './agentWorkflowReferences.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

export async function readWorkflowAlbum(reference, input) {
  const id = await resolveNamedCatalogId(reference, 'album', input);
  try {
    const album = await getAlbumDetails(id, { signal: input.signal });
    if (String(album.id) === id) return { id, album };
  } catch (error) {
    if (error.status !== 404) throw workflowProblem('Chưa đọc được thông tin album.', 'ALBUM_UNAVAILABLE', { retryable: true });
  }
  throw workflowProblem('Album đã đổi hoặc không còn khả dụng.', 'ALBUM_UNAVAILABLE');
}

export function createAgentAlbumAdapter({ getStore, player, queue }) {
  const collection = async input => {
    const { id, album } = await readWorkflowAlbum(input.args.id, input);
    if (['details', 'link'].includes(input.args.action)) {
      return { result: verified(album.title + ' · ' + album.artist.name,
        { kind: 'catalog', items: [{ entityType: 'album', id, label: album.title }] }) };
    }
    const tracks = await eligibleTracks(album.tracks, {}, input);
    if (!tracks.length) throw workflowProblem('Album không có bài khả dụng đã xác minh.', 'ALBUM_TRACKS_UNAVAILABLE');
    if (input.args.action === 'queue') return queue['queue.add']({ ...input, args: { tracks: tracks.map(track => track.id) } });
    if (input.args.action === 'play') return player['player.play']({ ...input, collection: tracks,
      args: { track: tracks[0].id, queuePolicy: 'owner_default' } });
    return { result: trackResult(tracks, album.title) };
  };
  return {
    collection,
    'library.saveAlbum': async input => {
      const { id, album } = await readWorkflowAlbum(input.args.albumId, input);
      const saved = input.args.saved;
      const observe = async () => {
        const observed = await albumApi.getSavedAlbums({ signal: input.signal });
        if (!observed.success || !Array.isArray(observed.data)) {
          throw workflowProblem('Chưa xác minh được album đã lưu.', 'ALBUM_SAVE_UNVERIFIED', { unverified: true });
        }
        return observed.data.some(item => String(item.id) === id);
      };
      const before = await observe();
      return {
        apply: async () => {
          input.assertSession();
          if (before !== saved) {
            const write = saved ? albumApi.saveAlbum : albumApi.removeSavedAlbum;
            await write(id, { signal: input.signal });
          }
          if (await observe() !== saved) throw workflowProblem('Chưa xác minh được thay đổi album đã lưu.', 'ALBUM_SAVE_UNVERIFIED', { unverified: true });
          void getStore().refreshSavedAlbums?.();
          return verified((saved ? 'Đã lưu ' : 'Đã bỏ lưu ') + album.title + '.', { kind: 'feature', targetId: id, effect: saved ? 'album_saved' : 'album_unsaved' });
        },
      };
    },
  };
}
