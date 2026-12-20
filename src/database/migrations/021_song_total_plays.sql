-- Group 040/070: keep songs.total_plays in step with counted listens.
-- The player records one listening_history row per counted listen (the play passed the
-- 30-second / half-song threshold; later PATCHes only raise duration_listened). Every new row
-- therefore adds exactly one play to its song. The increment runs inside the INSERT's own
-- transaction as a single UPDATE, so concurrent listens never lose a count and a failed
-- insert never counts. Safe to re-run.

BEGIN;

CREATE OR REPLACE FUNCTION public.count_song_play()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
BEGIN
  UPDATE public.songs
     SET total_plays = COALESCE(total_plays, 0) + 1
   WHERE song_id = NEW.song_id;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.count_song_play() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS listening_history_count_song_play ON public.listening_history;
CREATE TRIGGER listening_history_count_song_play
  AFTER INSERT ON public.listening_history
  FOR EACH ROW
  WHEN (NEW.song_id IS NOT NULL)
  EXECUTE FUNCTION public.count_song_play();

COMMIT;
