import assert from 'node:assert/strict';
import test from 'node:test';
import Ajv2020 from 'ajv/dist/2020.js';
import schema from '../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts/workflow-v2.schema.json' with { type: 'json' };
import examples from '../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts/workflow-v2.examples.json' with { type: 'json' };
import { admitWorkflowPlan } from '../../services/agentWorkflowPlan.js';
import { resolveMusicIntent } from '../../../shared/agentMusicIntent.js';
import { workflowPlan } from '../../../shared/agentWorkflowContract.js';

const ajv = new Ajv2020({ strict: false });
ajv.addSchema(schema, 'workflow');
const validate = (type, value) => ajv.getSchema('workflow#/$defs/' + type)(value);

for (const [type, cases] of Object.entries(examples)) {
  test('v2 schema accepts ' + type + ' examples', () => {
    for (const value of cases) assert.equal(validate(type, value), true);
  });
}

test('v2 schema rejects unsupported operations, actor fields and incomplete verification', () => {
  const plan = examples.WorkflowPlan[0];
  const step = plan.steps[0];
  assert.equal(validate('WorkflowPlan', { ...plan, steps: [{ ...step, op: 'admin.delete' }] }), false);
  assert.equal(validate('WorkflowRequest', { ...examples.WorkflowRequest[0], userId: 'other' }), false);
  assert.equal(validate('WorkflowControl', { workflowId: 'w', stepId: 'a', decision: 'confirm' }), false);
  assert.equal(validate('StepResult', { status: 'completed', summary: 'OK', retryable: false }), false);
});

test('v2 validates reference graph and uses the original goal to restore explicit constraints', () => {
  const prompt = 'Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu';
  const workflowId = 'w-validation';
  const expected = workflowPlan(workflowId, resolveMusicIntent(prompt));
  const request = { prompt, workflowId };
  assert.deepEqual(admitWorkflowPlan({ ...expected, constraints: {} }, request), expected);
  const implicit = structuredClone(expected);
  delete implicit.steps[0].args.instrumental;
  implicit.steps[2].dependsOn = ['s2'];
  assert.deepEqual(admitWorkflowPlan(implicit, request), expected);
  for (const modify of [
    plan => { plan.steps[1].stepId = plan.steps[0].stepId; },
    plan => { plan.steps[1].dependsOn = ['s3']; },
    plan => { plan.steps[1].args.tracks = { stepId: 's1', output: 'playlist_id' }; },
    plan => { plan.steps[2].args.track.index = 2; },
  ]) {
    const candidate = structuredClone(expected);
    modify(candidate);
    assert.equal(admitWorkflowPlan(candidate, request), null);
  }
  assert.equal(admitWorkflowPlan(expected, { workflowId, prompt: 'Tìm nhạc không lời để học' }), null);
  assert.equal(admitWorkflowPlan(expected, { workflowId, prompt: prompt + ', giữ bài đang phát' }), null);
});
