import { useCallback, useEffect, useRef, useState } from 'react'
import { commentApi as defaultApi } from '../services/commentApi.js'

// Feature 046: comments of one catalog song, read from and written to the backend.
// `viewerKey` changes when the listener signs in or out, so the list is read again and
// the delete actions match the new viewer (FR-011). Comments are top-level threads with `replies`.
// Top-level comments stay newest first, so a new one goes first; a reply goes at the end of its thread and counts in its
// `replyCount`. A reply whose thread is not loaded is not shown (it will appear on the next read).
// A comment that a read brought in before its own answer arrived is not added twice.
export function addComment(comments, comment) {
  if (comments.some((thread) => thread.id === comment.id || thread.replies?.some((reply) => reply.id === comment.id))) return comments
  if (!comment.parentId) {
    const older = comments.findIndex((thread) => !(Number(thread.id) > Number(comment.id)))
    const at = older < 0 ? comments.length : older
    return [...comments.slice(0, at), { ...comment, replies: comment.replies ?? [], replyCount: comment.replyCount ?? 0 }, ...comments.slice(at)]
  }
  return comments.map((thread) => (thread.id === comment.parentId
    ? { ...thread, replies: [...(thread.replies ?? []), comment], replyCount: (thread.replyCount ?? thread.replies?.length ?? 0) + 1 }
    : thread))
}

// Adds the next page of older threads.
export function appendOlder(comments, page) {
  const known = new Set(comments.map((thread) => thread.id))
  return [...comments, ...page.filter((thread) => !known.has(thread.id))]
}

const idsOf = (comments) => new Set(comments.flatMap((thread) => [thread.id, ...(thread.replies ?? []).map((reply) => reply.id)]))

// Answer to a repeated send when the first one may have been stored.
export const MAYBE_STORED = 'Bình luận này có thể đã được lưu: bạn đã có một bình luận giống hệt ở đây. Nếu vẫn muốn đăng thêm, hãy bấm gửi lần nữa.'
const SESSION_CHANGED = 'Phiên đăng nhập đã thay đổi nên chưa rõ bình luận đã được lưu hay chưa. Hãy kiểm tra rồi gửi lại.'
const DELETE_UNKNOWN = 'Phiên đăng nhập đã thay đổi nên chưa rõ bình luận đã được xóa hay chưa. Hãy mở lại bình luận để kiểm tra.'
// The session changed during a read: the list is read again for the new viewer, so nothing has to be said.
const readFailure = (error) => (error.name === 'AbortError' ? null : error.message)
// Removed by the server before it stores a comment (normalizeCommentContent).
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

const byNumericId = (a, b) => Number(a.id) - Number(b.id)

// Adds a page of replies read from the server after `thread.replyCursor` (replies posted here
// meanwhile are kept once). With the last page, the count is exactly what is loaded.
export function mergeReplies(comments, threadId, page, hasMore) {
  return comments.map((thread) => {
    if (thread.id !== threadId) return thread
    const known = new Set((thread.replies ?? []).map((reply) => reply.id))
    const replies = [...(thread.replies ?? []), ...page.filter((reply) => !known.has(reply.id))].sort(byNumericId)
    return {
      ...thread,
      replies,
      replyCursor: page.at(-1)?.id ?? thread.replyCursor ?? null,
      repliesComplete: !hasMore,
      replyCount: hasMore ? Math.max(thread.replyCount ?? 0, replies.length) : replies.length,
    }
  })
}

