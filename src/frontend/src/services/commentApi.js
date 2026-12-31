import { apiFetch } from './sessionApiClient.js'

// Group 040, Feature 046: song comments stored by the backend in Supabase `song_comments`.
// Reading is public; apiFetch adds the access token when the listener is signed in, so the
// response also tells which comments the viewer may delete. Comments come back as top-level
// threads (newest first), each with a preview of its replies (oldest first, one level deep) and
// its true reply count; listReplies reads the rest of a thread.

export const MAX_COMMENT_LENGTH = 300

export class CommentApiError extends Error {
  constructor(message, { status, code } = {}) {
    super(message)
    this.name = 'CommentApiError'
    this.status = status
    this.code = code
  }
}

const OFFLINE = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'

const fallbackMessages = {
  401: 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để bình luận.',
  403: 'Bạn chỉ có thể xóa bình luận của mình.',
  503: 'Bình luận tạm thời không khả dụng. Vui lòng thử lại sau.',
}

export function createCommentApi(fetchImpl = apiFetch) {
  async function request(path, options = {}) {
    let response
    try {
      response = await fetchImpl(path, options)
    } catch (error) {
      if (error?.name === 'AbortError') throw error
      throw new CommentApiError(OFFLINE, { status: 0 })
    }
    const payload = await response.json().catch(() => null)
    if (!response.ok || payload?.success === false) {
      throw new CommentApiError(
        (response.status === 401 && fallbackMessages[401]) || payload?.message || fallbackMessages[response.status] || 'Không xử lý được bình luận, vui lòng thử lại.',
        { status: response.status, code: typeof payload?.error === 'string' ? payload.error : payload?.error?.code },
      )
    }
    // The connection broke off inside the answer: nothing is known about its content.
    if (!payload && options.method !== 'DELETE') throw new CommentApiError(OFFLINE, { status: 0 })
    return payload
  }

  return {
    // `before`: the `nextBefore` of the previous page; null on the newest page and after the oldest one.
    async list(songId, { limit = 50, before = null, signal } = {}) {
      const query = new URLSearchParams({ limit: String(limit) })
      if (before) query.set('before', String(before))
      const payload = await request(`/songs/${encodeURIComponent(songId)}/comments?${query}`, { signal })
      const { has_more: hasMore, next_before: nextBefore } = payload.pagination ?? {}
      return { comments: (payload.data ?? []).map(fromApiComment), hasMore: Boolean(hasMore), nextBefore: hasMore && nextBefore ? String(nextBefore) : null }
    },
    // With `parentId` the comment is a reply; the backend attaches replies to replies to the top-level comment.
    async create(songId, content, { parentId = null } = {}) {
      const payload = await request(`/songs/${encodeURIComponent(songId)}/comments`, {
        method: 'POST',
        body: JSON.stringify(parentId ? { content, parent_id: String(parentId) } : { content }),
      })
      return fromApiComment(payload.data)
    },
    // Replies of a top-level comment oldest first, after the reply id `after`.
    async listReplies(commentId, { after = null, limit = 50, signal } = {}) {
      const query = new URLSearchParams({ limit: String(limit) })
      if (after) query.set('after', String(after))
      const payload = await request(`/comments/${encodeURIComponent(commentId)}/replies?${query}`, { signal })
      return { replies: (payload.data ?? []).map(fromApiComment), hasMore: Boolean(payload.pagination?.has_more) }
    },
    // softDeleted: the comment had replies and stays as "deleted"; removedParentId: the deleted
    // comment that went with its last reply.
    async remove(commentId) {
      const payload = await request(`/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' })
      return {
        softDeleted: Boolean(payload?.data?.soft_deleted),
        removedParentId: payload?.data?.removed_parent_id ? String(payload.data.removed_parent_id) : null,
      }
    },
  }
}

// Maps an API comment to the shape the comments panel renders. A deleted comment keeps its
// place (and its replies) without author or text.
export const fromApiComment = (comment) => {
  const replies = Array.isArray(comment.replies) ? comment.replies.map(fromApiComment) : []
  const deleted = Boolean(comment.deleted)
  return {
    id: String(comment.id),
    parentId: comment.parent_id == null ? null : String(comment.parent_id),
    userId: deleted ? '' : String(comment.author?.id ?? ''),
    author: deleted ? '' : comment.author?.name || 'Người nghe AuraTune',
    avatarUrl: deleted ? null : comment.author?.avatar_url ?? null,
    text: deleted ? '' : comment.content ?? '',
    createdAt: comment.created_at,
    deleted,
    canDelete: !deleted && Boolean(comment.can_delete),
    replies,
    replyCount: Math.max(Number(comment.reply_count) || 0, replies.length),
    // Last reply read from the server; the next page of the thread starts after it.
    replyCursor: replies.at(-1)?.id ?? null,
  }
}

export const commentApi = createCommentApi()

export default commentApi
