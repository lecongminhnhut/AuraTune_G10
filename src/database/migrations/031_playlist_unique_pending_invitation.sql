BEGIN;

-- Clean up any pre-existing duplicate pending invitations per (playlist_id, invited_user_id),
-- keeping the newest invitation active and revoking older duplicates.
WITH ranked AS (
  SELECT invitation_id,
         row_number() OVER (
           PARTITION BY playlist_id, invited_user_id
           ORDER BY created_at DESC, invitation_id DESC
         ) AS rn
  FROM public.playlist_invitations
  WHERE status = 'pending' AND invited_user_id IS NOT NULL
)
UPDATE public.playlist_invitations
SET status = 'revoked'
WHERE invitation_id IN (SELECT invitation_id FROM ranked WHERE rn > 1);

-- Enforce at most one pending direct invitation per recipient per playlist at the DB level.
CREATE UNIQUE INDEX IF NOT EXISTS idx_playlist_invitations_one_pending
  ON public.playlist_invitations (playlist_id, invited_user_id)
  WHERE status = 'pending' AND invited_user_id IS NOT NULL;

-- Atomically lock the playlist, revoke expired pending invites for the recipient,
-- reject existing collaborators or active pending invites, and insert the new invitation.
CREATE OR REPLACE FUNCTION public.create_playlist_invitation(
  p_playlist_id bigint,
  p_invited_by text,
  p_invited_user_id text,
  p_invited_email text,
  p_invite_token text,
  p_token_hash text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  v_playlist public.playlists%ROWTYPE;
  v_invitation_id uuid;
BEGIN
  -- Lock playlist first, matching respond_to_playlist_invitation and set_playlist_collaboration lock order.
  SELECT * INTO v_playlist FROM public.playlists
    WHERE playlist_id = p_playlist_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN '{"error":"not_found"}'::jsonb;
  END IF;
  IF v_playlist.user_id_creator <> p_invited_by THEN
    RETURN '{"error":"forbidden"}'::jsonb;
  END IF;
  IF NOT v_playlist.is_collaborative THEN
    RETURN '{"error":"not_collaborative"}'::jsonb;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.playlist_shared_users
      WHERE playlist_id = p_playlist_id AND shared_with_user_id = p_invited_user_id
  ) THEN
    RETURN '{"error":"already_collaborator"}'::jsonb;
  END IF;

  -- Expire stale pending rows for this user so a fresh invite can replace them cleanly.
  UPDATE public.playlist_invitations
    SET status = 'revoked'
    WHERE playlist_id = p_playlist_id
      AND invited_user_id = p_invited_user_id
      AND status = 'pending'
      AND expires_at <= now();

  IF EXISTS (
    SELECT 1 FROM public.playlist_invitations
      WHERE playlist_id = p_playlist_id
        AND invited_user_id = p_invited_user_id
        AND status = 'pending'
        AND expires_at > now()
  ) THEN
    RETURN '{"error":"already_invited"}'::jsonb;
  END IF;

  INSERT INTO public.playlist_invitations (
    playlist_id, invited_by, invited_user_id, invited_email, invite_token, token_hash
  ) VALUES (
    p_playlist_id, p_invited_by, p_invited_user_id, p_invited_email, p_invite_token, p_token_hash
  )
  RETURNING invitation_id INTO v_invitation_id;

  RETURN jsonb_build_object('invitation_id', v_invitation_id);
EXCEPTION WHEN unique_violation THEN
  RETURN '{"error":"already_invited"}'::jsonb;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_playlist_invitation(bigint, text, text, text, text, text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_playlist_invitation(bigint, text, text, text, text, text) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
