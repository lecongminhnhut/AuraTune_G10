-- UC-060-012 EX-02: one person has at most one open invitation to a playlist, also when two are sent at once.
-- Apply after 024_playlist_invitation_and_history_retry_fixes.sql. Invitation links have no recipient and stay unlimited.
BEGIN;
LOCK TABLE public.playlist_invitations IN SHARE ROW EXCLUSIVE MODE;

-- Close what would break the index: expired invitations, and all but the newest open one.
UPDATE public.playlist_invitations SET status = 'revoked'
  WHERE status = 'pending' AND invited_user_id IS NOT NULL AND expires_at <= now();
UPDATE public.playlist_invitations older SET status = 'revoked'
  FROM public.playlist_invitations newer
  WHERE older.status = 'pending' AND newer.status = 'pending'
    AND older.playlist_id = newer.playlist_id AND older.invited_user_id = newer.invited_user_id
    AND (older.created_at, older.invitation_id) < (newer.created_at, newer.invitation_id);

CREATE UNIQUE INDEX IF NOT EXISTS uq_playlist_invitations_one_pending
  ON public.playlist_invitations (playlist_id, invited_user_id)
  WHERE status = 'pending' AND invited_user_id IS NOT NULL;
COMMIT;
NOTIFY pgrst, 'reload schema';
