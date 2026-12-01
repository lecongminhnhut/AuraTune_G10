import schema from '../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts/workflow-v2.schema.json' with { type: 'json' };

export function workflowValidators(Ajv) {
  const ajv = new Ajv({ strict: false, ownProperties: true });
  ajv.addSchema(schema, 'workflow');
  return (type, value) => ajv.getSchema('workflow#/$defs/' + type)(value);
}

export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

const outputs = {
  'catalog.search': ['tracks', 'track_at'],
  'catalog.discover': ['tracks', 'track_at'],
  'playlist.get': ['tracks', 'track_at'],
  'playlist.create': ['playlist_id'],
};

const referenceSlots = {
  'player.play': { track: ['track_at'] },
  'queue.add': { tracks: ['tracks'] },
  'playlist.add': { playlist: ['playlist_id'], tracks: ['tracks'] },
};

export function hasOrderedDependencies(plan, local = false) {
  const earlier = new Map();
  for (const step of plan.steps) {
    if (earlier.has(step.stepId) || step.dependsOn.some(id => !earlier.has(id))) return false;
    if (step.condition && !local) return false;
    for (const [slot, value] of Object.entries(step.args)) {
      if (!value || typeof value !== 'object' || !Object.hasOwn(value, 'stepId')) continue;
      const previous = earlier.get(value.stepId);
      if (!step.dependsOn.includes(value.stepId) || !Object.hasOwn(outputs, previous?.op) ||
          !outputs[previous.op].includes(value.output) ||
          !referenceSlots[step.op]?.[slot]?.includes(value.output)) return false;
      if (previous.op === 'playlist.get' && !previous.args.selection) return false;
      if (previous.op === 'catalog.search' && !['tracks', 'all'].includes(previous.args.entityType ?? 'tracks')) return false;
    }
    earlier.set(step.stepId, step);
  }
  return true;
}

function comparablePlan(plan) {
  const ids = new Map(plan.steps.map((step, index) => [step.stepId, index]));
  return canonical({
    constraints: plan.constraints,
    steps: plan.steps.map(step => ({
      op: step.op,
      condition: step.condition ?? null,
      dependsOn: step.dependsOn.map(id => ids.get(id)).sort((a, b) => a - b),
      args: Object.fromEntries(Object.entries(step.args).map(([key, value]) => [
        key, value && typeof value === 'object' && Object.hasOwn(value, 'stepId')
          ? { ...value, stepId: ids.get(value.stepId) } : value,
      ])),
    })),
  });
}

// Feature 122 resolves the allowed target, filters and effects separately
// from the model. Step and plan identifiers are transport details.
export function matchesResolvedIntent(plan, intent) {
  return Boolean(intent && comparablePlan(plan) === comparablePlan(intent));
}

export function workflowPlan(workflowId, intent) {
  return { workflowId, planId: workflowId, constraints: intent.constraints, steps: intent.steps };
}

export const resultRef = (stepId, output, index) => ({ stepId, output, ...(index ? { index } : {}) });
