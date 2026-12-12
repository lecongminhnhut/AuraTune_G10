import { canonical, hasOrderedDependencies, matchesResolvedIntent } from '../../../../shared/agentWorkflowContract.js';
import { resolveMusicIntent } from '../../../../shared/agentMusicIntent.js';
import { freeze, isCompletedPlannerTurn, validateWorkflow } from '../../utils/agentWorkflowProtocol.js';

const terminalStatuses = new Set(['failed', 'unverified', 'stopped']);
const stepResult = (status, summary, fields = {}) => ({ status, summary, retryable: false, ...fields });
export const verified = (summary, evidence) => stepResult('completed', summary, { verified: evidence });
export const workflowProblem = (summary, code, { retryable = false, unverified = false } = {}) =>
  Object.assign(new Error(summary), { workflowResult: stepResult(unverified ? 'unverified' : 'failed', summary, { code, retryable }) });
export const workflowClarification = (summary, choices) =>
  Object.assign(new Error(summary), { workflowChoices: choices });

function resolveArguments(step, journal) {
  return Object.fromEntries(Object.entries(step.args).map(([name, arg]) => {
    if (!arg?.stepId) return [name, arg];
    const evidence = journal.get(arg.stepId)?.result?.verified;
    const ids = evidence?.trackIds ?? evidence?.items?.filter(item => item.entityType === 'track').map(item => item.id);
    const result = arg.output === 'playlist_id' ? evidence?.playlistId : arg.output === 'tracks' ? ids : ids?.[arg.index - 1];
    if (!result || Array.isArray(result) && !result.length) {
      throw workflowProblem('Kết quả đã xác minh không có mục được yêu cầu.', 'MISSING_RESULT');
    }
    return [name, result];
  }));
}

const fallbackFailure = () => stepResult('unverified', 'Chưa xác minh được kết quả của bước này.', { code: 'UNVERIFIED' });

