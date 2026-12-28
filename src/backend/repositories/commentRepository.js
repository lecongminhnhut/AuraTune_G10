import { supabase as defaultClient } from '../../database/supabaseClient.js';

// Group 040, Feature 046: song comments stored in Supabase `song_comments`
// (comment_id, song_id -> songs, user_id -> users, content, created_at; migration 009),
// with one level of replies (`parent_id`, migration 025) and soft deletes, reply counts and
// thread previews (`deleted_at`, song_comment_reply_counts/_previews, migration 026).
// Rows come back with the API name `id` and the author embedded from `users`.
// No in-memory fallback: without the database or the table the API answers 503.
// On a database without 025/026 the queries fall back to the columns that exist: comments still
// list and post, and the features that need the newer migration answer CommentRepliesUnavailableError.

const AUTHOR = 'author:users(user_id, name, display_name, avatar_url)';
const COLUMNS_009 = `id:comment_id, song_id, user_id, content, created_at, ${AUTHOR}`;
const COLUMNS_025 = `${COLUMNS_009}, parent_id`;
const COLUMNS = `${COLUMNS_025}, deleted_at`;
const KEY_009 = 'id:comment_id, song_id, user_id';
const KEY_025 = `${KEY_009}, parent_id`;
const KEY = `${KEY_025}, deleted_at`;

// Table not created yet (migration 009 not applied) or not in the PostgREST schema cache.
const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);
// A column of 025/026 is missing, or not in the PostgREST schema cache.
const MISSING_COLUMN_CODES = new Set(['42703', 'PGRST204']);
// A function of 026 is missing, or not in the PostgREST schema cache.
const MISSING_FUNCTION_CODES = new Set(['42883', 'PGRST202']);

// Replies returned with each comment of a page; the rest is read with listReplies.
export const REPLY_PREVIEW_COUNT = 3;

export class CommentStorageUnavailableError extends Error {
  constructor(cause) {
    super('Comment storage is not available.');
    this.name = 'CommentStorageUnavailableError';
    this.cause = cause;
  }
}

// Replies (migration 025) or keeping replies when their comment is deleted (migration 026)
// are not available on this database yet.
export class CommentRepliesUnavailableError extends Error {
  constructor(cause) {
    super('Comment replies are not available.');
    this.name = 'CommentRepliesUnavailableError';
    this.cause = cause;
  }
}

const isMissingColumn = (error) => MISSING_COLUMN_CODES.has(error?.code);
const isMissingFunction = (error) => MISSING_FUNCTION_CODES.has(error?.code);

const check = ({ data, error }) => {
  if (!error) return data;
  if (MISSING_TABLE_CODES.has(error.code)) throw new CommentStorageUnavailableError(error);
  throw error;
};

const countOf = (result) => {
  check(result);
  return result.count ?? 0;
};

