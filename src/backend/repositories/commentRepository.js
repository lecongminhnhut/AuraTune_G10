import { supabase as defaultClient } from '../../database/supabaseClient.js';

// Group 040, Feature 046: song comments stored in Supabase `song_comments`
// (comment_id, song_id -> songs, user_id -> users, content, created_at, parent_id; migrations 009 and 025).
// Rows come back with the API name `id` and the author embedded from `users`.
// No in-memory fallback: without the database or the table the API answers 503.
// Until migration 025 adds `parent_id`, comments are read and written without replies.

const BASE_COLUMNS = 'id:comment_id, song_id, user_id, content, created_at, author:users(user_id, name, display_name, avatar_url)';
const COLUMNS = `${BASE_COLUMNS}, parent_id`;
// Table not created yet (migration 009 not applied) or not in the PostgREST schema cache.
const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);
// `parent_id` not created yet (migration 025 not applied) or not in the PostgREST schema cache.
const MISSING_COLUMN_CODES = new Set(['42703', 'PGRST204']);
// Upper bound of replies read with one page of comments.
export const MAX_REPLIES_PER_PAGE = 1000;

export class CommentStorageUnavailableError extends Error {
  constructor(cause) {
    super('Comment storage is not available.');
    this.name = 'CommentStorageUnavailableError';
    this.cause = cause;
  }
}

// Replies need migration 025; posting one before it is applied fails with this error.
export class CommentRepliesUnavailableError extends Error {
  constructor(cause) {
    super('Comment replies are not available.');
    this.name = 'CommentRepliesUnavailableError';
    this.cause = cause;
  }
}

const isMissingColumn = (error) => MISSING_COLUMN_CODES.has(error?.code);

const check = ({ data, error }) => {
  if (!error) return data;
  if (MISSING_TABLE_CODES.has(error.code)) throw new CommentStorageUnavailableError(error);
  throw error;
};

export function createCommentRepository(client = defaultClient) {
  const table = () => {
    if (!client) throw new CommentStorageUnavailableError();
    return client.from('song_comments');
  };

  // Runs the query with `parent_id`, and once more without it when the column does not exist yet.
  const withLegacyFallback = async (query, legacyQuery) => {
    const result = await query();
    if (!isMissingColumn(result.error)) return { data: check(result), replies: true };
    return { data: check(await legacyQuery()), replies: false };
  };

  return {
    // Top-level comments newest first, each page with all of its replies (oldest first).
    // Reads one extra row so the caller can tell whether older comments exist.
    async listBySong(songId, limit) {
      const page = (columns, topLevelOnly) => {
        let query = table().select(columns).eq('song_id', songId);
        if (topLevelOnly) query = query.is('parent_id', null);
        return query.order('comment_id', { ascending: false }).limit(limit + 1);
      };
      const { data, replies: supported } = await withLegacyFallback(() => page(COLUMNS, true), () => page(BASE_COLUMNS, false));
      const rows = (data ?? []).slice(0, limit);
      const hasMore = (data ?? []).length > limit;
      if (!supported || rows.length === 0) return { rows, replies: [], hasMore };
      const replies = check(await table()
        .select(COLUMNS)
        .in('parent_id', rows.map((row) => row.id))
        .order('comment_id', { ascending: true })
        .limit(MAX_REPLIES_PER_PAGE));
      return { rows, replies: replies ?? [], hasMore };
    },

    async insert({ songId, userId, content, parentId = null }) {
      if (parentId === null) {
        const values = { song_id: songId, user_id: userId, content };
        const { data } = await withLegacyFallback(
          () => table().insert(values).select(COLUMNS).single(),
          () => table().insert(values).select(BASE_COLUMNS).single(),
        );
        return data;
      }
      const result = await table()
        .insert({ song_id: songId, user_id: userId, content, parent_id: parentId })
        .select(COLUMNS)
        .single();
      if (isMissingColumn(result.error)) throw new CommentRepliesUnavailableError(result.error);
      return check(result);
    },

    async findById(commentId) {
      const { data } = await withLegacyFallback(
        () => table().select('id:comment_id, song_id, user_id, parent_id').eq('comment_id', commentId).maybeSingle(),
        () => table().select('id:comment_id, song_id, user_id').eq('comment_id', commentId).maybeSingle(),
      );
      return data;
    },

    // Replies of the comment are deleted with it (foreign key ON DELETE CASCADE).
    async remove(commentId) {
      const rows = check(await table()
        .delete()
        .eq('comment_id', commentId)
        .select('comment_id'));
      return (rows ?? []).length > 0;
    },
  };
}

export const commentRepository = createCommentRepository();
