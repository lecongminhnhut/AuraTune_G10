import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test from 'node:test';
import { resolveMusicIntent } from '../../shared/agentMusicIntent.js';
import { workflowPlan } from '../../shared/agentWorkflowContract.js';
import agentConfig from '../../backend/config/agentConfig.js';
import { streamWorkflowConversation } from '../../backend/services/agentConversationService.js';
import { idFor, workflowApp } from './fixtures/agentWorkflowBrowser.js';

async function checkContinues(app, before) {
  await app.page.waitForFunction(time => window.workflowAudio.at(-1).currentTime > time, before.time);
  const now = await app.media();
  assert.equal(now.src, before.src);
  assert.equal(now.paused, false);
}

test('chat renders each text delta before done while audio and queue continue', { timeout: 30_000 }, async t => {
  const first = 'Mình có thể giúp bạn tìm nhạc mới.';
  const second = ' Mình cũng có thể sắp xếp hàng chờ.';
  const responseReady = Promise.withResolvers();
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const { workflowId } = JSON.parse(body);
    let sequence = 0;
    const frame = (type, fields) => 'event: ' + type + '\ndata: ' + JSON.stringify({
      protocolVersion: 2, workflowId, sequence: ++sequence, type, ...fields,
    }) + '\n\n';
    response.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' });
    response.write(frame('thinking', { text: 'Đang chuẩn bị' }));
    response.write(frame('text', { delta: first }));
    responseReady.resolve({ response, frame });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const app = await workflowApp(t, { queue: ['Q', 'A'], setup(state) {
    state.routes = async ({ path, route }) => {
      if (path !== '/agent/chat') return false;
      await route.continue({ url: `http://127.0.0.1:${server.address().port}/chat` });
      return true;
    };
  } });
  const before = await app.media();
  const queue = await app.persistedQueue();
  await app.submit('Chào bạn, bạn giúp mình làm gì khi nghe nhạc?');
  const { response, frame } = await responseReady.promise;
  const run = app.lastRun();
  await run.getByText(first, { exact: true }).waitFor({ state: 'visible' });
  assert.equal(await run.getByRole('button', { name: 'Dừng' }).isVisible(), true);
  response.write(frame('text', { delta: second }));
  await run.getByText(first + second, { exact: true }).waitFor({ state: 'visible' });
  assert.equal(await run.getByRole('button', { name: 'Dừng' }).isVisible(), true);
  await checkContinues(app, before);
  response.end(frame('done', {
    outcome: 'reply', source: { provider: 'gemini', model: 'fixture', responseId: 'chat' }, totalDurationMs: 1,
  }));
  await run.getByRole('button', { name: 'Dừng' }).waitFor({ state: 'hidden' });
  assert.equal(await run.getByText(first + second, { exact: true }).isVisible(), true);
  const after = await app.persistedQueue();
  assert.deepEqual(after.queueIds, queue.queueIds);
  assert.deepEqual(after.queueOccurrences, queue.queueOccurrences);
});

test('chat, catalog and Gemini failures retain audio and do not retransmit a planning POST', async t => {
  const app = await workflowApp(t);
  const before = await app.media();
  for (const [fault, prompt, text] of [
    ['chat', 'Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu', 'Không nhận được kế hoạch hoàn chỉnh'],
    ['search', 'Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu', 'Tìm kiếm theo mô tả tạm thời'],
    ['404', 'Bài đang phát là gì?', 'model_not_found'],
    ['timeout', 'Bài đang phát là gì?', 'timeout'],
    ['no-match', 'Phát bài XYZ123NotReal', 'Không tìm thấy bài khả dụng'],
    ['no-filter-evidence', 'Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu', 'Chưa tìm được bài có dữ liệu catalog'],
  ]) {
    app.state.faults.add(fault);
    await app.submit(prompt);
    await app.lastRun().getByText(new RegExp(text)).waitFor();
    await checkContinues(app, before);
    assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q'].map(idFor));
    if (fault === '404' || fault === 'timeout') {
      const source = app.lastRun().locator('[data-provider="local_fallback"]');
      assert.equal(await source.getAttribute('data-model'), null);
      assert.equal(await source.getAttribute('data-response-id'), null);
    }
    app.state.faults.delete(fault);
  }
  assert.equal(app.state.requests.filter(req => req.path === '/agent/chat').length, 6);
});

