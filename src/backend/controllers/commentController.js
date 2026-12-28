import { CommentRepliesUnavailableError, CommentStorageUnavailableError } from '../repositories/commentRepository.js';
import { SongLookupError } from '../repositories/songRepository.js';

// Group 040, Feature 046: comments on a song in the full player.
// Anyone can read (FR-006), only signed-in users can post (FR-008), and only the author or an
// administrator can delete (FR-010, FR-012). Comments are 1-300 characters after trimming (FR-009).
// Replies are one level deep: a reply to a reply is attached to the top-level comment, and
// the list returns top-level comments newest first with a preview of their replies (oldest
// first), the true reply count, and GET /comments/:id/replies for the rest of a thread.
// Delete rights are per comment: deleting a comment that has replies keeps the replies of
// others and leaves the comment as "deleted" (no author, no text) until its last reply goes.

export const MAX_COMMENT_LENGTH = 300;
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
// Comments are stored against the Supabase catalog, whose song ids are numbers.
const CATALOG_ID_PATTERN = /^\d{1,18}$/;
const FALLBACK_AUTHOR = 'Người nghe AuraTune';

function sendError(res, status, error, message) {
  return res.status(status).json({ success: false, error, message });
}

// Returns the trimmed text, or null when it is empty, too long or not a string.
export function normalizeCommentContent(value) {
  if (typeof value !== 'string') return null;
  // Remove control characters other than line breaks and tabs.
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  const length = [...text].length; // characters, not UTF-16 units (same as char_length in Postgres)
  return length >= 1 && length <= MAX_COMMENT_LENGTH ? text : null;
}

const relation = (value) => (Array.isArray(value) ? value[0] ?? null : value ?? null);

export function canDeleteComment(viewer, row) {
  if (!viewer) return false;
  const viewerId = String(viewer.user_id ?? viewer.id ?? '');
  return viewer.role === 'admin' || (viewerId !== '' && viewerId === String(row.user_id));
}

const optionalId = (value) => (value === null || value === undefined ? null : String(value));

export function toComment(row, viewer = null) {
  if (row.deleted_at) {
    return {
      id: String(row.id),
      song_id: String(row.song_id),
      parent_id: optionalId(row.parent_id),
      content: '',
      created_at: new Date(row.created_at).toISOString(),
      author: null,
      deleted: true,
      can_delete: false,
    };
  }
  const author = relation(row.author);
  return {
    id: String(row.id),
    song_id: String(row.song_id),
    parent_id: optionalId(row.parent_id),
    content: row.content,
    created_at: new Date(row.created_at).toISOString(),
    author: {
      id: String(row.user_id),
      name: author?.display_name || author?.name || FALLBACK_AUTHOR,
      avatar_url: author?.avatar_url ?? null,
    },
    deleted: false,
    can_delete: canDeleteComment(viewer, row),
  };
}

// Top-level comments with their reply preview attached in the order given (oldest first) and
// `reply_count`, the true number of replies (`replyCounts`: comment id -> count).
// Replies whose parent is not in the page are left out, and so are deleted comments that no
// longer have replies.
export function groupComments(rows, replyRows, viewer = null, replyCounts = new Map()) {
  const threads = rows.map((row) => ({ ...toComment(row, viewer), replies: [] }));
  const byId = new Map(threads.map((thread) => [thread.id, thread]));
  for (const row of replyRows) {
    byId.get(optionalId(row.parent_id))?.replies.push(toComment(row, viewer));
  }
  for (const thread of threads) {
    thread.reply_count = Math.max(Number(replyCounts.get(thread.id) ?? 0), thread.replies.length);
  }
  return threads.filter((thread) => !thread.deleted || thread.reply_count > 0);
}

// undefined/null = top-level comment; otherwise a catalog-style id, or false when it is malformed.
function parseParentId(value) {
  if (value === undefined || value === null) return null;
  const text = typeof value === 'number' ? String(value) : value;
  return typeof text === 'string' && CATALOG_ID_PATTERN.test(text) ? text : false;
}

// undefined = from the start of the list; otherwise a comment id, or false when it is malformed.
function parseCursor(value) {
  if (value === undefined) return null;
  return typeof value === 'string' && CATALOG_ID_PATTERN.test(value) ? value : false;
}

