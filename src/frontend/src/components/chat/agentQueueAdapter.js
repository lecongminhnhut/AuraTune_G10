import { makeOccurrence } from '../../hooks/useAudioPlayer.js';
import { MAX_QUEUE_ITEMS } from '../../utils/queue.js';
import { verified, workflowProblem } from './agentWorkflowRunner.js';

export const queueEvidence = snapshot => ({
  kind: 'queue', occurrenceIds: snapshot.upcoming.map(item => item.occurrenceId),
  trackIds: snapshot.upcoming.map(item => String(item.id)),
});

function describe(entries) {
  return entries.length ? entries.map((item, index) => (index + 1) + '. ' + item.title).join(' · ') : 'Hàng chờ trống';
}

const availableSlots = ({ track, upcoming }) => Math.max(0, MAX_QUEUE_ITEMS - upcoming.length - Number(Boolean(track)));
const queueFull = () => workflowProblem('Hàng chờ đã đủ ' + MAX_QUEUE_ITEMS + ' bài.', 'QUEUE_FULL');

export function createAgentQueueAdapter({ getPlayer, resolveTrack }) {
  const read = () => getPlayer().readAgentPlayer();
  const edit = (input, before, after, summary, confirmation = false, { pinId, clear } = {}) => ({
    ...(confirmation ? { preview: {
      targetRevision: String(before.revision), active: before.occurrenceId,
      removalIds: before.upcoming.filter(item => !after.includes(item)).map(item => item.occurrenceId),
      order: after.map(item => item.occurrenceId), summary,
      before: describe(before.upcoming), after: describe(after),
    } } : {}),
    apply() {
      input.assertSession();
      if (!getPlayer().replaceUpcoming(before.revision, after, { pinId, clear })) {
        throw workflowProblem('Hàng chờ đã thay đổi. Hãy kiểm tra lại.', 'STALE_PREVIEW', { retryable: true });
      }
      const observed = read();
      const exact = observed.upcoming.length === after.length &&
        observed.upcoming.every((item, index) => item.occurrenceId === after[index].occurrenceId);
      if (!exact || observed.occurrenceId !== before.occurrenceId || pinId && observed.pinnedNextIds[0] !== pinId) {
        throw workflowProblem('Chưa xác minh được thay đổi hàng chờ.', 'QUEUE_UNVERIFIED', { retryable: true, unverified: true });
      }
      return verified(summary, queueEvidence(observed));
    },
  });

  function findOccurrence(id, snapshot, input) {
    if (!id.startsWith('ref:queue:ordinal:')) return id;
    const index = Number(id.split(':').at(-1)) - 1;
    const original = input.startContext.player?.upcoming?.[index];
    const present = original && snapshot.upcoming.find(item => item.occurrenceId === original.occurrenceId);
    if (!present) throw workflowProblem('Mục trong hàng chờ đã đổi. Hãy chọn lại.', 'STALE_QUEUE_ENTRY');
    return present.occurrenceId;
  }

  return {
    'queue.read': () => {
      const snapshot = read();
      const current = snapshot.track?.title || 'Chưa có bài';
      return { result: verified('Bài hiện tại · ' + current + '. Tiếp theo · ' + describe(snapshot.upcoming), queueEvidence(snapshot)) };
    },
    'queue.add': async input => {
      const resolved = await Promise.all(input.args.tracks.map(id => resolveTrack(id, input)));
      const before = read();
      const seen = new Set([before.track?.id, ...before.upcoming.map(item => item.id)]);
      const fresh = resolved.filter(track => !seen.has(track.id) && seen.add(track.id));
      const accepted = fresh.slice(0, availableSlots(before)).map(makeOccurrence);
      const overflow = fresh.length - accepted.length;
      if (overflow && !accepted.length) throw queueFull();
      const summary = accepted.length ? 'Đã xác minh thêm ' + accepted.length + ' bài vào hàng chờ.'
        : 'Các bài đã có trong trình phát hoặc hàng chờ.';
      return edit(input, before, [...before.upcoming, ...accepted], overflow
        ? summary + ' Hàng chờ đã đầy, còn ' + overflow + ' bài chưa được thêm.' : summary);
    },
    'queue.playNext': async input => {
      const track = await resolveTrack(input.args.track, input);
      const before = read();
      if (before.track?.id === track.id) throw workflowProblem('Bài này đang phát.', 'ALREADY_ACTIVE');
      const existing = before.upcoming.find(item => item.id === track.id);
      if (!existing && !availableSlots(before)) throw queueFull();
      const occurrence = existing ?? makeOccurrence(track);
      return edit(input, before, [occurrence, ...before.upcoming.filter(item => item !== occurrence)], 'Đã xếp ' + track.title + ' phát tiếp theo.', false, { pinId: track.id });
    },
    'queue.clear': input => {
      const before = read();
      return edit(input, before, [], 'Xóa ' + before.upcoming.length + ' mục khỏi hàng chờ.', before.upcoming.length > 0, { clear: true });
    },
    'queue.clean': input => {
      const before = read();
      const seen = new Set();
      const after = before.upcoming.filter(item => !seen.has(item.id) && seen.add(item.id));
      const removed = before.upcoming.flatMap((item, i) => after.includes(item) ? [] : [(i + 1) + '. ' + item.title]);
      return edit(input, before, after, removed.length ? 'Bỏ ' + removed.length + ' mục trùng · ' + removed.join(', ') : 'Hàng chờ không có mục trùng.', removed.length > 0);
    },
    'queue.remove': input => {
      const before = read();
      const ids = new Set(input.args.occurrenceIds.map(id => findOccurrence(id, before, input)));
      const after = before.upcoming.filter(item => !ids.has(item.occurrenceId));
      if (before.upcoming.length - after.length !== ids.size) throw workflowProblem('Không tìm thấy mục đã chọn trong hàng chờ.', 'STALE_QUEUE_ENTRY');
      return edit(input, before, after, 'Bỏ ' + ids.size + ' mục khỏi hàng chờ.', ids.size > 1);
    },
    'queue.move': input => {
      const before = read();
      const id = findOccurrence(input.args.occurrenceId, before, input);
      const from = before.upcoming.findIndex(item => item.occurrenceId === id);
      const to = input.args.to - 1;
      if (from < 0 || to >= before.upcoming.length) throw workflowProblem('Mục hoặc vị trí không còn phù hợp.', 'STALE_QUEUE_ENTRY');
      const after = before.upcoming.slice();
      after.splice(to, 0, ...after.splice(from, 1));
      return edit(input, before, after, 'Đổi vị trí mục trong hàng chờ.');
    },
    'queue.reorder': input => {
      const before = read();
      const after = input.args.occurrenceIds.map(ref => {
        const id = findOccurrence(ref, before, input);
        return before.upcoming.find(item => item.occurrenceId === id);
      });
      if (after.length !== before.upcoming.length || after.some(item => !item) || new Set(after).size !== after.length) {
        throw workflowProblem('Thứ tự được yêu cầu không còn khớp với hàng chờ.', 'STALE_QUEUE_ENTRY');
      }
      return edit(input, before, after, 'Sắp xếp lại hàng chờ.', true);
    },
  };
}
