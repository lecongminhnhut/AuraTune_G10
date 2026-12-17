-- Give every playback event a stable identity so retried record requests do
-- not create duplicate rows. Existing events receive independent identities.
BEGIN;

ALTER TABLE public.listening_history ADD COLUMN IF NOT EXISTS event_id uuid;
UPDATE public.listening_history SET event_id = gen_random_uuid() WHERE event_id IS NULL;
ALTER TABLE public.listening_history ALTER COLUMN event_id SET DEFAULT gen_random_uuid();
ALTER TABLE public.listening_history ALTER COLUMN event_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_listening_history_user_event
  ON public.listening_history (user_id, event_id);

COMMIT;

NOTIFY pgrst, 'reload schema';
