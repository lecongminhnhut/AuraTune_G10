import assert from 'node:assert/strict';
import test from 'node:test';
import { idFor, workflowApp } from './fixtures/agentWorkflowBrowser.js';
import { indieIds, playlistFixtures } from './fixtures/agentWorkflowPlaylists.js';

const create = '$playlist Đi làm, 5 bài indie Việt';
const retry = app => app.lastRun().getByRole('button', { name: 'Thử lại bước này' });
const approval = app => app.lastRun().getByRole('button', { name: 'Xác nhận', exact: true });

test('partial or lost playlist acknowledgement keeps one identity and reconciles only missing tracks', async t => {
  for (const fault of ['partial-add', 'lost-add']) {
    let owner;
    const app = await workflowApp(t, { setup(state) { owner = playlistFixtures(state); } });
    const before = await app.media();
    app.state.faults.add(fault);
    if (fault === 'partial-add') app.state.faults.add('lost-create');
    await app.submit(create);
    await retry(app).waitFor();
    const [entry] = owner.items.values();
    assert.equal(entry.status, 'Private');
    assert.deepEqual(entry.trackIds, fault === 'partial-add' ? indieIds.slice(0, 1) : indieIds);
    await retry(app).click();
    await app.completed();
    assert.equal(owner.items.size, 1);
    assert.deepEqual(owner.items.get(entry.id).trackIds, indieIds);
    assert.equal(owner.writes.filter(write => write.operation === 'create').length, 1);
    const adds = owner.writes.filter(write => write.operation === 'add');
    assert.equal(adds.length, fault === 'partial-add' ? 2 : 1);
    if (adds.length === 2) assert.deepEqual(adds[1].payload.songIds, indieIds.slice(1));
    assert.equal((await app.media()).src, before.src);
    assert.equal((await app.media()).paused, false);
  }
});

test('Retry preserves compatible edits, inserts missing middle tracks and recomputes stale writes', async t => {
  let owner;
  const app = await workflowApp(t, { setup(state) { owner = playlistFixtures(state); } });
  app.state.faults.add('partial-add');
  await app.submit(create);
  await retry(app).waitFor();
  const [entry] = owner.items.values();
  owner.modify(entry, [indieIds[0], idFor('X'), indieIds[2]]);
  app.state.faults.add('stale-add');
  await retry(app).click();
  await app.lastRun().getByText(/Playlist đã đổi/).waitFor();
  assert.deepEqual(entry.trackIds, [indieIds[0], idFor('X'), indieIds[2]]);
  await retry(app).click();
  await app.completed();
  const add = owner.writes.at(-1);
  assert.deepEqual(add.payload.placements, [
    { songId: indieIds[1], beforeSongId: indieIds[2] }, { songId: indieIds[3], beforeSongId: null },
    { songId: indieIds[4], beforeSongId: null },
  ]);
  assert.deepEqual(entry.trackIds, [indieIds[0], idFor('X'), ...indieIds.slice(1)]);
});

test('Retry asks before restoring a song manually removed from the original playlist', async t => {
  let owner;
  const app = await workflowApp(t, { setup(state) { owner = playlistFixtures(state); } });
  app.state.faults.add('partial-add');
  await app.submit(create);
  await retry(app).waitFor();
  const [entry] = owner.items.values();
  owner.modify(entry, []);
  await retry(app).click();
  await app.lastRun().getByRole('button', { name: 'Khôi phục bài đã bỏ' }).waitFor();
  assert.deepEqual(entry.trackIds, []);
  assert.equal(owner.writes.filter(write => write.operation === 'add').length, 1);
  await app.lastRun().getByRole('button', { name: 'Giữ chỉnh sửa của tôi' }).click();
  await app.completed();
  assert.deepEqual(entry.trackIds, indieIds.slice(1));
});

test('private ownership is denied for both add and focus while active audio continues', async t => {
  let owner;
  const app = await workflowApp(t, { setup(state) {
    owner = playlistFixtures(state, [{ title: 'Private fixture', ownerId: 'listener-b', trackIds: indieIds }]);
  } });
  const [entry] = owner.items.values();
  const initial = await app.media();
  for (const prompt of ['Thêm bài này vào playlist /playlist/' + entry.id, '$focus từ playlist /playlist/' + entry.id + ', giữ bài đang phát']) {
    await app.submit(prompt);
    await app.lastRun().getByText(/Playlist này không khả dụng/).waitFor();
    assert.doesNotMatch(await app.lastRun().innerText(), /Private fixture/);
    assert.deepEqual(entry.trackIds, indieIds);
  }
  assert.equal(owner.writes.length, 0);
  assert.equal((await app.media()).src, initial.src);
  assert.equal((await app.media()).paused, false);
});

test('protected visibility and delete verify actual metadata and respect Cancel', async t => {
  let owner;
  const app = await workflowApp(t, { setup(state) { owner = playlistFixtures(state, [{ title: 'Đi làm', trackIds: indieIds.slice(0, 2) }]); } });
  const [entry] = owner.items.values();
  await app.submit('Đổi playlist Đi làm sang công khai');
  await approval(app).waitFor();
  assert.equal(entry.status, 'Private');
  await approval(app).click();
  await app.completed();
  assert.equal(entry.status, 'Public');
  await app.submit('Xóa playlist Đi làm');
  await app.lastRun().getByRole('button', { name: 'Hủy', exact: true }).click();
  await app.lastRun().getByText('Đã dừng các bước chưa chạy.').waitFor();
  assert.equal(owner.items.size, 1);
  await app.submit('Xóa playlist Đi làm');
  await approval(app).click();
  await app.completed();
  assert.equal(owner.items.size, 0);
  assert.equal((await app.media()).paused, false);
});

test('ambiguous 404 after lost delete acknowledgement stays unverified with no retry', async t => {
  let owner;
  const app = await workflowApp(t, { setup(state) { owner = playlistFixtures(state, [{ title: 'Đi làm', trackIds: indieIds }]); } });
  await app.submit('Xóa playlist Đi làm');
  app.state.faults.add('lost-delete');
  await approval(app).click();
  await app.lastRun().getByText('Chưa xác minh được playlist đã bị xóa.').waitFor();
  assert.equal(owner.items.size, 1);
  assert.equal(owner.writes.filter(write => write.operation === 'delete').length, 1);
  assert.equal(await retry(app).count(), 0);
  assert.equal((await app.media()).paused, false);
});

test('bulk additions preview saved membership and playlist playback supplies a control and real media', async t => {
  let owner;
  const app = await workflowApp(t, { setup(state) { owner = playlistFixtures(state, [{ title: 'Đi làm', trackIds: [idFor('A'), idFor('B')] }]); } });
  const [entry] = owner.items.values();
  await app.submit('Thêm hai bài I3 và I4 vào playlist Đi làm');
  await approval(app).waitFor();
  assert.deepEqual(entry.trackIds, [idFor('A'), idFor('B')]);
  await approval(app).click();
  await app.completed();
  assert.deepEqual(entry.trackIds, [idFor('A'), idFor('B'), ...indieIds.slice(2, 4)]);
  await app.submit('Phát playlist Đi làm');
  await app.completed();
  assert.match((await app.media()).src, new RegExp('/' + idFor('A') + '/stream$'));
  await app.lastRun().getByRole('button', { name: 'Tạm dừng playlist Đi làm' }).click();
  await app.page.waitForFunction(() => window.workflowAudio.at(-1).paused);
  assert.equal((await app.media()).paused, true);
});
