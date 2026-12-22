-- Group 040, Feature 046 (Song Sharing and Comments): one level of replies on song comments.
-- A reply stores the comment it answers in `parent_id`. Replies to a reply are attached by the
-- backend to the top-level comment, so threads are never deeper than one level.
-- The composite foreign key keeps a reply on the same song as its parent, and deleting a
-- comment (by its author, an administrator or with its song) also deletes its replies.
-- Requires 009_song_comments.sql. Safe to re-run.

BEGIN;

ALTER TABLE public.song_comments
  ADD COLUMN IF NOT EXISTS parent_id bigint;

DO $constraints$
BEGIN
  -- Target of the composite foreign key below (comment_id alone is already unique).
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.song_comments'::regclass
                    AND conname = 'song_comments_comment_song_key') THEN
    ALTER TABLE public.song_comments
      ADD CONSTRAINT song_comments_comment_song_key UNIQUE (comment_id, song_id);
  END IF;

  -- A reply belongs to an existing comment of the same song.
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.song_comments'::regclass
                    AND conname = 'song_comments_parent_fkey') THEN
    ALTER TABLE public.song_comments
      ADD CONSTRAINT song_comments_parent_fkey
      FOREIGN KEY (parent_id, song_id)
      REFERENCES public.song_comments (comment_id, song_id)
      ON DELETE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint
                  WHERE conrelid = 'public.song_comments'::regclass
                    AND conname = 'song_comments_parent_not_self_check') THEN
    ALTER TABLE public.song_comments
      ADD CONSTRAINT song_comments_parent_not_self_check
      CHECK (parent_id IS NULL OR parent_id <> comment_id);
  END IF;
END;
$constraints$;

-- Top-level comments of one song, newest first.
CREATE INDEX IF NOT EXISTS idx_song_comments_song_top_level_newest
  ON public.song_comments (song_id, comment_id DESC)
  WHERE parent_id IS NULL;
-- Replies of a set of comments, oldest first.
CREATE INDEX IF NOT EXISTS idx_song_comments_parent
  ON public.song_comments (parent_id, comment_id)
  WHERE parent_id IS NOT NULL;

COMMIT;

NOTIFY pgrst, 'reload schema';