export function createCommentRepository(client = defaultClient) {
  const table = () => {
    if (!client) throw new CommentStorageUnavailableError();
    return client.from('song_comments');
  };

  // Runs `run(columns, level)` with the newest column set, then older ones while a column is
  // missing. Returns the data and the level used (26, 25 or 9). Without an older set left,
  // a missing column means the feature needs a migration that is not applied.
  const withColumns = async (sets, run) => {
    let lastError = null;
    for (const [level, columns] of sets) {
      const result = await run(columns, level);
      if (!isMissingColumn(result.error)) return { data: check(result), level };
      lastError = result.error;
    }
    throw new CommentRepliesUnavailableError(lastError);
  };
  const ALL = [[26, COLUMNS], [25, COLUMNS_025], [9, COLUMNS_009]];
  const WITH_REPLIES = [[26, COLUMNS], [25, COLUMNS_025]];

  // True reply counts and the oldest replies of each comment, with migration 026's functions;
  // without them, one count and preview query per comment.
  const replyThreads = async (parentIds, level) => {
    if (level >= 26) {
      const [counts, previews] = await Promise.all([
        client.rpc('song_comment_reply_counts', { p_parent_ids: parentIds }),
        client.rpc('song_comment_reply_previews', { p_parent_ids: parentIds, p_per_parent: REPLY_PREVIEW_COUNT }).select(COLUMNS),
      ]);
      if (!isMissingFunction(counts.error) && !isMissingFunction(previews.error)) {
        return {
          counts: new Map((check(counts) ?? []).map((row) => [String(row.parent_id), Number(row.reply_count)])),
          replies: check(previews) ?? [],
        };
      }
    }
    const columns = level >= 26 ? COLUMNS : COLUMNS_025;
    const threads = await Promise.all(parentIds.map(async (parentId) => {
      const result = await table()
        .select(columns, { count: 'exact' })
        .eq('parent_id', parentId)
        .order('comment_id', { ascending: true })
        .limit(REPLY_PREVIEW_COUNT);
      return { parentId, rows: check(result) ?? [], count: result.count ?? 0 };
    }));
    return {
      counts: new Map(threads.map((thread) => [String(thread.parentId), thread.count])),
      replies: threads.flatMap((thread) => thread.rows),
    };
  };

  return {
    // Top-level comments newest first. Reads one extra row so the caller can tell whether older
    // comments exist. `replies` holds the oldest replies of each comment, `replyCounts` the true
    // number of replies per comment id. `before` reads the page after that comment id.
    async listBySong(songId, limit, { before = null } = {}) {
      const { data, level } = await withColumns(ALL, (columns, columnLevel) => {
        let query = table().select(columns).eq('song_id', songId);
        if (columnLevel >= 25) query = query.is('parent_id', null);
        if (before !== null) query = query.lt('comment_id', before);
        return query.order('comment_id', { ascending: false }).limit(limit + 1);
      });
      const rows = (data ?? []).slice(0, limit);
      const hasMore = (data ?? []).length > limit;
      if (level < 25 || rows.length === 0) return { rows, replies: [], replyCounts: new Map(), hasMore };
      const { counts, replies } = await replyThreads(rows.map((row) => row.id), level);
      return { rows, replies, replyCounts: counts, hasMore };
    },

    // Replies of one comment oldest first, after the reply id `after` when given.
    async listReplies(parentId, { after = null, limit }) {
      const { data } = await withColumns(WITH_REPLIES, (columns) => {
        let query = table().select(columns).eq('parent_id', parentId);
        if (after !== null) query = query.gt('comment_id', after);
        return query.order('comment_id', { ascending: true }).limit(limit + 1);
      });
      return { rows: (data ?? []).slice(0, limit), hasMore: (data ?? []).length > limit };
    },

    async countReplies(parentId) {
      const result = await table().select('comment_id', { count: 'exact', head: true }).eq('parent_id', parentId);
      if (isMissingColumn(result.error)) return 0; // before 025 nothing can have replies
      return countOf(result);
    },

    async insert({ songId, userId, content, parentId = null }) {
      const values = { song_id: songId, user_id: userId, content };
      if (parentId !== null) values.parent_id = parentId;
      const { data } = await withColumns(parentId === null ? ALL : WITH_REPLIES, (columns) => table().insert(values).select(columns).single());
      return data;
    },

    async findById(commentId) {
      const { data } = await withColumns([[26, KEY], [25, KEY_025], [9, KEY_009]], (columns) => table()
        .select(columns)
        .eq('comment_id', commentId)
        .maybeSingle());
      return data;
    },

    // Keeps the row, and so the replies under it, without its text (migration 026).
    async softDelete(commentId) {
      const { data } = await withColumns([[26, 'comment_id']], (columns) => table()
        .update({ deleted_at: new Date().toISOString(), content: '' })
        .eq('comment_id', commentId)
        .is('deleted_at', null)
        .select(columns));
      return (data ?? []).length > 0;
    },

    // With migration 026 the replies of a removed comment are kept (parent_id set to NULL).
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
