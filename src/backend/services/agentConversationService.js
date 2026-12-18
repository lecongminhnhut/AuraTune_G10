import agentConfig from '../config/agentConfig.js';
import { sanitizePrompt, sanitizeWorkflowProviderRequest } from './piiSanitizerService.js';
import { admitWorkflowPlan, validateWorkflow } from './agentWorkflowPlan.js';
import { readWorkflowStream } from '../../shared/agentWorkflowSSE.js';
import { foldMusicText, resolveMusicIntent } from '../../shared/agentMusicIntent.js';
import { workflowPlan } from '../../shared/agentWorkflowContract.js';

/**
 * Validates prompt text.
 * Throws an Error with code 'VALIDATION_ERROR' and details if invalid.
 */
export function validatePrompt(prompt) {
  if (typeof prompt !== 'string' || !prompt.trim()) {
    const error = new Error('Nội dung tin nhắn không được để trống');
    error.code = 'VALIDATION_ERROR';
    error.details = [
      {
        field: 'prompt',
        issue: 'Nội dung tin nhắn không được để trống'
      }
    ];
    throw error;
  }

  const trimmed = prompt.trim();
  if (trimmed.length > agentConfig.maxPromptLength) {
    const error = new Error('Nội dung tin nhắn phải từ 1 đến 500 ký tự');
    error.code = 'VALIDATION_ERROR';
    error.details = [
      {
        field: 'prompt',
        issue: `Nội dung tin nhắn phải từ 1 đến ${agentConfig.maxPromptLength} ký tự`
      }
    ];
    throw error;
  }

  return trimmed;
}

/**
 * Fallback generator for AI responses when external AI service is not configured or in dev/test mode.
 */
function generateLocalResponse(prompt, context = {}) {
  const p = prompt.toLowerCase();
  const track = context.currentTrack;

  if (p.includes('bài đang phát') || p.includes('đang nghe gì')) {
    if (track && track.title) {
      return (
        `Bài hát đang phát là **${track.title}** của nghệ sĩ *${track.artist || 'Nghệ sĩ AuraTune'}*.\n\n` +
        `- Trạng thái: ${context.isPlaying ? 'Đang phát' : 'Đang tạm dừng'}\n` +
        `- Âm lượng hiện tại: \`${context.volume ?? 80}%\`\n\n` +
        `Bạn có muốn tìm hiểu thêm về bài hát này không?`
      );
    }
    return (
      `Hiện tại **chưa có bài hát nào** đang được phát.\n\n` +
      `Bạn có thể chọn một bài hát từ danh sách đề xuất hoặc tìm kiếm bài hát yêu thích.`
    );
  }

  if (p.includes('chào') || p.includes('hello') || p.includes('hi')) {
    return (
      `Xin chào! Mình là **AuraTune Agent** - trợ lý âm nhạc thông minh của bạn.\n\n` +
      `Mình có thể hỗ trợ bạn:\n` +
      `- Khám phá thông tin bài hát và nghệ sĩ\n` +
      `- Gợi ý âm nhạc theo sở thích\n` +
      `- Cung cấp thông tin về danh sách phát\n\n` +
      `*Bạn đang muốn nghe giai điệu như thế nào?*`
    );
  }

  return (
    `Cảm ơn bạn đã trò chuyện cùng **AuraTune Agent** với yêu cầu: *"${prompt}"*.\n\n` +
    `AuraTune luôn sẵn sàng mang đến cho bạn trải nghiệm nghe nhạc tuyệt vời nhất.\n` +
    `Gõ \`/help\` nếu bạn muốn xem danh sách các phím tắt tiện ích!`
  );
}

/**
 * Streams conversation from Python AI Brain Service (FastAPI + Gemini)
 * Returns true if completed successfully, false/throws if unavailable.
 */
