import { playlistApi } from '../../services/playlistApi.js';
import { searchMetadata } from '../../services/searchApi.js';
import { eligibleTracks, trackResult, workflowTrack } from './agentCatalogAdapter.js';
import { resolvePlaylistRead, playlistUnavailable } from './agentPlaylistRead.js';
import { verified, workflowClarification, workflowProblem } from './agentWorkflowRunner.js';

const playlistEvidence = (id, ids, title) => ({
  kind: 'playlist', playlistId: id, ...(ids ? { trackIds: ids } : {}), ...(title ? { title } : {}),
});
const sameOrder = (a, b) => a.length === b.length && a.every((id, index) => id === b[index]);
const showMembers = detail => (detail.songs || []).map(song => song.title || String(song.song_id ?? song.id)).join(', ') || 'Không có bài';
const permissionError = error => [401, 403, 404, 410].includes(error?.status);

export function reconcilePlaylistAdditions(current, requested, earlierVerified = [], choice = null) {
  const dropped = earlierVerified.filter(id => !current.includes(id));
  const found = current.filter(id => requested.includes(id));
  const expected = requested.filter(id => current.includes(id));
  const reordered = !sameOrder(found, expected);
  if (!choice && (dropped.length || reordered)) return { conflict: true, reordered, dropped };
  const target = choice === 'keep' ? requested.filter(id => !dropped.includes(id)) : requested;
  const songIds = target.filter(id => !current.includes(id));
  const placements = songIds.map(songId => ({
    songId, beforeSongId: choice === 'keep' && reordered ? null :
      target.slice(target.indexOf(songId) + 1).find(id => current.includes(id)) ?? null,
  }));
  const order = current.slice();
  for (const { songId, beforeSongId } of placements) {
    if (beforeSongId === null) order.push(songId);
    else order.splice(order.indexOf(beforeSongId), 0, songId);
  }
  return { songIds, order, target, ...(placements.some(item => item.beforeSongId !== null) ? { placements } : {}) };
}