test('QA-14 opening charts verifies navigation for Gemini and timeout fallback and retries a failed effect', async t => {
  let providerTimedOut = false;
  const sourceUrl = agentConfig.aiAgentServiceUrl;
  const server = createServer(async (request, response) => {
    let input = '';
    for await (const chunk of request) input += chunk;
    const body = JSON.parse(input);
    const { workflowId, prompt } = body;
    let sequence = 0;
    response.writeHead(200, { 'Content-Type': 'text/event-stream' });
    const emit = (type, fields) => response.write('event: ' + type + '\ndata: ' + JSON.stringify({
      workflowId, protocolVersion: 2, sequence: ++sequence, type, ...fields,
    }) + '\n\n');
    if (request.url === '/ai/agent/stream') {
      if (providerTimedOut) emit('done', { outcome: 'unavailable', totalDurationMs: 8000, source: { provider: 'local_fallback', reason: 'timeout' } });
      else {
        const plan = workflowPlan(workflowId, resolveMusicIntent(prompt));
        emit('plan', { plan });
        emit('done', { outcome: 'ready', planId: plan.planId, totalDurationMs: 1, source: { provider: 'gemini', model: 'fixture' } });
      }
      response.end();
    } else await streamWorkflowConversation(body, {
      sendThinking: text => emit('thinking', { text }), sendText: delta => emit('text', { delta }),
      sendPlan: plan => emit('plan', { plan }), sendDone: fields => { emit('done', fields); response.end(); },
      sendError: (message, code) => emit('error', { message, code }), end: () => response.end(), isClosed: () => response.destroyed,
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  agentConfig.aiAgentServiceUrl = 'http://127.0.0.1:' + server.address().port;
  t.after(() => { agentConfig.aiAgentServiceUrl = sourceUrl; server.closeAllConnections(); server.close(); });
  const app = await workflowApp(t, { setup(state) {
    state.routes = async ({ path, route }) => {
      if (path !== '/agent/chat') return false;
      await route.continue({ url: 'http://127.0.0.1:' + server.address().port + '/chat' });
      return true;
    };
  } });
  const explore = () => app.page.evaluate(() => { history.pushState({}, '', '/explore'); window.dispatchEvent(new PopStateEvent('popstate')); });
  await explore();
  await app.submit('Mở bảng xếp hạng');
  await app.completed();
  assert.equal(new URL(app.page.url()).pathname, '/charts');
  assert.equal(await app.lastRun().locator('[data-provider="gemini"]').count(), 1);

  providerTimedOut = true;
  await explore();
  await app.page.evaluate(() => {
    window.qaPushState = history.pushState;
    history.pushState = function (...args) { if (args[2] !== '/charts') window.qaPushState.apply(this, args); };
  });
  await app.submit('Mở bảng xếp hạng');
  await app.lastRun().getByText(/Chưa xác minh được trang đích/).waitFor();
  assert.equal(new URL(app.page.url()).pathname, '/explore');
  assert.equal(await app.lastRun().getByText(/Đã mở \/charts/).count(), 0);
  await app.page.evaluate(() => { history.pushState = window.qaPushState; });
  await app.lastRun().getByRole('button', { name: 'Thử lại bước này' }).click();
  await app.completed();
  assert.equal(new URL(app.page.url()).pathname, '/charts');
  assert.equal(await app.lastRun().locator('[data-provider="backend_fallback"]').count(), 1);
});

test('duplicate plan effects execute once and incomplete frames execute zero effects', async t => {
  const prompt = 'Tìm và thêm nhạc không lời vào hàng chờ';
  const app = await workflowApp(t);
  const before = await app.media();
  app.state.faults.add('incomplete');
  await app.submit(prompt);
  await app.lastRun().getByText(/Không nhận được kế hoạch hoàn chỉnh/).waitFor();
  assert.equal(app.state.requests.filter(req => req.path === '/search').length, 0);
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q'].map(idFor));
  app.state.faults.delete('incomplete');
  app.state.faults.add('error');
  await app.submit(prompt);
  await app.lastRun().getByText(/Không nhận được kế hoạch hoàn chỉnh/).waitFor();
  assert.equal(app.state.requests.filter(req => req.path === '/search').length, 0);
  app.state.faults.delete('error');
  app.state.faults.add('duplicate');
  await app.submit(prompt);
  await app.completed();
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q', 'A', 'B'].map(idFor));
  assert.equal(app.state.requests.filter(req => req.path === '/search').length, 1);
  await checkContinues(app, before);
});

test('browser admission rejects added effects even after a correlated done', async t => {
  const app = await workflowApp(t, { setup(state) {
    state.plan = prompt => {
      const base = resolveMusicIntent('Tìm và thêm nhạc không lời vào hàng chờ');
      if (prompt.includes('giữ')) {
        return { ...base, constraints: { ...base.constraints, keepCurrentPlayback: true }, steps: [
          ...base.steps, { stepId: 'extra', op: 'player.skip', args: { direction: 'next' }, dependsOn: ['s2'] },
        ] };
      }
      return base;
    };
  } });
  const before = await app.media();
  for (const prompt of ['Tìm nhạc không lời để học', 'Tìm và thêm nhạc không lời vào hàng chờ, giữ bài đang phát']) {
    await app.submit(prompt);
    await app.lastRun().getByText(/Yêu cầu chưa rõ/).waitFor();
  }
  assert.equal(app.state.requests.filter(req => req.path === '/search').length, 0);
  assert.deepEqual((await app.persistedQueue()).queueIds, ['C', 'Q'].map(idFor));
  await checkContinues(app, before);
});

test('SC-004 starts at least 19 of 20 from the expected personalized or trending fixture', { timeout: 120_000 }, async t => {
  const prompts = [
    'Bật nhạc đi', 'Phát nhạc đi', 'Mở nhạc đi', 'Cho mình nghe nhạc đi', 'Cho mình nghe vài bài đi',
    'Phát vài bài đi', 'Mở vài bài đi', 'Chọn nhạc rồi phát giúp mình', 'Phát gì đó cho mình nghe', 'Chọn vài bài cho mình nghe đi',
  ];
  const cohorts = [];
  for (const personalized of [true, false]) {
    let passed = 0;
    const expected = personalized ? 'A' : 'Q';
    for (const prompt of prompts) {
      const app = await workflowApp(t, { initial: null, audio: false, setup(state) { state.personalized = personalized ? ['A'] : []; } });
      try {
        await app.submit(prompt);
        await app.completed();
        await app.page.waitForFunction(id => {
          const audio = window.workflowAudio.at(-1);
          return audio.currentSrc.endsWith('/' + id + '/stream') && !audio.paused && audio.currentTime > 0.05;
        }, idFor(expected), { timeout: 3000 });
        assert.equal(await app.lastRun().locator('[data-provider="gemini"]').count(), 1);
        passed++;
      } catch (error) {
        t.diagnostic(prompt + ' · ' + expected + ' · ' + error.message);
      } finally {
        await app.page.context().close();
      }
    }
    cohorts.push(passed);
  }
  t.diagnostic('SC-004 fixtures: personalized ' + cohorts[0] + '/10, trending ' + cohorts[1] + '/10');
  assert.ok(cohorts[0] + cohorts[1] >= 19);
});