async function streamFromAIService(url, payload, sseEmitter, signal) {
  const streamEndpoint = `${url.replace(/\/+$/, '')}/ai/agent/stream`;
  const response = await fetch(streamEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream'
    },
    body: JSON.stringify(payload),
    signal
  });

  if (!response.ok) {
    throw new Error(`AI service responded with HTTP ${response.status}`);
  }

  if (!response.body) {
    throw new Error('AI service returned an empty response body');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let forwardedOutput = false;

  try {
    while (true) {
      if (signal?.aborted || sseEmitter.isClosed()) {
        await reader.cancel();
        break;
      }

      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const parts = buffer.split('\n\n');
      buffer = parts.pop() || '';

      for (const part of parts) {
        if (!part.trim()) continue;
        const lines = part.split('\n');
        let eventType = 'message';
        let dataStr = '';

        for (const line of lines) {
          if (line.startsWith('event:')) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataStr = line.slice(5).trim();
          }
        }

        if (dataStr) {
          let parsed = null;
          try {
            parsed = JSON.parse(dataStr);
          } catch {
            parsed = dataStr;
          }

          if (eventType === 'thinking') {
            sseEmitter.sendThinking(parsed?.text || dataStr);
          } else if (eventType === 'tool_call') {
            forwardedOutput = true;
            if (typeof sseEmitter.sendToolCall === 'function') {
              sseEmitter.sendToolCall(parsed);
            } else if (typeof sseEmitter.sendRaw === 'function') {
              sseEmitter.sendRaw('tool_call', parsed);
            }
          } else if (eventType === 'text') {
            forwardedOutput = true;
            sseEmitter.sendText(parsed?.delta || dataStr);
          } else if (eventType === 'done') {
            sseEmitter.sendDone(parsed?.totalDurationMs || 0, parsed);
            return true;
          } else if (eventType === 'error') {
            sseEmitter.sendError(parsed?.message || 'Lỗi từ AI Host', parsed?.code);
            sseEmitter.end?.();
            return true;
          }
        }
      }
    }

    if (signal?.aborted || sseEmitter.isClosed()) return true;
    throw new Error('AI service stream ended before done');
  } catch (error) {
    if (!forwardedOutput || signal?.aborted) throw error;
    sseEmitter.sendError('Kết nối AI Host bị gián đoạn', 'AI_SERVICE_ERROR');
    sseEmitter.end?.();
    return true;
  } finally {
    await reader.cancel().catch(() => {});
  }
}

/**
 * Streams conversation events to the sseEmitter.
 * Prioritizes the external AI Service (FastAPI + Gemini) and falls back seamlessly to local engine.
 */
export async function streamConversation({ prompt, context = {}, user = null, sseEmitter, signal }) {
  const startedAt = Date.now();
  const validatedPrompt = sanitizePrompt(validatePrompt(prompt));

  // Attempt external AI Brain Service first
  if (agentConfig.aiAgentServiceUrl) {
    try {
      const forwarded = await streamFromAIService(
        agentConfig.aiAgentServiceUrl,
        { prompt: validatedPrompt, context },
        sseEmitter,
        signal
      );
      if (forwarded) return;
    } catch (err) {
      if (signal?.aborted) return;
      console.warn(`External AI Service at ${agentConfig.aiAgentServiceUrl} unavailable (${err.message}). Using local simulator fallback.`);
    }
  }

  // Fallback simulator for local tests / offline dev
  const thinkingSteps = [
    'Đang kết nối đến AI Host...',
    'Đang phân tích ngữ cảnh yêu cầu...',
    'Đang tạo câu trả lời...'
  ];

  for (const step of thinkingSteps) {
    if (sseEmitter.isClosed() || signal?.aborted) return;
    sseEmitter.sendThinking(step);
    await new Promise((r) => setTimeout(r, 60));
  }

  const fullText = generateLocalResponse(validatedPrompt, context);
  const chunks = fullText.match(/.{1,10}/g) || [fullText];

  for (const chunk of chunks) {
    if (sseEmitter.isClosed() || signal?.aborted) return;
    sseEmitter.sendText(chunk);
    await new Promise((r) => setTimeout(r, 25));
  }

  const totalDurationMs = Date.now() - startedAt;
  if (!sseEmitter.isClosed() && !signal?.aborted) {
    sseEmitter.sendDone(totalDurationMs, { provider: 'backend_fallback' });
  }
}