export function createAgentPlaylistAdapter({ getStore, api = playlistApi, getTrack = workflowTrack, resolveTrack = getTrack, lookup = searchMetadata, player, queue } = {}) {
  const refresh = () => { void getStore?.().refreshRemoteLibrary?.(); };

  async function detail(id, input, { writable = false, owner = false, complete = false } = {}) {
    input.assertSession();
    let read;
    try {
      read = await api.workflowGet(id, input.signal);
    } catch (error) {
      if (permissionError(error)) throw playlistUnavailable();
      throw workflowProblem('Chưa đọc được trạng thái mới nhất của playlist.', 'PLAYLIST_READ_FAILED', { retryable: true });
    }
    if (read.data.id !== id || !read.etag || writable && !read.data.canEdit || owner && !read.data.isOwner) throw playlistUnavailable();
    if (complete && !read.data.membershipComplete) {
      throw workflowProblem('Danh sách hiển thị chưa đủ để xác minh thành viên hoặc thứ tự.', 'PLAYLIST_MEMBERSHIP_UNVERIFIED', { unverified: true });
    }
    return read;
  }

  async function locate(reference, input, require) {
    const id = input.journal.targetId ?? (await resolvePlaylistRead(reference, input, api, lookup)).id;
    const read = await detail(id, input, require);
    input.journal.targetId = id;
    return { id, ...read };
  }

  function preview(read, summary, before, after, args) {
    return { targetRevision: read.etag, target: read.id, summary, before, after, args };
  }

  async function create(input) {
    const { args, journal, plan, step } = input;
    journal.key ??= plan.workflowId + ':' + step.stepId;
    let id = journal.targetId;
    if (!id && journal.sent) {
      try {
        const receipt = await api.workflowReceipt(journal.key, input.signal);
        if (receipt.status === 'created') id = receipt.id;
        else if (receipt.status !== 'unrecorded') throw playlistUnavailable();
      } catch (error) {
        if (error.workflowResult || permissionError(error)) throw playlistUnavailable();
        throw workflowProblem('Chưa xác định được playlist đã tạo. Có thể kiểm tra lại biên nhận.', 'CREATE_UNVERIFIED', { retryable: true, unverified: true });
      }
    }
    return {
      apply: async () => {
        input.assertSession();
        if (!id) {
          journal.sent = true;
          try {
            id = (await api.workflowCreate(journal.key, { title: args.title, description: args.description || '' }, input.signal)).id;
          } catch (error) {
            input.assertSession();
            if (permissionError(error) || error.status === 409 || error.status === 422) throw playlistUnavailable();
            try {
              const receipt = await api.workflowReceipt(journal.key, input.signal);
              if (receipt.status === 'created') id = receipt.id;
            } catch { /* Preserve the unresolved receipt and key. */ }
            if (!id) throw workflowProblem('Chưa xác minh playlist đã tạo. Thử lại sẽ kiểm tra biên nhận cũ.', 'CREATE_UNVERIFIED', { retryable: true, unverified: true });
          }
        }
        journal.targetId = id;
        const read = await detail(id, input, { owner: true });
        if (read.data.title !== args.title.trim() || read.data.status !== 'Private' ||
            (read.data.description || '') !== (args.description?.trim() || '')) {
          throw workflowProblem('Playlist đã khác yêu cầu ban đầu. Hãy kiểm tra trước khi thêm bài.', 'PLAYLIST_CHANGED');
        }
        refresh();
        return verified('Đã xác minh playlist riêng tư ' + read.data.title + '.', playlistEvidence(id, null, read.data.title));
      },
    };
  }

  async function add(input) {
    const { args, journal, step } = input;
    const read = await locate(args.playlist, input, { writable: true, complete: true });
    const fromCreation = step.args.playlist?.output === 'playlist_id';
    const tracks = await Promise.all(args.tracks.map(id => resolveTrack(id, input)));
    if (tracks.some(track => !track)) throw workflowProblem('Có bài không còn khả dụng để thêm.', 'TRACK_UNAVAILABLE');
    const requested = [...new Set(tracks.map(track => track.id))];
    const current = read.data.trackIds;
    const choice = input.choiceId === 'keep:' + read.etag ? 'keep' : input.choiceId === 'restore:' + read.etag ? 'restore' : null;
    const result = reconcilePlaylistAdditions(current, requested, journal.verifiedIds, choice);
    if (result.conflict) {
      const choices = [{ choiceId: 'keep:' + read.etag, label: 'Giữ chỉnh sửa của tôi' }];
      if (!result.reordered) choices.push({ choiceId: 'restore:' + read.etag, label: 'Khôi phục bài đã bỏ' });
      throw workflowClarification('Playlist có thay đổi do bạn thực hiện. Bạn muốn giữ thay đổi hay tiếp tục theo yêu cầu ban đầu?', choices);
    }
    const success = () => verified('Đã xác minh ' + result.target.length + ' bài trong ' + read.data.title + '.',
      playlistEvidence(read.id, result.target, read.data.title));
    if (!result.songIds.length) return { result: success() };
    return {
      ...(!fromCreation && result.songIds.length > 1 ? { preview: preview(read, 'Thêm ' + result.songIds.length + ' bài vào ' + read.data.title + '.',
        showMembers(read.data), result.order.map(id =>
          tracks.find(track => track.id === id)?.title || read.data.songs?.find(track => String(track.song_id ?? track.id) === id)?.title || id).join(', '), result.songIds) } : {}),
      apply: async () => {
        input.assertSession();
        let error;
        try {
          await api.workflowAdd(read.id, read.etag, { songIds: result.songIds, ...(result.placements ? { placements: result.placements } : {}) }, input.signal);
        } catch (reason) {
          error = reason;
        }
        let observed;
        try {
          input.assertSession();
          observed = await detail(read.id, input, { writable: true, complete: true });
        } catch (reason) {
          if (reason.workflowResult?.code === 'PLAYLIST_UNAVAILABLE') {
            throw workflowProblem('Chưa xác minh được kết quả. Playlist không còn khả dụng với tài khoản hiện tại.',
              'ADD_UNVERIFIED', { unverified: true });
          }
          throw workflowProblem('Chưa xác minh được các bài đã thêm. Thử lại sẽ đọc đúng playlist này.', 'ADD_UNVERIFIED', { unverified: true, retryable: true });
        }
        journal.verifiedIds = [...new Set([...(journal.verifiedIds || []), ...observed.data.trackIds.filter(id => requested.includes(id))])];
        if (sameOrder(observed.data.trackIds, result.order)) {
          refresh();
          return success();
        }
        if (error?.status === 412) throw workflowProblem('Playlist đã đổi. Hãy kiểm tra bản mới nhất.', 'STALE_PREVIEW', { retryable: true });
        throw workflowProblem('Đã xác minh ' + observed.data.trackIds.filter(id => requested.includes(id)).length + '/' + requested.length +
          ' bài. Thử lại sẽ chỉ thêm những bài còn thiếu.', 'ADD_INCOMPLETE', { retryable: true, unverified: Boolean(error) });
      },
    };
  }

  async function protectedEdit(input, effect) {
    const require = { writable: true, owner: ['delete', 'visibility', 'edit'].includes(effect), complete: ['remove', 'reorder', 'delete'].includes(effect) };
    const read = await locate(input.args.playlistId, input, require);
    const { id, data, etag } = read;
    let change;
    if (effect === 'delete') {
      change = { summary: 'Xóa playlist ' + data.title + ' và ' + data.trackIds.length + ' bài trong playlist.',
        before: showMembers(data), after: 'Playlist bị xóa', args: id,
        write: () => api.workflowDelete(id, etag, input.signal) };
    } else if (effect === 'visibility') {
      const status = input.args.status;
      const access = data.collaborators?.length ? ' · ' + data.collaborators.length + ' thành viên hiện có' : '';
      change = { summary: 'Đổi quyền hiển thị của ' + data.title + '.', before: data.status + access, after: status + access, args: status,
        write: () => api.workflowUpdate(id, etag, { status }, input.signal),
        matches: next => next.status === status };
    } else if (effect === 'edit') {
      const { title, description } = input.args;
      const patch = { ...(title !== undefined ? { title } : {}), ...(description !== undefined ? { description } : {}) };
      change = { write: () => api.workflowUpdate(id, etag, patch, input.signal),
        matches: next => Object.entries(patch).every(([key, value]) => next[key] === value.trim()) };
    } else {
      const resolveMember = ref => {
        if (ref.startsWith('ref:member:ordinal:')) return data.trackIds[Number(ref.split(':').at(-1)) - 1];
        if (ref.startsWith('ref:track:name:')) {
          const name = ref.slice('ref:track:name:'.length);
          const matches = (data.songs || []).filter(song => song.title.toLocaleLowerCase() === name.toLocaleLowerCase());
          if (matches.length === 1) return String(matches[0].song_id ?? matches[0].id);
          if (matches.length > 1) throw workflowProblem('Nhiều bài trong playlist cùng tên. Hãy chỉ rõ vị trí.', 'AMBIGUOUS_MEMBER');
        }
        return ref;
      };
      const ids = input.journal.memberIds ?? input.args.tracks.map(resolveMember);
      input.journal.memberIds = ids;
      const order = effect === 'remove' ? data.trackIds.filter(songId => !ids.includes(songId)) : ids;
      if (effect === 'remove' && (order.length !== data.trackIds.length - ids.length) ||
          effect === 'reorder' && (order.length !== data.trackIds.length || order.some(songId => !data.trackIds.includes(songId)))) {
        throw workflowProblem('Danh sách bài đã thay đổi. Hãy chọn lại.', 'PLAYLIST_CHANGED');
      }
      const trackLabel = songId => data.songs?.find(song => String(song.song_id ?? song.id) === songId)?.title || songId;
      change = { summary: 'Thay đổi các bài trong ' + data.title + '.', before: showMembers(data), after: order.map(trackLabel).join(', ') || 'Không có bài', args: order,
        write: () => effect === 'remove' ? api.workflowRemove(id, etag, ids, input.signal) : api.workflowReorder(id, etag, order, input.signal),
        matches: next => sameOrder(next.trackIds, order) };
    }
    return {
      ...(effect === 'edit' ? {} : { preview: preview(read, change.summary, change.before, change.after, change.args) }),
      apply: async () => {
        input.assertSession();
        let ack;
        let error;
        try { ack = await change.write(); } catch (reason) { error = reason; }
        if (error?.status === 412) {
          await detail(id, input, require);
          throw workflowProblem('Playlist đã đổi. Hãy xem trước thay đổi mới.', 'STALE_PREVIEW', { retryable: true });
        }
        if (permissionError(error)) throw playlistUnavailable();
        if (effect === 'delete') {
          input.assertSession();
          let readback;
          try { readback = await api.workflowGet(id, input.signal); } catch (reason) {
            if (reason.status === 404 && ack?.deleted === true && ack.id === id) {
              const ownedNow = await api.list({ signal: input.signal, cache: 'no-store' });
              if (!ownedNow.some(item => item.id === id)) {
                refresh();
                return verified('Đã xác minh playlist bị xóa.', { kind: 'feature', effect: 'playlist_deleted', targetId: id });
              }
            }
          }
          throw workflowProblem(readback ? 'Playlist vẫn tồn tại sau yêu cầu xóa.' : 'Chưa xác minh được playlist đã bị xóa.',
            'DELETE_UNVERIFIED', { unverified: true });
        }
        let observed;
        try {
          observed = await detail(id, input, require);
        } catch {
          throw workflowProblem('Chưa xác minh được thay đổi trên playlist.', 'EDIT_UNVERIFIED', { unverified: true });
        }
        if (!change.matches(observed.data)) throw workflowProblem('Chưa xác minh được thay đổi trên playlist.', 'EDIT_UNVERIFIED', { unverified: true });
        refresh();
        return verified('Đã xác minh thay đổi của ' + observed.data.title + '.', playlistEvidence(id, observed.data.trackIds, observed.data.title));
      },
    };
  }

  return {
    'playlist.create': create,
    'playlist.add': add,
    'playlist.edit': input => protectedEdit(input, 'edit'),
    'playlist.delete': input => protectedEdit(input, 'delete'),
    'playlist.visibility': input => protectedEdit(input, 'visibility'),
    'playlist.remove': input => protectedEdit(input, 'remove'),
    'playlist.reorder': input => protectedEdit(input, 'reorder'),
    'playlist.list': async input => {
      const entries = await api.list({ signal: input.signal, cache: 'no-store' });
      const items = entries.map(item => ({ entityType: 'playlist', id: String(item.id), label: item.title }));
      return { result: verified(items.length ? items.map(item => item.label).join(', ') : 'Thư viện chưa có playlist.', { kind: 'catalog', items }) };
    },
    'catalog.collection': async input => {
      const { args } = input;
      if (args.kind !== 'playlist') throw workflowProblem('Nguồn này chưa khả dụng.', 'UNAVAILABLE_COLLECTION');
      const { id, playlist } = await resolvePlaylistRead(args.id, input, api, lookup);
      const tracks = await eligibleTracks(playlist.songs || [], {}, input, getTrack);
      const ids = tracks.map(track => track.id);
      if (args.action === 'play' || args.action === 'queue') {
        if (!ids.length) throw workflowProblem('Playlist không có bài khả dụng.', 'NO_PLAYLIST_MATCH');
        const owner = args.action === 'play' ? player : queue;
        const operation = args.action === 'play' ? 'player.play' : 'queue.add';
        const delegated = await owner[operation]({ ...input, collection: tracks, playlistId: id, args: args.action === 'play'
          ? { track: ids[0], queuePolicy: 'owner_default' } : { tracks: ids } });
        if (!delegated.apply) return delegated;
        return { apply: async () => {
          const observed = await delegated.apply();
          if (observed.status !== 'completed') return observed;
          return verified(observed.summary + ' Playlist · ' + playlist.title, playlistEvidence(id, ids, playlist.title));
        } };
      }
      return { result: verified(playlist.title + (tracks.length ? ' · ' + trackResult(tracks, 'Các bài').summary : ''),
        playlistEvidence(id, ids, playlist.title)) };
    },
  };
}
