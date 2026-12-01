/**
 * SSE Response Helpers for AuraTune AI Conversational Agent (Feature 121)
 * Enforces W3C Server-Sent Events format and contracts/conversational-interface-api.json schema
 */

export function initSSEResponse(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }
}

export function formatSSEEvent(event, data) {
  const payload = typeof data === 'string' ? data : JSON.stringify(data);
  return `event: ${event}\ndata: ${payload}\n\n`;
}

export function createSSEResponse(res) {
  initSSEResponse(res);

  let closed = false;

  res.on('close', () => {
    closed = true;
  });

  const send = (event, data) => {
    if (closed || res.writableEnded) return false;
    res.write(formatSSEEvent(event, data));
    return true;
  };

  return {
    isClosed: () => closed || res.writableEnded,
    sendThinking: (text) => send('thinking', { type: 'thinking', text }),
    sendText: (delta) => send('text', { type: 'text', delta }),
    sendToolCall: (call) => send('tool_call', call),
    sendRaw: (event, data) => send(event, data),
    sendError: (message, code = 'AI_SERVICE_UNAVAILABLE') => {
      send('error', { type: 'error', message, code });
    },
    sendDone: (totalDurationMs, { provider, model, responseId, reason } = {}) => {
      send('done', { type: 'done', totalDurationMs, provider, model, responseId, reason });
      if (!res.writableEnded) {
        res.end();
      }
    },
    end: () => {
      if (!res.writableEnded) {
        res.end();
      }
    }
  };
}

export function createWorkflowSSEResponse(res, workflowId) {
  const stream = createSSEResponse(res);
  let sequence = 0;
  const send = (type, fields) => stream.sendRaw(type, { protocolVersion: 2, workflowId, sequence: ++sequence, type, ...fields });
  return {
    isClosed: stream.isClosed,
    sendThinking: text => send('thinking', { text }),
    sendText: delta => send('text', { delta }),
    sendPlan: plan => send('plan', { plan }),
    sendError: (message, code = 'AI_SERVICE_UNAVAILABLE') => send('error', { message, code }),
    sendDone: fields => { send('done', fields); stream.end(); },
    end: stream.end,
  };
}

export default {
  initSSEResponse,
  formatSSEEvent,
  createSSEResponse,
};