// Applies a delete. `softDeleted`: the comment had replies and stays as "deleted" with them.
// Otherwise the comment or reply goes; replies of a removed comment are kept by the backend and
// show up as comments on the next read. `removedParentId`: a deleted comment that went with its
// last reply. A deleted comment without replies is not shown.
export function removeComment(comments, commentId, { softDeleted = false, removedParentId = null } = {}) {
  if (softDeleted) {
    return comments.map((thread) => (thread.id === commentId
      ? { ...thread, deleted: true, text: '', author: '', userId: '', avatarUrl: null, canDelete: false }
      : thread))
  }
  return comments
    .filter((thread) => thread.id !== commentId && thread.id !== removedParentId)
    .map((thread) => (thread.replies?.some((reply) => reply.id === commentId)
      ? { ...thread, replies: thread.replies.filter((reply) => reply.id !== commentId), replyCount: Math.max((thread.replyCount ?? thread.replies.length) - 1, 0) }
      : thread))
    .filter((thread) => !thread.deleted || (thread.replyCount ?? thread.replies?.length ?? 0) > 0)
}

export function useTrackComments(songId, { enabled = true, viewerKey = null, api = defaultApi } = {}) {
  const [state, setState] = useState({ songId: null, status: 'idle', comments: [], error: null })
  const [posting, setPosting] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [loadingRepliesId, setLoadingRepliesId] = useState(null)
  const [loadingOlder, setLoadingOlder] = useState(false)
  // Posts whose answer was lost, by song, thread, listener and text: the server may have stored them.
  const uncertain = useRef(new Map())
  // Comments shown since the list request on its way was sent: its answer may not hold them yet.
  const shownMeanwhile = useRef([])
  const latest = useRef(state)
  latest.current = state
  const [attempt, setAttempt] = useState(0)
  const currentSong = useRef(songId)
  currentSong.current = songId

  useEffect(() => {
    if (!enabled || !songId) return undefined
    const controller = new AbortController()
    shownMeanwhile.current = []
    setState((previous) => ({ songId, status: 'loading', comments: previous.songId === songId ? previous.comments : [], nextBefore: null, error: null }))
    api.list(songId, { signal: controller.signal })
      .then(({ comments, nextBefore = null }) => setState({ songId, status: 'ready', comments: shownMeanwhile.current.reduce(addComment, comments), nextBefore, error: null }))
      .catch((error) => {
        if (error?.name !== 'AbortError') setState({ songId, status: 'error', comments: [], error: error.message })
      })
    return () => controller.abort()
  }, [api, enabled, songId, viewerKey, attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  // Resolves to null on success, or to the error message; the caller keeps the text on failure (FR-013).
  // With `parentId` the comment is a reply and is added at the end of its thread.
  const post = useCallback(async (input, { parentId = null } = {}) => {
    const targetSong = songId
    const show = (comment) => {
      if (currentSong.current !== targetSong) return null
      shownMeanwhile.current.push(comment)
      // A list that failed to load is read again, so that this comment does not stand there alone.
      if (latest.current.status === 'error') retry()
      else setState((previous) => (previous.songId === targetSong ? { ...previous, comments: addComment(previous.comments, comment) } : previous))
      return null
    }
    // The API has no identifier per send, so only the answer to a POST proves that it was stored. After a
    // lost answer, sending the same text again first looks for a comment of this listener with that text
    // that was not loaded before the first try. It may also come from another tab or an older page: it is
    // shown, the draft stays, and the listener decides whether to send once more.
    const text = input.replace(CONTROL_CHARACTERS, '').trim()
    const key = JSON.stringify([targetSong, parentId, viewerKey, text])
    const loaded = latest.current.songId === targetSong ? latest.current.comments : []
    const cursor = loaded.find((thread) => thread.id === parentId)?.replyCursor ?? null
    const repeated = uncertain.current.get(key)
    const attempt = repeated ?? { known: idsOf(loaded), after: cursor }
    const isSame = (item) => item.userId === viewerKey && item.text === text && !attempt.known.has(item.id)
    const findSame = async () => {
      if (!parentId) {
        const same = (await api.list(targetSong)).comments.find(isSame)
        if (same) show(same)
        return Boolean(same)
      }
      // The thread may have been read again since the first try: start where both reads had arrived.
      const start = cursor && attempt.after ? [cursor, attempt.after].sort((a, b) => a - b)[0] : null
      const replies = []
      let page
      do {
        page = await api.listReplies(parentId, { after: replies.at(-1)?.id ?? start })
        replies.push(...page.replies)
      } while (page.hasMore && page.replies.length)
      setState((previous) => {
        const thread = previous.songId === targetSong && previous.comments.find((comment) => comment.id === parentId)
        // Read again meanwhile: adding these replies would leave a gap.
        if (!thread || (thread.replyCursor ?? null) !== cursor) return previous
        return { ...previous, comments: mergeReplies(previous.comments, parentId, replies, page.hasMore) }
      })
      return replies.some(isSame)
    }
    setPosting(true)
    try {
      if (repeated && await findSame()) {
        uncertain.current.delete(key)
        return MAYBE_STORED
      }
      const comment = await api.create(targetSong, text, { parentId })
      uncertain.current.delete(key)
      return show(comment)
    } catch (error) {
      // Only a refusal (4xx) says that nothing was stored.
      if (!(error.status >= 400 && error.status < 500)) uncertain.current.set(key, attempt)
      return error.name === 'AbortError' ? SESSION_CHANGED : error.message
    } finally {
      setPosting(false)
    }
  }, [api, songId, viewerKey, retry])

  // Resolves to null on success, or to the error message.
  const remove = useCallback(async (commentId) => {
    setDeletingId(commentId)
    try {
      const result = await api.remove(commentId)
      shownMeanwhile.current = shownMeanwhile.current.filter((comment) => comment.id !== commentId)
      setState((previous) => ({ ...previous, comments: removeComment(previous.comments, commentId, result ?? {}) }))
      return null
    } catch (error) {
      if (error.status === 404) {
        // Already deleted elsewhere. Replies under it are kept by the server, so they stay here too.
        setState((previous) => ({ ...previous, comments: removeComment(previous.comments, commentId, {
          softDeleted: previous.comments.some((thread) => thread.id === commentId && (thread.replyCount ?? thread.replies?.length ?? 0) > 0),
        }) }))
        return null
      }
      return error.name === 'AbortError' ? DELETE_UNKNOWN : error.message
    } finally {
      setDeletingId(null)
    }
  }, [api])

  // Reads the next page of one thread's replies. Resolves to null on success, or to the error message.
  const loadReplies = useCallback(async (threadId) => {
    const targetSong = songId
    const thread = latest.current.songId === targetSong ? latest.current.comments.find((comment) => comment.id === threadId) : null
    if (!thread) return null
    setLoadingRepliesId(threadId)
    try {
      const { replies, hasMore } = await api.listReplies(threadId, { after: thread.replyCursor ?? null })
      if (currentSong.current === targetSong) {
        setState((previous) => (previous.songId === targetSong ? { ...previous, comments: mergeReplies(previous.comments, threadId, replies, hasMore) } : previous))
      }
      return null
    } catch (error) {
      return readFailure(error)
    } finally {
      setLoadingRepliesId(null)
    }
  }, [api, songId])

  // Reads the next page of older comments. Resolves to null on success, or to the error message.
  const loadOlder = useCallback(async () => {
    const { songId: loadedSong, nextBefore } = latest.current
    if (loadedSong !== songId || !nextBefore) return null
    setLoadingOlder(true)
    try {
      const page = await api.list(songId, { before: nextBefore })
      // The list may have been read again, or another song opened, while this page was on its way.
      setState((previous) => (previous.songId === songId && previous.nextBefore === nextBefore
        ? { ...previous, comments: appendOlder(previous.comments, page.comments), nextBefore: page.nextBefore ?? null } : previous))
      return null
    } catch (error) {
      return readFailure(error)
    } finally {
      setLoadingOlder(false)
    }
  }, [api, songId])

  const current = state.songId === songId ? state : { status: enabled && songId ? 'loading' : 'idle', comments: [], error: null }
  return { ...current, posting, deletingId, loadingRepliesId, loadingOlder, hasOlder: Boolean(current.nextBefore), retry, post, remove, loadReplies, loadOlder }
}

export default useTrackComments
