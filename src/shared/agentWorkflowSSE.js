import { canonical } from './agentWorkflowContract.js';

const streamError = () => new Error('Luồng lập kế hoạch AI Host không đầy đủ hoặc không hợp lệ.');

function parseFrame(raw) {
  let eventType;
  const data = [];
  for (const line of raw.split(/\r?\n/u)) {
    if (line.startsWith('event:')) eventType = line.slice(6).trim();
    if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
  }
  if (!eventType && !data.length) return null;
  const event = JSON.parse(data.join('\n'));
  if (event?.type !== eventType) throw streamError();
  return event;
}

export async function readWorkflowStream(body, { workflowId, validate, signal, onEvent = () => {}, onFrame = () => {} }) {
  if (!body) throw streamError();
  const reader = body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const seen = new Map();
  let buffered = '';
  let plan;
  let terminal;
  let bytes = 0;
  const abort = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener('abort', abort, { once: true });
  try {
    while (true) {
      signal?.throwIfAborted();
      const { value, done } = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 256 * 1024) throw streamError();
      buffered += decoder.decode(value, { stream: true });
      const frames = buffered.split(/\r?\n\r?\n/u);
      buffered = frames.pop();
      for (const frame of frames) {
        if (!frame.trim()) continue;
        onFrame(frame);
        const event = parseFrame(frame);
        if (!event) continue;
        if (event.workflowId !== workflowId || !validate('PlannerEvent', event)) throw streamError();
        const fingerprint = canonical(event);
        if (seen.has(event.sequence)) {
          if (seen.get(event.sequence) !== fingerprint) throw streamError();
          continue;
        }
        if (terminal || event.sequence !== seen.size + 1 || seen.size >= 256) throw streamError();
        seen.set(event.sequence, fingerprint);
        if (event.type === 'plan') {
          if (plan || event.plan.workflowId !== workflowId) throw streamError();
          plan = event.plan;
        }
        if (event.type === 'done' || event.type === 'error') terminal = event;
        onEvent(event);
      }
    }
    if ((buffered + decoder.decode()).trim() || !terminal) throw streamError();
    if (terminal.type === 'error') throw Object.assign(new Error(terminal.message), { code: terminal.code });
    if (terminal.outcome === 'ready' ? terminal.planId !== plan?.planId : Boolean(plan)) throw streamError();
    return { plan, terminal };
  } finally {
    signal?.removeEventListener('abort', abort);
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