export default {
  validatePrompt,
  streamConversation,
};

export async function streamWorkflowConversation(request, emitter, signal) {
  const startedAt = Date.now();
  const finish = (outcome, source, planId) =>
    emitter.sendDone({ outcome, source, totalDurationMs: Date.now() - startedAt, ...(planId ? { planId } : {}) });
  const clarify = 'Mình cần bạn nói rõ thao tác và mục muốn áp dụng trước khi thực hiện.';
  const intent = resolveMusicIntent(request.prompt);
  const directNavigation = intent?.steps.length === 1 && intent.steps[0].op === 'navigation.open' && !intent.steps[0].args.entityId;
  const navigationFallback = () => {
    if (!directNavigation || signal?.aborted || emitter.isClosed()) return false;
    const plan = workflowPlan(request.workflowId, intent);
    emitter.sendPlan(plan);
    finish('ready', { provider: 'backend_fallback', reason: 'upstream_unavailable' }, plan.planId);
    return true;
  };
  const information = /^(?:(?:xin )?chao|hello|hi|ai la|ke ve|thong tin ve|giai thich|what is|who is)(?:\b|$)/u.test(foldMusicText(request.prompt));
  let substantive = false;
  if (agentConfig.aiAgentServiceUrl) {
    try {
      const url = agentConfig.aiAgentServiceUrl.replace(/\/+$/, '') + '/ai/agent/stream';
      const plannerSignal = directNavigation ? AbortSignal.any([AbortSignal.timeout(1500), ...(signal ? [signal] : [])]) : signal;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify(sanitizeWorkflowProviderRequest(request)),
        signal: plannerSignal,
      });
      if (!response.ok) throw new Error('AI service unavailable');
      const { plan, terminal } = await readWorkflowStream(response.body, {
        workflowId: request.workflowId, validate: validateWorkflow, signal: plannerSignal,
        onFrame(frame) {
          if (!/^\s*(?:event: thinking|:)/u.test(frame)) substantive = true;
        },
        onEvent(event) {
          if (event.type === 'thinking') emitter.sendThinking('Đang lập kế hoạch...');
          if (event.type === 'plan' || event.type === 'text' || event.type === 'error' || event.type === 'done') substantive = true;
          if (event.type === 'text' && information && !intent) emitter.sendText(event.delta);
        },
      });
      const admitted = plan && admitWorkflowPlan(plan, request);
      if (!admitted && navigationFallback()) return;
      if (plan && !admitted) {
        emitter.sendText(clarify);
        finish('needs_clarification', terminal.source);
        return;
      }
      if (admitted) emitter.sendPlan(admitted);
      else if (intent || !information) emitter.sendText(terminal.outcome === 'unavailable'
        ? 'AI Host chưa thể lập kế hoạch cho yêu cầu này.' : clarify);
      const outcome = !plan && !information && terminal.outcome === 'reply' ? 'needs_clarification' : terminal.outcome;
      finish(outcome, terminal.source, terminal.planId);
      return;
    } catch {
      if (signal?.aborted || emitter.isClosed()) return;
      if (navigationFallback()) return;
      if (substantive) {
        emitter.sendError('Kết nối AI Host bị gián đoạn. Chưa có thao tác nào được chạy.', 'AI_SERVICE_ERROR');
        emitter.end();
        return;
      }
    }
  }
  if (navigationFallback()) return;
  emitter.sendText('AI Host chưa kết nối được dịch vụ lập kế hoạch.');
  finish('unavailable', { provider: 'backend_fallback', reason: 'upstream_unavailable' });
}
