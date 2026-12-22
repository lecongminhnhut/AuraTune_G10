-- Group 040, Feature 046: replies survive when the comment they answer is deleted, and the
-- backend reads true reply counts and a bounded preview of every thread.
-- Requires 009_song_comments.sql and 025_song_comment_replies.sql. Safe to re-run.
--
-- * Deleting a top-level comment that has replies is a soft delete by the backend: `deleted_at`
--   is set and the text is cleared, so the thread keeps its place ("Bình luận đã bị xóa") and
--   other people's replies stay. Delete rights stay per comment (its author or an administrator).
-- * If a parent row is still removed for another reason (for example the author's account is
--   deleted), its replies are kept as top-level comments of the same song instead of being
--   cascaded: the foreign key now sets only `parent_id` to NULL (PostgreSQL 15+ syntax).
-- * song_comment_reply_counts / song_comment_reply_previews give, for a page of comments, the
--   number of replies of each one and its oldest replies, without a page-wide row limit.

BEGIN;

ALTER TABLE public.song_comments
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- A soft-deleted comment keeps no text; a live one has 1 to 300 characters after trimming.
ALTER TABLE public.song_comments
  DROP CONSTRAINT IF EXISTS song_comments_content_length_check;
ALTER TABLE public.song_comments
  ADD CONSTRAINT song_comments_content_length_check
  CHECK (
    (deleted_at IS NULL AND char_length(btrim(content)) BETWEEN 1 AND 300)
    OR (deleted_at IS NOT NULL AND content = '')
  );

-- Replaces the ON DELETE CASCADE key of migration 025; still same song, same parent.
ALTER TABLE public.song_comments
  DROP CONSTRAINT IF EXISTS song_comments_parent_fkey;
ALTER TABLE public.song_comments
  ADD CONSTRAINT song_comments_parent_fkey
  FOREIGN KEY (parent_id, song_id)
  REFERENCES public.song_comments (comment_id, song_id)
  ON DELETE SET NULL (parent_id);

-- Number of replies of each given comment (comments without replies are left out).
CREATE OR REPLACE FUNCTION public.song_comment_reply_counts(p_parent_ids bigint[])
RETURNS TABLE (parent_id bigint, reply_count integer)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT c.parent_id, count(*)::integer
    FROM public.song_comments c
   WHERE c.parent_id = ANY (p_parent_ids)
   GROUP BY c.parent_id;
$$;

-- The oldest p_per_parent (at most 100) replies of each given comment, oldest first.
-- Returns song_comments rows, so PostgREST can embed the author.
CREATE OR REPLACE FUNCTION public.song_comment_reply_previews(p_parent_ids bigint[], p_per_parent integer)
RETURNS SETOF public.song_comments
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT reply.*
    FROM unnest(p_parent_ids) AS parent(id)
   CROSS JOIN LATERAL (
     SELECT c.*
       FROM public.song_comments c
      WHERE c.parent_id = parent.id
      ORDER BY c.comment_id
      LIMIT LEAST(GREATEST(p_per_parent, 0), 100)
   ) AS reply
   ORDER BY reply.parent_id, reply.comment_id;
$$;

-- Only the backend (service role) calls them, as for the table.
REVOKE ALL ON FUNCTION public.song_comment_reply_counts(bigint[]) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.song_comment_reply_previews(bigint[], integer) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.song_comment_reply_counts(bigint[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.song_comment_reply_previews(bigint[], integer) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
