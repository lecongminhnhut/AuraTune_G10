import assert from 'node:assert/strict';
import test from 'node:test';
import { idFor, workflowApp } from './fixtures/agentWorkflowBrowser.js';

test('keyboard fills a quick command, sends once, and verifies real pause/resume', async t => {
  const app = await workflowApp(t);
  await app.composer.fill('/pa');
  await app.composer.press('Enter');
  assert.equal(await app.composer.inputValue(), '/pause');
  assert.equal((await app.media()).paused, false);
  assert.equal(app.state.requests.filter(req => req.path === '/agent/session').length, 0);
  const start = Date.now();
  await app.composer.press('Enter');
  await app.completed();
  assert.ok(Date.now() - start <= 1000, 'pause feedback completed within one second');
  const paused = await app.media();
  assert.equal(paused.paused, true);
  await app.submit('/pause');
  await app.completed();
  assert.equal((await app.media()).time, paused.time);
  await app.submit('/resume');
  await app.completed();
  await app.page.waitForFunction(previous => window.workflowAudio.at(-1).currentTime > previous, paused.time);
  assert.match((await app.media()).src, new RegExp('/' + idFor('C') + '/stream$'));
  assert.equal(app.state.requests.filter(req => req.path === '/agent/chat').length, 0);
});

test('a natural workflow verifies search, appends the results and plays first while preserving order', async t => {
  const app = await workflowApp(t);
  await app.submit('Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu');
  await app.completed();
  await app.page.waitForFunction(() => window.workflowAudio.at(-1).currentTime > 0.1);
  assert.match((await app.media()).src, new RegExp('/' + idFor('A') + '/stream$'));
  const queue = await app.persistedQueue();
  const cursor = queue.queueOccurrences.indexOf(queue.currentOccurrenceId);
  assert.deepEqual(queue.queueIds.slice(cursor + 1), [idFor('Q'), idFor('B')]);
  assert.equal(await app.lastRun().locator('[data-provider="gemini"]').getAttribute('data-response-id'), 'fixture-response');
});

test('compound queue action verifies volume and retains active playback', async t => {
  const app = await workflowApp(t, { queue: [] });
  const before = await app.media();
  await app.submit('Thêm bài A vào hàng chờ rồi đặt âm lượng 60%');
  await app.completed();
  assert.equal((await app.media()).volume, 0.6);
  assert.equal((await app.media()).src, before.src);
  const queue = await app.persistedQueue();
  assert.deepEqual(queue.queueIds, [idFor('C'), idFor('A')]);
});

test('playback errors verify the actual outcome and never select a substitute', async t => {
  for (const restore of [true, false]) {
    const app = await workflowApp(t);
    const before = await app.media();
    app.state.faults.add('audio:A');
    if (!restore) {
      await app.page.evaluate(path => {
        const audio = window.workflowAudio.at(-1);
        const play = audio.play.bind(audio);
        audio.play = () => {
          if (!audio.src.endsWith(path)) return play();
          audio.pause();
          return Promise.reject(new DOMException('Fixture blocked resuming the old source', 'NotAllowedError'));
        };
      }, '/' + idFor('C') + '/stream');
    }
    await app.submit('Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu');
    await app.lastRun().getByText(/Không phát được A/).waitFor();
    const after = await app.media();
    if (restore) {
      assert.equal(after.src, before.src);
      assert.equal(after.paused, false);
      assert.ok(after.time >= before.time - 0.1);
    } else {
      assert.equal(after.paused, true);
    }
    assert.equal(app.state.requests.some(req => [idFor('B'), idFor('Q')].some(id => req.path === '/songs/' + id + '/stream')), false);
  }
});

test('manual player change before start prompts for choice and Stop keeps chosen audio', async t => {
  let release;
  let waitForHeldRead;
  const held = new Promise(resolve => { waitForHeldRead = resolve; });
  const app = await workflowApp(t, { setup(state) {
    let calls = 0;
    state.routes = async ({ path }) => {
      if (path === '/songs/' + idFor('A') && ++calls === 3) {
        await new Promise(resolve => { release = resolve; waitForHeldRead(); });
      }
      return false;
    };
  } });
  try {
    await app.submit('Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu');
    await Promise.race([held, new Promise((_, reject) => setTimeout(() => reject(new Error('Playback read was not held')), 5000))]);
    await app.page.getByRole('button', { name: 'Đóng AI Host' }).click();
    await app.page.getByRole('button', { name: 'Bài tiếp theo', exact: true }).filter({ visible: true }).click();
    release();
    await app.page.getByRole('button', { name: 'Mở AuraTune AI Host', exact: true }).click();
    await app.lastRun().getByText(/Trình phát đã đổi trong lúc chạy/).waitFor();
    await app.lastRun().getByRole('button', { name: 'Dừng', exact: true }).click();
    await app.lastRun().getByText('Đã dừng các bước chưa chạy.').waitFor();
    assert.match((await app.media()).src, new RegExp('/' + idFor('Q') + '/stream$'));
  } finally {
    release?.();
  }
});
