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

test('v2 binds named play and queue plans to the track title and artist from the prompt', () => {
  const workflowId = 'w-named-track';
  for (const [prompt, query, action] of [
    ['Phát bài Glad To Be Stuck Inside của HoliznaCC0', 'Glad To Be Stuck Inside', 'player.play'],
    ['Thêm Morning Coffee của HoliznaCC0 vào hàng chờ', 'Morning Coffee', 'queue.add'],
  ]) {
    const request = { prompt, workflowId };
    const expected = workflowPlan(workflowId, resolveMusicIntent(prompt));
    assert.deepEqual(expected.steps[0].args, {
      mode: 'metadata', query, artist: 'HoliznaCC0', limit: 1, entityType: 'tracks',
    });
    assert.equal(expected.steps[1].op, action);
    assert.deepEqual(admitWorkflowPlan(expected, request), expected);

    const legacy = structuredClone(expected);
    delete legacy.steps[0].args.artist;
    delete legacy.steps[0].args.entityType;
    for (const variant of [query, `${query} của HoliznaCC0`, `${query} HoliznaCC0`]) {
      legacy.steps[0].args.query = variant;
      assert.deepEqual(admitWorkflowPlan(legacy, request), expected);
    }
    legacy.steps[0].args.query = `${query} Other Artist`;
    assert.equal(admitWorkflowPlan(legacy, request), null);

    const conflict = structuredClone(expected);
    conflict.steps[0].args.artist = 'Other Artist';
    assert.equal(admitWorkflowPlan(conflict, request), null);
  }
});

test('adding a named song to the end of the queue preserves the artist and never starts playback', () => {
  const prompt = 'Thêm Soft Desk Lamp 02 của AuraTune Public Artist vào cuối hàng chờ';
  const intent = resolveMusicIntent(prompt);
  assert.deepEqual(intent?.steps.map(step => step.op), ['catalog.search', 'queue.add']);
  assert.equal(intent.steps[0].args.query, 'Soft Desk Lamp 02');
  assert.equal(intent.steps[0].args.artist, 'AuraTune Public Artist');
  assert.deepEqual(intent, resolveMusicIntent(prompt.replace('vào cuối', 'vào')));
});

test('queue suffix preserves collection and compound searches', () => {
  for (const target of ['album Rainy Window', 'playlist Đi học', 'nghệ sĩ Vũ']) {
    const result = resolveMusicIntent('thêm ' + target + ' vào cuối hàng chờ');
    assert.equal(result.steps[0].op, 'catalog.collection');
    assert.deepEqual(result, resolveMusicIntent('thêm ' + target + ' vào hàng chờ'));
  }
  for (const prefix of ['tìm và thêm Rainy Window', 'tìm Rainy Window rồi thêm']) {
    const result = resolveMusicIntent(prefix + ' vào cuối hàng chờ');
    assert.deepEqual(result.steps.map(s => s.op), ['catalog.search', 'queue.add']);
    assert.deepEqual(result, resolveMusicIntent(prefix + ' vào hàng chờ'));
  }
});

test('distinguishes artists, broad playback and descriptions from exact titles', () => {
  assert.deepEqual(resolveMusicIntent('phát nhạc của Vũ?'), resolveMusicIntent('phát nghệ sĩ Vũ'));
  assert.equal(resolveMusicIntent('mở nhạc của ca sĩ?'), null);
  assert.equal(resolveMusicIntent('mở nhạc của rừng của Hiền Thục').steps[0].args.query, 'nhạc của rừng');
  assert.deepEqual(resolveMusicIntent('Bật nhạc lên'), resolveMusicIntent('Bật nhạc'));
  for (const prompt of ['Tìm cho mình mấy bài chill để học bài đêm khuya', 'phát lofi chill để code', 'thêm nhạc năng lượng vào hàng chờ, âm lượng 40%']) {
    assert.equal(resolveMusicIntent(prompt).steps[0].args.mode, 'semantic');
  }
});
