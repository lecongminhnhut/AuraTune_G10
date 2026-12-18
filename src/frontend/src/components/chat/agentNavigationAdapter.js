import { listenerPath, listenerRouteEvent } from '../../utils/listenerRoutes.js';
import { navigate } from '../../utils/navigation.jsx';
import { readWorkflowAlbum } from './agentAlbumAdapter.js';
import { readWorkflowArtist } from './agentArtistAdapter.js';
import { resolvePlaylistRead } from './agentPlaylistRead.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

async function commitRoute(path, signal) {
  if (signal.aborted) return false;
  if (window.location.pathname === path) return true;
  return new Promise(resolve => {
    const finish = value => {
      clearTimeout(timeout);
      window.removeEventListener(listenerRouteEvent, committed);
      signal.removeEventListener('abort', cancel);
      resolve(value);
    };
    const committed = event => {
      if (event.detail === path && window.location.pathname === path) finish(true);
    };
    const cancel = () => finish(false);
    const timeout = setTimeout(cancel, 1500);
    window.addEventListener(listenerRouteEvent, committed);
    signal.addEventListener('abort', cancel, { once: true });
    navigate(path);
  });
}

export function createAgentNavigationAdapter() {
  return {
    'navigation.open': async input => {
      const { destination, entityId } = input.args;
      let id;
      if (destination === 'playlist') id = (await resolvePlaylistRead(entityId, input)).id;
      if (destination === 'album') id = (await readWorkflowAlbum(entityId, input)).id;
      if (destination === 'artist') id = (await readWorkflowArtist(entityId, input)).id;
      const path = listenerPath(destination, id);
      if (!path) throw workflowProblem('Trang này không khả dụng trong AI Host.', 'NAVIGATION_UNAVAILABLE');
      return {
        apply: async () => {
          input.assertSession();
          if (!await commitRoute(path, input.signal)) throw workflowProblem('Chưa xác minh được trang đích.', 'NAVIGATION_UNVERIFIED', { unverified: true, retryable: true });
          return verified('Đã mở ' + path + '.', { kind: 'feature', effect: 'navigated:' + path, ...(id ? { targetId: id } : {}) });
        },
      };
    },
  };
}
