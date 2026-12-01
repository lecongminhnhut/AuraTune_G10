import { fromApiHistoryEntry, historyApi } from '../../services/historyApi.js';
import { workflowTrack } from './agentCatalogAdapter.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

export async function readWorkflowHistory(input) {
  const response = await historyApi.listPage({ signal: input.signal, cursor: input.args?.cursor });
  if (!Array.isArray(response.entries)) throw workflowProblem('Lịch sử nghe tạm thời không khả dụng.', 'HISTORY_UNAVAILABLE');
  return response.entries.map(fromApiHistoryEntry);
}

export function createAgentHistoryAdapter({ player }) {
  return {
    'history.list': async input => {
      let entries;
      try { entries = await readWorkflowHistory(input); } catch {
        throw workflowProblem('Lịch sử nghe tạm thời không khả dụng.', 'HISTORY_UNAVAILABLE', { retryable: true });
      }
      const tracks = await Promise.all(entries.map(entry => workflowTrack(entry.trackId, input)));
      const visible = entries.flatMap((entry, index) => tracks[index] ?
        [{ entryId: entry.id, trackId: entry.trackId, label: tracks[index].title }] : []);
      return { result: verified(visible.length ? 'Lịch sử nghe · ' + visible.map(item => item.label).join(', ')
        : 'Chưa có mục lịch sử khả dụng.', { kind: 'history', entries: visible }) };
    },
    'history.replay': async input => {
      const ref = input.args.entryId;
      const entries = await readWorkflowHistory(input);
      const bound = ref.startsWith('ref:history:ordinal:') ? input.startContext.references?.history?.[Number(ref.split(':').at(-1)) - 1] : ref;
      const entry = entries.find(item => item.id === bound);
      if (!entry) throw workflowProblem('Mục lịch sử đã đổi hoặc đã nằm ngoài trang đang xem. Hãy xem lại lịch sử.', 'STALE_HISTORY');
      return player['player.play']({ ...input, args: { track: entry.trackId, queuePolicy: 'preserve_upcoming' } });
    },
  };
}
