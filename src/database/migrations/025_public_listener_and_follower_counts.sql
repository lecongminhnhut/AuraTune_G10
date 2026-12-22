-- Preserve public play events and listener identity independently from personal history.
-- The listener id is only readable by the backend service role; APIs expose aggregate counts.
BEGIN;

ALTER TABLE public.public_play_events
  ADD COLUMN IF NOT EXISTS listener_id text;

-- Recover identities for events whose personal history rows still exist at rollout.
UPDATE public.public_play_events e
SET listener_id = h.user_id
FROM public.listening_history h
WHERE h.event_id = e.event_id AND e.listener_id IS NULL;

CREATE INDEX IF NOT EXISTS idx_public_play_events_listener_song_played
  ON public.public_play_events (listener_id, song_id, played_at);

CREATE OR REPLACE FUNCTION public.capture_public_play_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.public_play_events (event_id, song_id, played_at, listener_id)
  VALUES (NEW.event_id, NEW.song_id, COALESCE(NEW.played_at, now()), NEW.user_id)
  ON CONFLICT (event_id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Append follower_count to the existing backend-only public projection.
CREATE OR REPLACE VIEW public.artist_profile_public WITH (security_barrier = true) AS
SELECT a.artist_id::text AS id, a.name, a.image_url, a.biography,
  (SELECT count(*)::text FROM public.user_follows_artist f WHERE f.artist_id = a.artist_id) AS follower_count
FROM public.artists AS a
LEFT JOIN public.users AS u ON u.user_id = a.user_id
WHERE a.artist_visibility = 'public'
  AND (a.user_id IS NULL OR u.is_banned = false);

COMMIT;
NOTIFY pgrst, 'reload schema';