function parseLimit(value) {
  if (value === undefined) return DEFAULT_LIMIT;
  const limit = Number(value);
  return Number.isInteger(limit) && limit >= 1 && limit <= MAX_LIMIT ? limit : null;
}

export function createCommentController({ repository, findSong }) {
  const fail = (res, error) => {
    if (error instanceof CommentStorageUnavailableError) {
      return sendError(res, 503, 'comments_unavailable', 'Bình luận tạm thời không khả dụng.');
    }
    if (error instanceof CommentRepliesUnavailableError) {
      return sendError(res, 503, 'replies_unavailable', 'Tính năng phản hồi bình luận tạm thời không khả dụng.');
    }
    if (error instanceof SongLookupError) {
      return sendError(res, 503, 'song_lookup_failed', 'Không tra cứu được bài hát, vui lòng thử lại.');
    }
    if (error?.code === '23503') return sendError(res, 404, 'song_not_found', 'Không tìm thấy bài hát.');
    if (error?.code === '23514') return sendError(res, 400, 'invalid_comment', `Bình luận phải có từ 1 đến ${MAX_COMMENT_LENGTH} ký tự.`);
    console.error('Song comments error:', error?.message ?? error);
    return sendError(res, 503, 'comment_storage_failed', 'Không lưu hoặc đọc được bình luận, vui lòng thử lại.');
  };

  // Validates the song id and loads the song; sends the error response and returns null when it fails.
  const requireSong = async (req, res) => {
    const songId = String(req.params.id ?? '');
    if (!CATALOG_ID_PATTERN.test(songId)) {
      sendError(res, 400, 'invalid_song_id', 'Mã bài hát không hợp lệ.');
      return null;
    }
    const song = await findSong(songId);
    if (!song) {
      sendError(res, 404, 'song_not_found', 'Không tìm thấy bài hát.');
      return null;
    }
    return song;
  };

  return {
    // GET /api/v1/songs/:id/comments?limit=&before= — public; top-level comments newest first,
    // each with `replies` (oldest first) and `reply_count`. `limit` counts top-level comments;
    // `before` is the `next_before` of the previous page.
    async list(req, res) {
      try {
        const limit = parseLimit(req.query.limit);
        if (limit === null) return sendError(res, 400, 'invalid_limit', `limit phải là số nguyên từ 1 đến ${MAX_LIMIT}.`);
        const before = parseCursor(req.query.before);
        if (before === false) return sendError(res, 400, 'invalid_before', 'before phải là mã bình luận hợp lệ.');
        const song = await requireSong(req, res);
        if (!song) return undefined;
        const { rows, replies = [], replyCounts, hasMore } = await repository.listBySong(song.song_id, limit, { before });
        return res.json({
          success: true,
          message: 'Comments retrieved',
          data: groupComments(rows, replies, req.user, replyCounts),
          // Taken from the rows, not from `data`: a deleted comment without replies is not listed.
          pagination: { limit, has_more: hasMore, next_before: hasMore ? String(rows.at(-1).id) : null },
        });
      } catch (error) {
        return fail(res, error);
      }
    },

    // POST /api/v1/songs/:id/comments { content, parent_id? } — signed-in users only.
    // `parent_id` makes the comment a reply; it must be a comment of the same song.
    async create(req, res) {
      let parentId = null;
      try {
        const content = normalizeCommentContent(req.body?.content);
        if (content === null) {
          return sendError(res, 400, 'invalid_comment', `Bình luận phải có từ 1 đến ${MAX_COMMENT_LENGTH} ký tự.`);
        }
        const requestedParent = parseParentId(req.body?.parent_id);
        if (requestedParent === false) return sendError(res, 400, 'invalid_parent_id', 'Mã bình luận được trả lời không hợp lệ.');
        const song = await requireSong(req, res);
        if (!song) return undefined;
        if (song.is_active === false) return sendError(res, 410, 'song_unavailable', 'Bài hát này hiện không khả dụng.');
        if (requestedParent !== null) {
          const parent = await repository.findById(requestedParent);
          if (!parent) return sendError(res, 404, 'parent_not_found', 'Bình luận bạn trả lời không còn tồn tại.');
          if (String(parent.song_id) !== String(song.song_id)) {
            return sendError(res, 400, 'parent_song_mismatch', 'Bình luận được trả lời không thuộc bài hát này.');
          }
          // One level of replies: answering a reply joins the thread of its top-level comment.
          // Replying to a deleted comment's thread is allowed; the reply joins its other replies.
          parentId = String(parent.parent_id ?? parent.id);
        }
        const userId = String(req.user?.user_id ?? req.user?.id ?? '');
        const row = await repository.insert({ songId: song.song_id, userId, content, parentId });
        const comment = toComment(row, req.user);
        return res.status(201).json({
          success: true,
          message: 'Comment created',
          data: comment.parent_id === null ? { ...comment, replies: [], reply_count: 0 } : comment,
        });
      } catch (error) {
        // The parent was deleted between the check and the insert.
        if (parentId !== null && error?.code === '23503') {
          return sendError(res, 404, 'parent_not_found', 'Bình luận bạn trả lời không còn tồn tại.');
        }
        return fail(res, error);
      }
    },

    // GET /api/v1/comments/:id/replies?after=&limit= — public; the replies of a top-level
    // comment oldest first, after the reply id `after` (the last one the client has).
    async listReplies(req, res) {
      try {
        const commentId = String(req.params.id ?? '');
        if (!CATALOG_ID_PATTERN.test(commentId)) return sendError(res, 400, 'invalid_comment_id', 'Mã bình luận không hợp lệ.');
        const after = parseCursor(req.query.after);
        if (after === false) return sendError(res, 400, 'invalid_after', 'after phải là mã phản hồi hợp lệ.');
        const limit = parseLimit(req.query.limit);
        if (limit === null) return sendError(res, 400, 'invalid_limit', `limit phải là số nguyên từ 1 đến ${MAX_LIMIT}.`);
        const parent = await repository.findById(commentId);
        if (!parent) return sendError(res, 404, 'comment_not_found', 'Không tìm thấy bình luận.');
        if (parent.parent_id !== null && parent.parent_id !== undefined) {
          return sendError(res, 400, 'not_a_thread', 'Chỉ bình luận gốc mới có danh sách phản hồi.');
        }
        const { rows, hasMore } = await repository.listReplies(commentId, { after, limit });
        return res.json({
          success: true,
          message: 'Replies retrieved',
          data: rows.map((row) => toComment(row, req.user)),
          pagination: { limit, has_more: hasMore },
        });
      } catch (error) {
        return fail(res, error);
      }
    },

    // DELETE /api/v1/comments/:id — the author or an administrator (checked here, FR-012).
    // Rights are per comment: a top-level comment with replies is soft-deleted so the replies
    // (often by other people) stay; once a deleted comment has no replies left, it is removed.
    // data: { id, soft_deleted, removed_parent_id }.
    async remove(req, res) {
      try {
        const commentId = String(req.params.id ?? '');
        if (!CATALOG_ID_PATTERN.test(commentId)) return sendError(res, 400, 'invalid_comment_id', 'Mã bình luận không hợp lệ.');
        const row = await repository.findById(commentId);
        if (!row || row.deleted_at) return sendError(res, 404, 'comment_not_found', 'Không tìm thấy bình luận.');
        if (!canDeleteComment(req.user, row)) {
          return sendError(res, 403, 'forbidden', 'Bạn chỉ có thể xóa bình luận của mình.');
        }
        const parentId = optionalId(row.parent_id);
        if (parentId === null && await repository.countReplies(commentId) > 0) {
          if (!await repository.softDelete(commentId)) return sendError(res, 404, 'comment_not_found', 'Không tìm thấy bình luận.');
          return res.json({ success: true, message: 'Comment deleted', data: { id: commentId, soft_deleted: true, removed_parent_id: null } });
        }
        const removed = await repository.remove(commentId);
        if (!removed) return sendError(res, 404, 'comment_not_found', 'Không tìm thấy bình luận.');
        let removedParentId = null;
        if (parentId !== null) {
          // The last reply under a deleted comment takes the "deleted" placeholder with it.
          const parent = await repository.findById(parentId);
          if (parent?.deleted_at && await repository.countReplies(parentId) === 0 && await repository.remove(parentId)) {
            removedParentId = parentId;
          }
        }
        return res.json({ success: true, message: 'Comment deleted', data: { id: commentId, soft_deleted: false, removed_parent_id: removedParentId } });
      } catch (error) {
        return fail(res, error);
      }
    },
  };
}
