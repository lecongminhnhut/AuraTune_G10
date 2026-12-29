import { verified, workflowClarification, workflowProblem } from './agentWorkflowRunner.js';
import { MAX_QUEUE_ITEMS } from '../../utils/queue.js';

export function playbackEvidence(state) {
  if (!state || !['playing', 'paused', 'idle', 'error'].includes(state.status)) {
    throw workflowProblem('Chưa xác minh được trạng thái trình phát.', 'MEDIA_UNVERIFIED', { unverified: true });
  }
  return { kind: 'playback', state: state.status, ...(state.track?.id ? { trackId: String(state.track.id) } : {}) };
}

export function describePlayback(state) {
  const title = state.track?.title || 'bài hiện tại';
  switch (state.status) {
    case 'playing': return 'Đang phát ' + title + '.';
    case 'paused': return 'Đang tạm dừng ' + title + '.';
    case 'error': return 'Không phát được ' + title + '.';
    case 'idle': return 'Chưa có bài nào trên trình phát.';
    default: return 'Chưa xác minh được bài đang phát.';
  }
}

export function createAgentPlayerAdapter({ getPlayer, resolveTrack }) {
  const read = () => getPlayer().readAgentPlayer();
  function guard({ before, input, target }) {
    const intended = input.journal.playerGeneration ?? input.startContext.player?.generation;
    if (intended === undefined || input.choiceId === 'continue:' + before.generation + ':' + target || intended === before.generation) return null;
    return {
      summary: 'Trình phát đã đổi trong lúc chạy. Bạn có muốn tiếp tục với bài đã chọn không?',
      choices: [{ choiceId: 'continue:' + before.generation + ':' + target, label: 'Tiếp tục với bài đã chọn' }],
    };
  }

  async function prepare(input, action) {
    const before = read();
    const { args, step, journal } = input;
    if (step.condition === 'no_loaded_track' && before.track) {
      return { result: verified('Giữ bài hiện tại. ' + describePlayback(before), playbackEvidence(before)) };
    }
    const target = args.track ?? args.queueOccurrenceId ?? before.track?.id ?? 'idle';
    const clarification = guard({ before, input, target });
    if (clarification) return clarification;
    const track = action === 'play' && args.track ? await resolveTrack(args.track, input) : null;
    const collection = input.collection?.slice(0, MAX_QUEUE_ITEMS);
    return {
      apply: async () => {
        input.assertSession();
        const latest = read();
        if (latest.generation !== before.generation) {
          const stale = guard({ before: latest, input, target });
          if (stale) throw workflowClarification(stale.summary, stale.choices);
          throw workflowProblem('Trình phát vừa đổi. Hãy kiểm tra lại bài cần phát.', 'STALE_PLAYER', { retryable: true });
        }
        const outcome = await getPlayer().controlAgentPlayback({
          expectedGeneration: before.generation, expectedChoice: input.startContext.player?.choice, action, track,
          occurrenceId: args.queueOccurrenceId, preserve: args.queuePolicy !== 'owner_default',
          collection, playlistId: input.playlistId,
          assertSession: input.assertSession,
        });
        if (outcome.stale) throw workflowProblem('Trình phát đã thay đổi khi chờ kết quả.', 'STALE_PLAYER');
        if (outcome.empty) throw workflowProblem('Trình phát không có bài phù hợp cho thao tác này.', 'EMPTY_PLAYER');
        const after = outcome.after;
        journal.playerGeneration = after.generation;
        if (outcome.failed) {
          return {
            status: 'failed', retryable: true, code: 'MEDIA_START_FAILED',
            summary: 'Không phát được ' + (track?.title || outcome.targetId) + '. ' + describePlayback(after),
            ...(['playing', 'paused', 'idle', 'error'].includes(after.status) ? { verified: playbackEvidence(after) } : {}),
          };
        }
        const desired = action === 'resume' || action === 'play' ? 'playing' : 'paused';
        const matches = action === 'pause' || action === 'resume'
          ? after.track?.id === before.track?.id && after.status === desired &&
            (action !== 'pause' || Math.abs(after.elapsed - before.elapsed) < 1)
          : after.track?.id === outcome.targetId && (action !== 'play' || after.status === 'playing');
        if (collection && !collection.slice(1).every((item, index) => item.id === after.upcoming[index]?.id)) {
          throw workflowProblem('Chưa xác minh được thứ tự phát của danh sách.', 'COLLECTION_UNVERIFIED', { unverified: true });
        }
        if (!matches) throw workflowProblem('Chưa xác minh được thao tác phát nhạc.', 'MEDIA_UNVERIFIED', { unverified: true, retryable: true });
        const summary = describePlayback(after);
        return verified(input.collection?.length > MAX_QUEUE_ITEMS
          ? summary + ' Hàng chờ nhận ' + MAX_QUEUE_ITEMS + ' bài đầu.' : summary, playbackEvidence(after));
      },
    };
  }

  return {
    'player.read': () => {
      const state = read();
      return { result: verified(describePlayback(state), playbackEvidence(state)) };
    },
    'player.setPlayback': input => prepare(input, input.args.state === 'paused' ? 'pause' : 'resume'),
    'player.skip': input => prepare(input, input.args.direction),
    'player.play': input => prepare(input, 'play'),
    'player.volume': input => ({
      apply() {
        input.assertSession();
        getPlayer().setVolume(input.args.percent);
        const after = read();
        if (after.volume !== input.args.percent || after.muted) {
          throw workflowProblem('Chưa xác minh được âm lượng.', 'VOLUME_UNVERIFIED', { unverified: true });
        }
        return verified('Âm lượng đã đặt ở ' + after.volume + '%.', { kind: 'feature', effect: 'volume:' + after.volume });
      },
    }),
  };
}