export function createWorkflowRunner({ sessionIdentity, authorize, getAdapters, resolveLocal, onEvent = () => {} }) {
  const workflows = new Map();
  let active = null;

  const current = run => workflows.get(run.plan.workflowId) === run && sessionIdentity() === run.session;
  const requireSession = run => {
    if (!current(run)) throw new DOMException('Session changed', 'AbortError');
  };

  function publish(run, type, fields) {
    if (!current(run)) return;
    onEvent({
      protocolVersion: 2, workflowId: run.plan.workflowId, sequence: ++run.sequence, type, ...fields,
    }, run.source, run.journal.get(fields.stepId)?.definition);
  }

  function report(run, step, status) {
    step.result = freeze(structuredClone(status));
    publish(run, 'step', { stepId: step.definition.stepId, attempt: step.attempt, result: step.result });
  }

  function finish(run) {
    if (!current(run) || run.closed) return;
    run.closed = true;
    if (active === run) active = null;
    const remaining = [...run.journal].filter(([, step]) => step.result.status !== 'completed').map(([id]) => id);
    const states = [...run.journal.values()].map(step => step.result.status);
    const outcome = run.stopped ? 'stopped' : !remaining.length ? 'completed' : states.includes('unverified') ? 'unverified'
      : states.includes('completed') ? 'partial' : 'failed';
    const summaries = {
      completed: 'Đã kiểm tra kết quả của tất cả các bước.',
      partial: 'Một phần yêu cầu đã hoàn tất. Các bước còn lại đang chờ.',
      failed: 'Yêu cầu chưa hoàn tất.',
      stopped: 'Đã dừng các bước chưa chạy.',
      unverified: 'Còn thao tác chưa xác minh được.',
    };
    publish(run, 'workflow_end', { outcome, remaining, summary: summaries[outcome] });
  }

  const markStopped = (run, step) => report(run, step, stepResult('stopped', 'Đã dừng.'));
  function stop(run) {
    run.stopped = true;
    run.pending = null;
    for (const step of run.journal.values()) {
      if (step.result.status === 'pending' || step.result.status.startsWith('waiting_')) markStopped(run, step);
    }
    if (!run.busy) finish(run);
  }

  async function advance(run, control) {
    run.busy = true;
    try {
      for (const step of run.journal.values()) {
        if (!current(run) || run.stopped) return;
        if (step.result.status === 'completed') continue;
        const { definition } = step;
        if (definition.dependsOn.some(id => run.journal.get(id)?.result.status !== 'completed')) return;
        if (terminalStatuses.has(step.result.status)) return;
        try {
          requireSession(run);
          await authorize(run.abort.signal);
          requireSession(run);
          if (run.stopped) return;
          report(run, step, stepResult('running', 'Đang kiểm tra và thực hiện.'));
          const prepare = getAdapters()[definition.op];
          const input = {
            args: resolveArguments(definition, run.journal),
            step: definition,
            plan: run.plan,
            startContext: run.startContext,
            journal: step.data,
            attempt: step.attempt,
            signal: run.abort.signal,
            choiceId: control?.decision === 'resolve' ? control.choiceId : null,
            assertSession: () => requireSession(run),
          };
          const prepared = await prepare(input);
          requireSession(run);
          if (run.stopped) {
            markStopped(run, step);
            return;
          }
          if (prepared.choices) {
            run.pending = { step, choices: prepared.choices };
            report(run, step, stepResult('waiting_for_clarification', prepared.summary, { choices: prepared.choices }));
            return;
          }
          if (prepared.preview) {
            const fingerprint = canonical(prepared.preview);
            if (control?.decision !== 'confirm' || control.fingerprint !== fingerprint) {
              const { targetRevision, before, after, summary } = prepared.preview;
              const preview = { previewId: 'approval-' + (run.sequence + 1), targetRevision, before, after, summary };
              run.pending = { step, preview, fingerprint };
              report(run, step, stepResult('waiting_for_confirmation', summary));
              publish(run, 'preview', { stepId: definition.stepId, preview });
              return;
            }
          }
          run.pending = null;
          requireSession(run);
          let result = prepared.result;
          if (prepared.apply) result = await prepared.apply();
          requireSession(run);
          if (!validateWorkflow('StepResult', result) ||
              !['completed', 'failed', 'unverified'].includes(result.status)) result = fallbackFailure();
          report(run, step, result);
          control = null;
          if (result.status !== 'completed') return;
        } catch (error) {
          if (!current(run)) return;
          if (error.workflowChoices && !run.stopped) {
            run.pending = { step, choices: error.workflowChoices };
            report(run, step, stepResult('waiting_for_clarification', error.message, { choices: error.workflowChoices }));
            return;
          }
          if (error.workflowResult?.code === 'STALE_PREVIEW' && control?.decision === 'confirm' && !run.stopped) {
            return await advance(run, null);
          }
          report(run, step, error.workflowResult || fallbackFailure());
          return;
        }
      }
    } finally {
      run.busy = false;
      if (!run.pending) finish(run);
    }
  }

  function start({ prompt, turn, localPlan, startContext = {}, expectedSession = sessionIdentity() }) {
    if (active) throw workflowProblem('Một yêu cầu khác đang chạy.', 'WORKFLOW_ACTIVE');
    if (!expectedSession || sessionIdentity() !== expectedSession) {
      throw workflowProblem('Bạn cần đăng nhập để thực hiện yêu cầu.', 'UNAUTHORIZED');
    }
    const local = Boolean(localPlan);
    const plan = local ? localPlan : turn?.plan;
    const intent = local ? resolveLocal?.(prompt) : resolveMusicIntent(prompt);
    if (!plan || !local && !isCompletedPlannerTurn(turn) ||
        !validateWorkflow('WorkflowPlan', plan) || !hasOrderedDependencies(plan, local) ||
        !matchesResolvedIntent(plan, intent)) {
      throw workflowProblem('Yêu cầu chưa rõ. Hãy xác định thao tác và mục cần dùng.', 'INVALID_INTENT');
    }
    if (workflows.has(plan.workflowId)) throw workflowProblem('Yêu cầu này đã được tiếp nhận.', 'DUPLICATE_WORKFLOW');
    const adapters = getAdapters();
    if (plan.steps.some(step => !Object.hasOwn(adapters, step.op))) {
      throw workflowProblem('Có thao tác chưa khả dụng trong yêu cầu này.', 'UNAVAILABLE_OPERATION');
    }
    const immutable = freeze(structuredClone(plan));
    const journal = new Map(immutable.steps.map(definition => [definition.stepId, {
      definition, attempt: 1, data: {}, result: stepResult('pending', 'Chưa chạy.'),
    }]));
    const run = {
      plan: immutable, journal, startContext, session: expectedSession, source: local ? intent.source : turn.terminal.source,
      abort: new AbortController(), sequence: 0, stopped: false, busy: false, closed: false, pending: null,
    };
    workflows.set(plan.workflowId, run);
    active = run;
    for (const step of journal.values()) report(run, step, step.result);
    return advance(run);
  }

  function control(command) {
    if (!validateWorkflow('WorkflowControl', command)) return;
    const run = workflows.get(command.workflowId);
    if (!run || !current(run) || run.stopped) return;
    if (command.decision === 'stop') {
      if (active === run) stop(run);
      return;
    }
    if (active && active !== run || run.busy) return;
    const step = run.journal.get(command.stepId);
    if (!step) return;
    if (command.decision === 'retry') {
      if (!run.closed || !step.result.retryable || !terminalStatuses.has(step.result.status)) return;
      step.attempt++;
      report(run, step, stepResult('pending', 'Đang chuẩn bị thử lại.'));
      run.closed = false;
    } else {
      const pending = run.pending;
      if (pending?.step !== step) return;
      if (command.decision === 'resolve') {
        if (!pending.choices?.some(choice => choice.choiceId === command.choiceId)) return;
      } else if (!pending.preview || pending.preview.previewId !== command.previewId) {
        return;
      }
      if (command.decision === 'cancel') {
        stop(run);
        return;
      }
      command = { ...command, fingerprint: pending.fingerprint };
      run.pending = null;
    }
    active = run;
    return advance(run, command);
  }

  function clear() {
    for (const run of workflows.values()) run.abort.abort();
    workflows.clear();
    active = null;
  }

  return { start, control, clear };
}
