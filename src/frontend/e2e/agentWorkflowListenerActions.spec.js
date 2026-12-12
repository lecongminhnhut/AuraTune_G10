import assert from 'node:assert/strict';
import test from 'node:test';
import { idFor, workflowApp } from './fixtures/agentWorkflowBrowser.js';

test('same-account likes, replay and qualified playback use the real owner paths', async t => {
  const app = await workflowApp(t);
  await app.submit('Thích bài này');
  await app.completed();
  await app.submit('Thích bài này');
  await app.completed();
  assert.deepEqual(app.state.liked, [idFor('C')]);
  assert.equal(app.state.requests.filter(req => req.path.endsWith('/like')).length, 1);

  await app.submit('Phát bài A');
  await app.completed();
  const recorded = app.page.waitForRequest(req => req.method() === 'POST' && req.url().endsWith('/users/me/history'), { timeout: 20_000 });
  await app.page.evaluate(() => { window.workflowAudio.at(-1).playbackRate = 4; });
  await recorded;
  await app.submit('Xem lịch sử nghe');
  await app.completed();
  assert.equal(app.state.history.filter(entry => entry.song_id === idFor('A')).length, 1);
  await app.submit('Phát lại bài thứ nhất trong lịch sử');
  await app.completed();
  assert.match((await app.media()).src, new RegExp('/' + idFor('A') + '/stream$'));
  const other = await workflowApp(t, { person: 'listener-b' });
  await other.submit('Xem lịch sử nghe');
  await other.completed();
  assert.equal(other.state.history.length, 0);
  await other.lastRun().getByText(/Chưa có mục lịch sử khả dụng/).waitFor();
});

test('discovery reads the ranked listener catalog without mutating the player', async t => {
  const app = await workflowApp(t);
  const before = await app.media();
  await app.submit('Khám phá bảng xếp hạng');
  await app.completed();
  await app.lastRun().getByText(/Bảng xếp hạng · Q,/).waitFor();
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q'].map(idFor));
  assert.equal((await app.media()).src, before.src);
  await app.submit('Khám phá thể loại Study');
  await app.completed();
  await app.lastRun().getByText(/Thể loại Study · Q,/).waitFor();
  assert.equal((await app.media()).paused, false);
});

test('album, artist, same-account library and authorized navigation read back from independently scoped APIs', async t => {
  let saved = false;
  let follows = false;
  let bookmarked = false;
  const album = { id: '81', title: 'Fixture Album', artist: { id: '91', name: 'Fixture Artist' },
    tracks: [{ id: idFor('A'), title: 'A' }, { id: idFor('B'), title: 'B' }] };
  const artist = { id: '91', name: 'Fixture Artist', imageUrl: null, biography: null, followedAt: '2026-11-01T00:00:00Z' };
  const playlist = { id: '610', title: 'Fixture Playlist', status: 'Public', ownerId: 'listener-b', trackIds: [idFor('A')] };
  const app = await workflowApp(t, { setup(state) {
    state.routes = async ({ path, request, method, reply }) => {
      if (path === '/search') {
        const search = new URL(request.url()).searchParams;
        if (search.get('type') === 'albums') { await reply([album]); return true; }
        if (search.get('type') === 'artists') { await reply([artist]); return true; }
        if (search.get('type') === 'playlists') { await reply([playlist]); return true; }
        if (search.get('type') === 'tracks' && search.get('q') === artist.name) {
          await reply([{ id: idFor('A'), artist_id: artist.id }, { id: idFor('B'), artist_id: artist.id }]);
          return true;
        }
      }
      if (path === '/albums/81' && method === 'GET') { await reply(album); return true; }
      if (path === '/playlists/610') { await reply({ ...playlist, isBookmarked: bookmarked }); return true; }
      if (path === '/playlists/610/bookmark') { bookmarked = true; await reply({ saved: true }); return true; }
      if (path === '/users/me/playlists') { await reply(bookmarked ? [{ ...playlist, isBookmarked: true }] : []); return true; }
      if (path === '/users/me/saved-albums') { await reply(saved ? [album] : []); return true; }
      if (path === '/albums/81/save') { saved = method === 'PUT'; await reply({ saved }); return true; }
      if (path === '/artists/91') {
        await reply(state.faults.has('hide-artist') ? null : artist, state.faults.has('hide-artist') ? 404 : 200);
        return true;
      }
      if (path === '/artists/91/follow') { follows = method === 'PUT'; await reply(null); return true; }
      if (path === '/users/me/following-artists') { await reply({ complete: true, artists: follows ? [artist] : [] }); return true; }
      return false;
    };
  } });
  const before = await app.media();
  for (const prompt of ['Xem album Fixture Album', 'Lưu album Fixture Album', 'Theo dõi nghệ sĩ Fixture Artist',
    'Lưu playlist Fixture Playlist', 'Xem thư viện']) {
    await app.submit(prompt);
    await app.completed();
  }
  assert.equal(saved, true);
  assert.equal(follows, true);
  assert.equal(bookmarked, true);
  await app.lastRun().getByText(/Thư viện · Fixture Playlist, Fixture Album, Fixture Artist/).waitFor();
  await app.submit('Mở bảng xếp hạng');
  await app.completed();
  assert.match(app.page.url(), /\/charts$/);
  assert.equal((await app.media()).src, before.src);
  await app.submit('Thêm album Fixture Album vào hàng chờ');
  await app.completed();
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q', 'A', 'B'].map(idFor));
  for (const prompt of ['Xem danh sách bài của nghệ sĩ Fixture Artist', 'Bỏ lưu album Fixture Album', 'Bỏ theo dõi nghệ sĩ Fixture Artist']) {
    await app.submit(prompt);
    await app.completed();
  }
  assert.equal(saved, false);
  assert.equal(follows, false);
  const afterQueue = await app.persistedQueue();
  app.state.faults.add('hide-artist');
  await app.submit('Phát nghệ sĩ Fixture Artist');
  await app.lastRun().getByText(/Nghệ sĩ này không khả dụng/).waitFor();
  assert.deepEqual((await app.persistedQueue()).queueIds, afterQueue.queueIds);
  assert.equal((await app.media()).src, before.src);
});
