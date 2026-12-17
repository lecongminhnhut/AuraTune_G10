BEGIN;
CREATE TABLE IF NOT EXISTS public.playlist_invitations (
  invitation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  playlist_id bigint NOT NULL REFERENCES public.playlists(playlist_id) ON DELETE CASCADE,
  invited_by text NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  invited_user_id text REFERENCES public.users(user_id) ON DELETE CASCADE,
  invited_email text,
  token_hash text NOT NULL UNIQUE,
  invite_token text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined','revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  CHECK (invited_user_id IS NOT NULL OR invited_email IS NULL)
);
CREATE INDEX IF NOT EXISTS idx_playlist_invitations_recipient ON public.playlist_invitations(invited_user_id, status, created_at DESC);
ALTER TABLE public.playlist_invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.playlist_invitations FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.playlist_invitations TO service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
