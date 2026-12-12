import Ajv2020 from 'ajv/dist/2020.js';
import { hasOrderedDependencies, matchesResolvedIntent, workflowValidators } from '../../shared/agentWorkflowContract.js';
import { normalizeMusicName, resolveMusicIntent } from '../../shared/agentMusicIntent.js';

export const validateWorkflow = workflowValidators(Ajv2020);

export function validateWorkflowRequest(input) {
  const request = { ...input, prompt: typeof input?.prompt === 'string' ? input.prompt.trim() : input?.prompt };
  if (!request.prompt || !validateWorkflow('WorkflowRequest', request)) {
    throw Object.assign(new Error('Yêu cầu workflow v2 không hợp lệ.'), { code: 'VALIDATION_ERROR' });
  }
  return request;
}

export function admitWorkflowPlan(plan, request) {
  if (!validateWorkflow('WorkflowPlan', plan) || plan.workflowId !== request.workflowId) return null;
  const intent = resolveMusicIntent(request.prompt);
  if (!intent) return null;
  // Restore explicit filters and dependency edges that are already implied by
  // the original goal and typed references. Conflicting values still fail admission.
  const steps = plan.steps.map((step, index) => {
    const expected = intent.steps[index];
    const args = { ...step.args };
    if (step.op === 'catalog.search' && expected?.op === step.op) {
      for (const key of ['instrumental', 'genre']) {
        if (args[key] === undefined && expected.args[key] !== undefined) args[key] = expected.args[key];
      }
      if (expected.args.artist) {
        const { query, artist } = expected.args;
        const equivalentQueries = [query, `${query} của ${artist}`, `${query} ${artist}`];
        if ((args.artist === undefined || normalizeMusicName(args.artist) === normalizeMusicName(artist)) &&
            equivalentQueries.some(value => normalizeMusicName(value) === normalizeMusicName(args.query))) {
          args.query = query;
          args.artist = artist;
          args.entityType ??= 'tracks';
        }
      }
    }
    const refs = Object.values(args).flatMap(value => value?.stepId ? [value.stepId] : []);
    return { ...step, args, dependsOn: [...new Set([...step.dependsOn, ...refs])] };
  });
  const candidate = { ...plan, steps, constraints: { ...intent.constraints, ...plan.constraints } };
  return validateWorkflow('WorkflowPlan', candidate) && hasOrderedDependencies(candidate) &&
    matchesResolvedIntent(candidate, intent) ? candidate : null;
}
