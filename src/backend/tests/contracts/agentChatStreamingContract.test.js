import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import agentRoutes from '../../routes/agentRoutes.js';
import { JWT_SECRET } from '../../utils/authHelpers.js';
import { db } from '../../repositories/authRepository.js';
import agentConfig from '../../config/agentConfig.js';
import { workflowPlan } from '../../../shared/agentWorkflowContract.js';
import { resolveMusicIntent } from '../../../shared/agentMusicIntent.js';

let server;
let baseUrl;
let validToken;

before(async () => {
  const app = express();
  app.use(express.json());
  app.use('/api/v1/agent', agentRoutes);
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/agent`;

  // Create an active session for u-demo in memDb
  const { db: memDb } = await import('../../db.js');
  const user = memDb.findUserById('u-demo') || {
    id: 'u-demo',
    email: 'demo@auratune.vn',
    role: 'listener'
  };
  const session = memDb.createSession({
    user_id: user.id,
    refresh_token_hash: 'mock-hash',
    device_info: 'test-agent',
    ip_address: '127.0.0.1'
  });

  validToken = jwt.sign(
    {
      user_id: user.id,
      email: user.email,
      role: user.role,
      session_id: session.id
    },
    JWT_SECRET,
    { expiresIn: '15m' }
  );
});

test('v2 validates auth and original effects, filters provider context, and rejects incomplete streams', async (t) => {
  const originalUrl = agentConfig.aiAgentServiceUrl;
  const validDate = new Date(Date.now() + 60_000).toISOString();
  t.mock.method(db, 'findSessionById', async id => id === 'v2-active' ? {
    user_id: 'a', expires_at: validDate, inactive_at: validDate, device_info: 'test-agent',
  } : null);
  t.mock.method(db, 'findUserById', async id => ({ id }));
  const token = (user_id, session_id) => jwt.sign({ user_id, session_id }, JWT_SECRET, { expiresIn: '15m' });
  let providerInput;
  let providerCase = 'ready';
  const upstream = express();
  upstream.use(express.json());
  upstream.post('/ai/agent/stream', (req, res) => {
    providerInput = req.body;
    const workflowId = req.body.workflowId;
    const intent = resolveMusicIntent(providerCase === 'expanded' ? 'Tìm và thêm nhạc không lời vào hàng chờ' : req.body.prompt) ?? resolveMusicIntent('Tạm dừng');
    const plan = workflowPlan(workflowId, intent);
    const frame = (sequence, type, fields) => {
      const event = { sequence, type, protocolVersion: 2, workflowId, ...fields };
      return 'event: ' + type + '\ndata: ' + JSON.stringify(event) + '\n\n';
    };
    res.set('Content-Type', 'text/event-stream');
    if (providerCase === 'timeout') return res.end(frame(1, 'done', {
      outcome: 'unavailable', totalDurationMs: 8000, source: { provider: 'local_fallback', reason: 'timeout' },
    }));
    res.write(frame(1, 'plan', { plan }));
    if (providerCase !== 'incomplete') res.write(frame(2, 'done', {
      outcome: 'ready', planId: plan.planId, totalDurationMs: 10,
      source: { provider: 'gemini', model: 'fixture', responseId: 'provider-r' },
    }));
    res.end();
  });
  const listener = await new Promise(resolve => { const app = upstream.listen(0, () => resolve(app)); });
  agentConfig.aiAgentServiceUrl = 'http://127.0.0.1:' + listener.address().port;
  t.after(() => { agentConfig.aiAgentServiceUrl = originalUrl; listener.close(); });
  const send = (body, accessToken = token('a', 'v2-active')) => fetch(baseUrl + '/chat', {
    method: 'POST', headers: {
      'Content-Type': 'application/json', Authorization: 'Bearer ' + accessToken, 'User-Agent': 'test-agent',
    }, body: JSON.stringify({ protocolVersion: 2, workflowId: 'work', ...body }),
  });
  for (const invalid of [token('b', 'v2-active'), token('a', 'missing'), token('a')]) {
    assert.equal((await send({ prompt: 'Tạm dừng' }, invalid)).status, 401);
  }
  assert.equal((await send({ prompt: 'hi', userId: 'b' })).status, 400);
  assert.equal((await send({ prompt: 'x'.repeat(501) })).status, 400);
  assert.equal((await send({ prompt: 'hi', context: { history: ['private'] } })).status, 400);
  assert.equal(providerInput, undefined);

  const passed = await (await send({
    prompt: 'Tạm dừng', context: { currentTrack: { id: 'private-track', title: 'private' }, displayedTrackIds: ['private-track'] },
  })).text();
  assert.deepEqual(providerInput, { protocolVersion: 2, workflowId: 'work', prompt: 'Tạm dừng' });
  assert.match(passed, /event: plan/);
  assert.match(passed, /"responseId":"provider-r"/);

  providerCase = 'expanded';
  const declined = await (await send({ prompt: 'Tìm nhạc không lời' })).text();
  assert.doesNotMatch(declined, /event: plan/);
  assert.match(declined, /"outcome":"needs_clarification"/);
  await send({ prompt: 'Email test@example.invalid hoặc token Bearer opaque' });
  assert.doesNotMatch(providerInput.prompt, /test@example|opaque/);

  providerCase = 'incomplete';
  const incomplete = await (await send({ prompt: 'Tạm dừng' })).text();
  assert.match(incomplete, /event: error/);
  assert.doesNotMatch(incomplete, /event: (?:plan|done)/);

  for (const provider of ['ready', 'timeout']) {
    providerCase = provider;
    const response = await send({ prompt: 'Mở bảng xếp hạng' });
    assert.equal(response.status, 200);
    const reply = await response.text();
    assert.match(reply, /"op":"navigation.open"/);
    assert.match(reply, /"destination":"charts"/);
    assert.match(reply, /"outcome":"ready"/);
    assert.match(reply, provider === 'ready' ? /"provider":"gemini"/ : /"provider":"backend_fallback"/);
  }
});

after(() => {
  server?.close();
});

describe('POST /api/v1/agent/chat (T016 - US2 Streaming Contract)', () => {
  test('returns 401 UNAUTHORIZED when Authorization header is missing', async () => {
    const res = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'Hello' })
    });

    assert.equal(res.status, 401);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error?.code, 'UNAUTHORIZED');
  });

  test('returns 400 VALIDATION_ERROR when prompt is empty or missing', async () => {
    const res = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${validToken}`,
        'User-Agent': 'test-agent'
      },
      body: JSON.stringify({ prompt: '   ' })
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.success, false);
    assert.equal(body.error?.code, 'VALIDATION_ERROR');
    assert.ok(body.error?.details?.length > 0);
  });

  test('opens valid text/event-stream and yields thinking, text, and done events', async () => {
    const res = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${validToken}`,
        'User-Agent': 'test-agent'
      },
      body: JSON.stringify({
        prompt: 'Xin chào',
        context: {
          currentTrack: { id: 't1', title: 'Demo Song', artist: 'Artist' },
          isPlaying: true,
          volume: 80
        }
      })
    });

    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type') || '', /text\/event-stream/);

    const text = await res.text();
    assert.ok(text.includes('event: thinking'), 'Should include thinking event');
    assert.ok(text.includes('event: text'), 'Should include text event');
    assert.ok(text.includes('event: done'), 'Should include done event');
  });
});
