import assert from 'node:assert/strict';
import test from 'node:test';
import { collectWorkflowTurn } from '../../src/utils/agentWorkflowProtocol.js';
import { resolveMusicIntent } from '../../../shared/agentMusicIntent.js';
import { workflowPlan } from '../../../shared/agentWorkflowContract.js';

const workflowId = 'w-stream';
const plan = workflowPlan(workflowId, resolveMusicIntent('Tạm dừng'));
const frame = (sequence, type, fields) => ({ protocolVersion: 2, workflowId, sequence, type, ...fields });
const thinking = frame(1, 'thinking', { text: 'Đang chuẩn bị' });
const proposed = frame(2, 'plan', { plan });
const done = frame(3, 'done', {
  outcome: 'ready', planId: plan.planId, source: { provider: 'gemini', model: 'm', responseId: 'r' }, totalDurationMs: 1,
});
function body(events) {
  return new Response(events.map(event => 'event: ' + event.type + '\r\ndata: ' + JSON.stringify(event) + '\r\n\r\n').join('')).body;
}

test('v2 buffers the plan until matching terminal done and deduplicates exact frames', async () => {
  const seen = [];
  const turn = await collectWorkflowTurn(body([thinking, proposed, proposed, done, done]), workflowId, {
    onEvent: event => seen.push(event.type),
  });
  assert.deepEqual(seen, ['thinking', 'plan', 'done']);
  assert.equal(turn.terminal.source.responseId, 'r');
  assert.deepEqual(turn.plan, plan);
  assert.ok(Object.isFrozen(turn.plan.steps));
});

test('v2 rejects incomplete, conflicting, out-of-scope and old-format streams', async () => {
  const cases = [
    [thinking, proposed],
    [thinking, proposed, { ...done, planId: 'foreign' }],
    [thinking, { ...proposed, workflowId: 'foreign' }, done],
    [thinking, { ...proposed, sequence: 5 }, done],
    [thinking, proposed, { ...proposed, plan: { ...plan, planId: 'changed' } }, done],
    [thinking, proposed, frame(3, 'error', { message: 'disconnected', code: 'BROKEN' })],
    [thinking, frame(2, 'tool_call', { id: 'legacy' }), proposed, done],
    [thinking, proposed, done, frame(4, 'text', { delta: 'extra' })],
  ];
  for (const events of cases) await assert.rejects(collectWorkflowTurn(body(events), workflowId));
});
