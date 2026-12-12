import Ajv2020 from 'ajv/dist/2020.js';
import { workflowValidators } from '../../../shared/agentWorkflowContract.js';
import { readWorkflowStream } from '../../../shared/agentWorkflowSSE.js';

export const validateWorkflow = workflowValidators(Ajv2020);

const completedTurns = new WeakSet();

export async function collectWorkflowTurn(body, workflowId, options = {}) {
  const turn = await readWorkflowStream(body, { ...options, workflowId, validate: validateWorkflow });
  const result = freeze(turn);
  completedTurns.add(result);
  return result;
}

export const isCompletedPlannerTurn = turn => completedTurns.has(turn);

export function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
