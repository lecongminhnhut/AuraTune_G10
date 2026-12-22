-- Group 040/070: start songs.total_plays from the plays already recorded.
-- Migration 021 counts every listen recorded after it was applied, but listens that were already
-- in listening_history (one row per counted listen) were never added. This brings each song's
-- total up to at least the number of listens its history holds.
--
-- Raising a total only up to the history count (never adding to it) keeps the run idempotent and
-- avoids double counting: a listen recorded after 021 is already in both the total and the
-- history, so it is counted once. Totals never go down, so listens a listener later cleared, or
-- the 365-day retention purge removed, stay in the lifetime total. The SHARE lock makes new
-- listens wait until this transaction commits, so none is missed or counted twice while it runs.
-- Safe to re-run.

BEGIN;

LOCK TABLE public.listening_history IN SHARE MODE;

WITH recorded AS (
  SELECT song_id, count(*) AS plays
    FROM public.listening_history
   WHERE song_id IS NOT NULL
   GROUP BY song_id
)
UPDATE public.songs AS s
   SET total_plays = recorded.plays
  FROM recorded
 WHERE s.song_id = recorded.song_id
   AND (s.total_plays IS NULL OR s.total_plays < recorded.plays);

COMMIT;
