-- Keep public play statistics independent from user managed listening history.
-- A history deletion must not erase an already counted public play.
BEGIN;

-- Block history writes until both the backfill and capture trigger are committed.
LOCK TABLE public.listening_history IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE IF NOT EXISTS public.public_play_events (
  event_id uuid PRIMARY KEY,
  song_id bigint NOT NULL REFERENCES public.songs(song_id) ON DELETE CASCADE,
  played_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_public_play_events_played_song
  ON public.public_play_events (played_at, song_id);

-- Preserve counts for events already recorded before this migration.
INSERT INTO public.public_play_events (event_id, song_id, played_at)
SELECT event_id, song_id, COALESCE(played_at, now())
FROM public.listening_history
WHERE event_id IS NOT NULL AND song_id IS NOT NULL
ON CONFLICT (event_id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.capture_public_play_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.public_play_events (event_id, song_id, played_at)
  VALUES (NEW.event_id, NEW.song_id, COALESCE(NEW.played_at, now()))
  ON CONFLICT (event_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER listening_history_capture_public_play
AFTER INSERT ON public.listening_history
FOR EACH ROW EXECUTE FUNCTION public.capture_public_play_event();

ALTER TABLE public.public_play_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_play_events FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.public_play_events TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
