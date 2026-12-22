import { useCallback, useEffect, useRef, useState } from 'react'
import { commentApi as defaultApi } from '../services/commentApi.js'

// Feature 046: comments of one catalog song, read from and written to the backend.
// `viewerKey` changes when the listener signs in or out, so the list is read again and
// the delete actions match the new viewer (FR-011). Comments are top-level threads with `replies`.
// A top-level comment goes first; a reply goes at the end of its thread and counts in its
// `replyCount`. A reply whose thread is not loaded is not shown (it will appear on the next read).
export function addComment(comments, comment) {
  if (!comment.parentId) return [{ ...comment, replies: comment.replies ?? [], replyCount: comment.replyCount ?? 0 }, ...comments]
  return comments.map((thread) => (thread.id === comment.parentId
    ? { ...thread, replies: [...(thread.replies ?? []), comment], replyCount: (thread.replyCount ?? thread.replies?.length ?? 0) + 1 }
    : thread))
}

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
  const latest = useRef(state)
  latest.current = state
  const [attempt, setAttempt] = useState(0)
  const currentSong = useRef(songId)
  currentSong.current = songId

  useEffect(() => {
    if (!enabled || !songId) return undefined
    const controller = new AbortController()
    setState((previous) => ({ songId, status: 'loading', comments: previous.songId === songId ? previous.comments : [], error: null }))
    api.list(songId, { signal: controller.signal })
      .then(({ comments }) => setState({ songId, status: 'ready', comments, error: null }))
      .catch((error) => {
        if (error?.name !== 'AbortError') setState({ songId, status: 'error', comments: [], error: error.message })
      })
    return () => controller.abort()
  }, [api, enabled, songId, viewerKey, attempt])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  // Resolves to null on success, or to the error message; the caller keeps the text on failure (FR-013).
  // With `parentId` the comment is a reply and is added at the end of its thread.
  const post = useCallback(async (text, { parentId = null } = {}) => {
    const targetSong = songId
    setPosting(true)
    try {
      const comment = await api.create(targetSong, text, { parentId })
      if (currentSong.current === targetSong) {
        setState((previous) => (previous.songId === targetSong ? { ...previous, status: 'ready', comments: addComment(previous.comments, comment) } : previous))
      }
      return null
    } catch (error) {
      return error.message
    } finally {
      setPosting(false)
    }
  }, [api, songId])

  // Resolves to null on success, or to the error message.
  const remove = useCallback(async (commentId) => {
    setDeletingId(commentId)
    try {
      const result = await api.remove(commentId)
      setState((previous) => ({ ...previous, comments: removeComment(previous.comments, commentId, result ?? {}) }))
      return null
    } catch (error) {
      if (error.status === 404) {
        setState((previous) => ({ ...previous, comments: removeComment(previous.comments, commentId) }))
        return null
      }
      return error.message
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
      return error.message
    } finally {
      setLoadingRepliesId(null)
    }
  }, [api, songId])

  const current = state.songId === songId ? state : { status: enabled && songId ? 'loading' : 'idle', comments: [], error: null }
  return { ...current, posting, deletingId, loadingRepliesId, retry, post, remove, loadReplies }
}

export default useTrackComments
