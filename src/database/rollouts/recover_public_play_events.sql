-- Run on databases that applied the original 022, preferably before applying 029.
-- Only events still in personal history can be recovered. Existing events and the
-- capture trigger stay in place. Reapplying this script inserts no duplicates.
BEGIN;

LOCK TABLE public.listening_history IN SHARE ROW EXCLUSIVE MODE;

DO $recover$
BEGIN
  IF EXISTS (
    SELECT FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'public_play_events' AND column_name = 'listener_id'
  ) THEN
    INSERT INTO public.public_play_events (event_id, song_id, played_at, listener_id)
    SELECT event_id, song_id, COALESCE(played_at, now()), user_id
    FROM public.listening_history
    WHERE event_id IS NOT NULL AND song_id IS NOT NULL
    ON CONFLICT (event_id) DO NOTHING;
  ELSE
    INSERT INTO public.public_play_events (event_id, song_id, played_at)
    SELECT event_id, song_id, COALESCE(played_at, now())
    FROM public.listening_history
    WHERE event_id IS NOT NULL AND song_id IS NOT NULL
    ON CONFLICT (event_id) DO NOTHING;
  END IF;
END;
$recover$;

COMMIT;
