import assert from 'node:assert/strict';
import test from 'node:test';
import { createWorkflowRunner } from '../../src/components/chat/agentWorkflowRunner.js';
import { parseWorkflowInput } from '../../src/utils/agentWorkflowRegistry.js';
import { workflowPlan } from '../../../shared/agentWorkflowContract.js';

test('guest and a changed account cannot execute a local workflow on the old player', async () => {
  let session = null;
  let authorized;
  const held = new Promise(resolve => { authorized = resolve; });
  let effect = 0;
  const fake = {
    sessionIdentity: () => session,
    authorize: () => held,
    getAdapters: () => ({ 'player.setPlayback': () => { effect++; } }),
    resolveLocal: prompt => parseWorkflowInput(prompt).intent,
  };
  const runner = createWorkflowRunner(fake);
  const prompt = '/pause';
  const localPlan = workflowPlan('old', fake.resolveLocal(prompt));
  assert.throws(() => runner.start({ prompt, localPlan }), /đăng nhập/);
  session = 'a/sa';
  const running = runner.start({ prompt, localPlan });
  session = 'b/sb';
  runner.clear();
  authorized();
  await running;
  assert.equal(effect, 0);
  assert.equal(runner.control({ workflowId: 'old', stepId: 's1', decision: 'retry' }), undefined);
});
