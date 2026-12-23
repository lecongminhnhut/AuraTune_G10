-- Group 040/070: songs.total_plays is the lifetime number of plays of a song.
--
-- Source of truth: public_play_events (022). It has one row per recorded play, is filled by the
-- database when a play is stored, and keeps the play when the listener deletes their own history.
-- listening_history cannot be the source, because listeners delete rows from it.
--
-- One transaction starts the totals from the plays already recorded and turns the counter on, while
-- new plays wait, so no play falls between the two steps:
--   1. Remove the first version of the counter. It was a trigger on listening_history (file
--      021_song_total_plays.sql of an earlier revision, applied by hand on the shared project).
--   2. Raise every total to the number of recorded plays. Raising, never adding, means a play the
--      first counter already counted is not counted twice, and running this file again changes
--      nothing. A total that is already higher (for example a seeded value) is kept.
--   3. Count each new row of public_play_events once. A retried play has the same event_id and adds
--      no row there, so it is not counted again, even if its history row was deleted in between.
--
-- Limit: a play deleted from listening_history before 022 was applied left no trace in any table,
-- so it cannot be recovered here.
--
-- Requires 021_listening_history_event_idempotency.sql and 022_public_play_count_events.sql.
-- Safe to re-run.

BEGIN;

DO $requires$
BEGIN
  IF to_regclass('public.public_play_events') IS NULL THEN
    RAISE EXCEPTION 'Apply 022_public_play_count_events.sql before 029_song_total_plays.sql';
  END IF;
END;
$requires$;

-- Same order as a play being stored (history first, then its event), so this cannot deadlock.
LOCK TABLE public.listening_history IN ACCESS EXCLUSIVE MODE;
LOCK TABLE public.public_play_events IN SHARE ROW EXCLUSIVE MODE;

DROP TRIGGER IF EXISTS listening_history_count_song_play ON public.listening_history;
DROP TRIGGER IF EXISTS public_play_events_count_song_play ON public.public_play_events;

WITH recorded AS (
  SELECT song_id, count(*) AS plays
    FROM public.public_play_events
   GROUP BY song_id
)
UPDATE public.songs AS s
   SET total_plays = recorded.plays
  FROM recorded
 WHERE s.song_id = recorded.song_id
   AND (s.total_plays IS NULL OR s.total_plays < recorded.plays);

-- A single UPDATE inside the transaction that stores the play: concurrent plays never lose a
-- count, and a play that is not stored is not counted.
CREATE OR REPLACE FUNCTION public.count_song_play()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  UPDATE public.songs
     SET total_plays = COALESCE(total_plays, 0) + 1
   WHERE song_id = NEW.song_id;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.count_song_play() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER public_play_events_count_song_play
  AFTER INSERT ON public.public_play_events
  FOR EACH ROW
  EXECUTE FUNCTION public.count_song_play();

COMMIT;
