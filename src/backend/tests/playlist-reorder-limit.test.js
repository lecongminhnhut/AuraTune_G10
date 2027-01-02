import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { playlistRepository } from '../repositories/playlistRepository.js';
import { MAX_REORDER_IDS, mutateWorkflowPlaylist } from '../services/playlistService.js';

const ids = count => Array.from({ length: count }, (_, index) => String(index + 1));
const principal = { id: 'a', sessionId: 's' };

test('a reorder may send the whole playlist even past 100 songs, guarded by the revision', async t => {
  const access = mock.method(playlistRepository, 'workflowAccess', async (_principal, _id, action, revision, input) =>
    ({ action, revision, count: input.songIds.length }));
  t.after(() => access.mock.restore());
  const result = await mutateWorkflowPlaylist(principal, '7', 'reorder', '"playlist-3"', { songIds: ids(101) });
  assert.deepEqual(result, { action: 'reorder', revision: '3', count: 101 });
  await assert.rejects(mutateWorkflowPlaylist(principal, '7', 'reorder', undefined, { songIds: ids(101) }), { status: 428 });
});

test('a database without the workflow migration answers 503 PLAYLIST_WORKFLOW_UNAVAILABLE, not 500', async t => {
  const missing = [
    { code: '42883', message: 'function public.playlist_workflow_check_session(text, text, text) does not exist' },
    { code: 'PGRST202', message: 'Could not find the function public.playlist_workflow_access' },
    { code: '42703', message: 'column playlists.workflow_revision does not exist' },
  ];
  for (const error of missing) {
    const access = mock.method(playlistRepository, 'workflowAccess', async () => { throw error; });
    await assert.rejects(mutateWorkflowPlaylist(principal, '7', 'reorder', '"playlist-3"', { songIds: ['1'] }), { status: 503, code: 'PLAYLIST_WORKFLOW_UNAVAILABLE' });
    access.mock.restore();
  }
  const other = mock.method(playlistRepository, 'workflowAccess', async () => { throw { code: '42703', message: 'column foo does not exist' }; });
  t.after(() => other.mock.restore());
  await assert.rejects(mutateWorkflowPlaylist(principal, '7', 'reorder', '"playlist-3"', { songIds: ['1'] }), error => error.code === '42703');
});

test('add and remove keep their 100-song limit and reorders keep an upper bound', async t => {
  const access = mock.method(playlistRepository, 'workflowAccess', async () => ({}));
  t.after(() => access.mock.restore());
  for (const action of ['add', 'remove']) {
    await assert.rejects(mutateWorkflowPlaylist(principal, '7', action, '"playlist-3"', { songIds: ids(101) }), { status: 400 });
  }
  await assert.rejects(mutateWorkflowPlaylist(principal, '7', 'reorder', '"playlist-3"', { songIds: ids(MAX_REORDER_IDS + 1) }), { status: 400 });
  await assert.rejects(mutateWorkflowPlaylist(principal, '7', 'reorder', '"playlist-3"', { songIds: ['1', '1'] }), { status: 400 });
  assert.equal(access.mock.callCount(), 0);
});
