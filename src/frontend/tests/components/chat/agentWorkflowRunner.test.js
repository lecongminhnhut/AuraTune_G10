import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkflowRunner, verified, workflowProblem } from '../../../src/components/chat/agentWorkflowRunner.js';
import { collectWorkflowTurn } from '../../../src/utils/agentWorkflowProtocol.js';
import { resolveMusicIntent } from '../../../../shared/agentMusicIntent.js';
import { workflowPlan } from '../../../../shared/agentWorkflowContract.js';

async function readTurn(plan) {
  const events = [
    { sequence: 1, type: 'plan', plan },
    { sequence: 2, type: 'done', source: { provider: 'gemini', model: 'm' }, outcome: 'ready', planId: plan.planId, totalDurationMs: 1 },
  ].map(ev => ({ ...ev, protocolVersion: 2, workflowId: plan.workflowId }));
  const sse = events.map(ev => 'event: ' + ev.type + '\ndata: ' + JSON.stringify(ev) + '\n\n').join('');
  return collectWorkflowTurn(new Response(sse).body, plan.workflowId);
}
const ids = { kind: 'tracks', trackIds: ['1'] };

test('executor rejects an expanded intent before reading even when done matches', async () => {
  let reads = 0;
  const getAdapters = () => ({ 'catalog.search': () => { reads++; }, 'queue.add': () => {} });
  const runner = createWorkflowRunner({ sessionIdentity: () => 'A', authorize: async () => {}, getAdapters });
  const plan = workflowPlan('w-extra', resolveMusicIntent('Tìm và thêm nhạc không lời vào hàng chờ'));
  assert.throws(() => runner.start({ prompt: 'Tìm nhạc không lời', turn: { plan } }));
  const turn = await readTurn(plan);
  assert.throws(() => runner.start({ prompt: 'Tìm nhạc không lời', turn }), /Yêu cầu chưa rõ/);
  assert.equal(reads, 0);
});

test('a plain ACK cannot complete a step or start its dependent write', async () => {
  const events = [];
  const prompt = 'Tìm và thêm nhạc không lời vào hàng chờ';
  const turn = await readTurn(workflowPlan('w-ack', resolveMusicIntent(prompt)));
  const getAdapters = () => ({
    'catalog.search': () => ({ apply: async () => ({ status: 'completed', summary: 'ACK', retryable: false }) }),
    'queue.add': () => assert.fail('unverified read cannot start writer'),
  });
  const runner = createWorkflowRunner({ sessionIdentity: () => 'A', authorize: async () => {}, getAdapters, onEvent: e => events.push(e) });
  await runner.start({ prompt, turn });
  assert.equal(events.at(-2).result.status, 'unverified');
  assert.deepEqual(events.at(-1).remaining, ['s1', 's2']);
});

test('stop preserves verified in-flight results and never starts a later step', async () => {
  const events = [];
  let release;
  let started;
  const running = new Promise(resolve => { started = resolve; });
  const prompt = 'Thêm bài Một vào hàng chờ rồi đặt âm lượng 60%';
  const turn = await readTurn(workflowPlan('w-stop', resolveMusicIntent(prompt)));
  const getAdapters = () => ({
    'catalog.search': () => ({ result: verified('Đã đọc', ids) }),
    'queue.add': () => ({ apply: () => new Promise(resolve => { release = resolve; started(); }) }),
    'player.volume': () => assert.fail('stop must prevent the next effect'),
  });
  const runner = createWorkflowRunner({ sessionIdentity: () => 'A', authorize: async () => {}, getAdapters, onEvent: e => events.push(e) });
  const run = runner.start({ prompt, turn });
  await running;
  runner.control({ workflowId: 'w-stop', decision: 'stop' });
  release(verified('Đã thêm', { kind: 'queue', occurrenceIds: ['o1'], trackIds: ['1'] }));
  await run;
  assert.equal(events.findLast(e => e.stepId === 's2').result.status, 'completed');
  assert.equal(events.findLast(e => e.stepId === 's3').result.status, 'stopped');
  assert.equal(events.at(-1).outcome, 'stopped');
});

test('retry uses the same journal and ignores already verified steps', async () => {
  const events = [];
  let reads = 0;
  const prompt = 'Tìm và thêm nhạc không lời vào hàng chờ';
  const turn = await readTurn(workflowPlan('w-retry', resolveMusicIntent(prompt)));
  const getAdapters = () => ({
    'catalog.search': () => { reads++; return { result: verified('Đã đọc', ids) }; },
    'queue.add': ({ journal, attempt }) => {
      if (attempt === 1) {
        journal.wasSent = true;
        throw workflowProblem('Chưa rõ đã thêm hay chưa', 'ACK_LOST', { unverified: true, retryable: true });
      }
      assert.equal(journal.wasSent, true);
      return { result: verified('Đã đọc lại', { kind: 'queue', occurrenceIds: ['o1'], trackIds: ['1'] }) };
    },
  });
  const runner = createWorkflowRunner({ sessionIdentity: () => 'A', authorize: async () => {}, getAdapters, onEvent: e => events.push(e) });
  await runner.start({ prompt, turn });
  assert.equal(events.at(-1).outcome, 'unverified');
  await runner.control({ workflowId: 'w-retry', stepId: 's2', decision: 'retry' });
  assert.equal(reads, 1);
  assert.equal(events.at(-1).outcome, 'completed');
});
