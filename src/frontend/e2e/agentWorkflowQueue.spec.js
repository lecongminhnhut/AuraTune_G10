import assert from 'node:assert/strict';
import test from 'node:test';
import { idFor, workflowApp } from './fixtures/agentWorkflowBrowser.js';

test('focus accepts keyboard selection and explicit constraints, verifies ranked filter and preserves media', async t => {
  const app = await workflowApp(t, { queue: [] });
  const before = await app.media();
  await app.composer.fill('$fo');
  await app.composer.press('Tab');
  assert.equal(await app.composer.inputValue(), '$focus');
  assert.equal(await app.lastRun().count(), 0);
  await app.submit('$focus nhạc không lời, giữ bài đang phát');
  await app.completed();
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'A', 'B'].map(idFor));
  assert.equal((await app.media()).src, before.src);
  assert.equal((await app.media()).paused, false);
  assert.match(await app.lastRun().innerText(), /2\/5 bài/);
});

test('QA-16 queue accepts confirmed instrumental and Indie Việt results while rejecting false and missing evidence', async t => {
  const app = await workflowApp(t, { setup(state) {
    state.routes = async ({ path, request, reply }) => {
      const url = new URL(request.url());
      if (path === '/search' && url.searchParams.get('mode') === 'semantic') {
        await reply(['A', 'I1', 'V', 'X'].map(title => ({ id: idFor(title), title, type: 'track' })));
        return true;
      }
      if (url.searchParams.get('view') === 'workflow') {
        const id = path.split('/').at(-1);
        const title = ['A', 'I1', 'V', 'X'].find(value => idFor(value) === id);
        if (title) {
          const evidence = { A: { instrumental: true, indieViet: false }, I1: { instrumental: false, indieViet: true },
            V: { instrumental: false, indieViet: false }, X: null };
          await reply({ id, title, genre: 'Indie Việt', is_active: true, playable: true, catalogSource: 'database', filterEvidence: evidence[title] });
          return true;
        }
      }
      return false;
    };
  } });
  await app.submit('$focus nhạc không lời, giữ bài đang phát');
  await app.completed();
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q', 'A'].map(idFor));
  await app.submit('$focus nhạc indie Việt, giữ bài đang phát');
  await app.completed();
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q', 'A', 'I1'].map(idFor));
});

test('playlist-sourced focus checks authorized membership with playlist order', async t => {
  const songIds = ['B', 'V', 'A'].map(idFor);
  const playlist = {
    id: '500', title: 'Học bài', ownerId: 'listener-a', status: 'Private', trackIds: songIds,
    songs: songIds.map(id => ({ song_id: id })),
  };
  const app = await workflowApp(t, { queue: [], setup(state) {
    state.routes = async ({ path, reply }) => {
      if (path === '/users/me/playlists') { await reply([playlist]); return true; }
      if (path === '/playlists/500') { await reply(playlist); return true; }
      return false;
    };
  } });
  await app.submit('$focus từ playlist Học bài, nhạc không lời, giữ bài đang phát');
  await app.completed();
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'B', 'A'].map(idFor));
  assert.match((await app.media()).src, new RegExp('/' + idFor('C') + '/stream$'));
});

test('ordinal follows displayed rank rather than rerunning search', async t => {
  const app = await workflowApp(t);
  await app.submit('Tìm nhạc không lời');
  await app.completed();
  app.state.faults.add('search');
  await app.submit('Phát bài thứ hai');
  await app.completed();
  assert.match((await app.media()).src, new RegExp('/' + idFor('B') + '/stream$'));
  assert.equal(app.state.requests.filter(req => req.path === '/search').length, 1);
});

test('queue read, single-occurrence edit and Play Next verify order without setting playback', async t => {
  const app = await workflowApp(t, { queue: ['A', 'B', 'A'] });
  const before = await app.media();
  await app.submit('/queue');
  await app.completed();
  await app.lastRun().getByText(/Bài hiện tại · C/).waitFor();
  await app.submit('Xóa bài thứ ba khỏi hàng chờ');
  await app.completed();
  assert.deepEqual((await app.persistedQueue()).queueOccurrences, ['o0', 'o1', 'o2']);
  await app.submit('Xếp bài B phát tiếp theo');
  await app.completed();
  const queue = await app.persistedQueue();
  assert.deepEqual(queue.queueOccurrences, ['o0', 'o2', 'o1']);
  assert.deepEqual(queue.pinnedNextIds, [idFor('B')]);
  assert.equal((await app.media()).src, before.src);
});
