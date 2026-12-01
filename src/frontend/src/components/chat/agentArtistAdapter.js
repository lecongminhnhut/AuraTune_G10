import { loadArtistProfile } from '../../services/artistProfileService.js';
import { followArtistApi } from '../../services/followArtistService.js';
import { searchMetadata } from '../../services/searchApi.js';
import { eligibleTracks, trackResult } from './agentCatalogAdapter.js';
import { resolveNamedCatalogId } from './agentWorkflowReferences.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

export async function readWorkflowArtist(reference, input) {
  const id = await resolveNamedCatalogId(reference, 'artist', input);
  try {
    return { id, artist: await loadArtistProfile(id, { signal: input.signal }) };
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw workflowProblem('Nghệ sĩ này không khả dụng.', 'ARTIST_UNAVAILABLE');
  }
}

export function createAgentArtistAdapter({ getStore, player, queue }) {
  const collection = async input => {
    const { id, artist } = await readWorkflowArtist(input.args.id, input);
    if (['details', 'link'].includes(input.args.action)) {
      return { result: verified(artist.name, { kind: 'catalog', items: [{ entityType: 'artist', id, label: artist.name }] }) };
    }
    const response = await searchMetadata({ q: artist.name, type: 'tracks', limit: 50, sort: 'plays' }, { signal: input.signal });
    const candidates = (response.data || []).filter(row => String(row.artist_id ?? '') === id);
    const tracks = (await eligibleTracks(candidates, {}, input)).filter(track => String(track.artist_id) === id);
    if (!tracks.length) throw workflowProblem('Chưa có bài đã xác minh thuộc nghệ sĩ này.', 'ARTIST_TRACKS_UNAVAILABLE');
    if (input.args.action === 'queue') return queue['queue.add']({ ...input, args: { tracks: tracks.map(track => track.id) } });
    if (input.args.action === 'play') return player['player.play']({ ...input, collection: tracks,
      args: { track: tracks[0].id, queuePolicy: 'owner_default' } });
    return { result: trackResult(tracks, artist.name) };
  };

  return {
    collection,
    'library.followArtist': async input => {
      const { id, artist } = await readWorkflowArtist(input.args.artistId, input);
      const followed = input.args.followed;
      const read = async () => (await followArtistApi.list(id, { signal: input.signal })).some(item => item.id === id);
      const before = await read();
      return {
        apply: async () => {
          input.assertSession();
          if (before !== followed) await followArtistApi.set(id, followed, { signal: input.signal });
          if (await read() !== followed) throw workflowProblem('Chưa xác minh được trạng thái theo dõi.', 'ARTIST_FOLLOW_UNVERIFIED', { unverified: true });
          void getStore().followingList?.retry();
          return verified((followed ? 'Đã theo dõi ' : 'Đã bỏ theo dõi ') + artist.name + '.',
            { kind: 'feature', targetId: id, effect: followed ? 'followed' : 'unfollowed' });
        },
      };
    },
  };
}
