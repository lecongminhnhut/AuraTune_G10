BEGIN;

-- Keep idempotency keys after a listener deletes a history row.
CREATE TABLE IF NOT EXISTS public.listening_history_event_keys (
  user_id text NOT NULL REFERENCES public.users(user_id) ON DELETE CASCADE,
  event_id uuid NOT NULL,
  PRIMARY KEY (user_id, event_id)
);
ALTER TABLE public.listening_history_event_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.listening_history_event_keys FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.listening_history_event_keys TO service_role;
INSERT INTO public.listening_history_event_keys (user_id, event_id)
SELECT user_id, event_id FROM public.listening_history WHERE event_id IS NOT NULL
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.record_listening_history_event(
  p_user_id text, p_song_id bigint, p_duration_listened integer,
  p_played_at timestamptz, p_event_id uuid
) RETURNS SETOF public.listening_history
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  v_inserted integer;
BEGIN
  INSERT INTO public.listening_history_event_keys (user_id, event_id)
  VALUES (p_user_id, p_event_id) ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_inserted = ROW_COUNT;
  IF v_inserted = 0 THEN
    RETURN QUERY SELECT * FROM public.listening_history
      WHERE user_id = p_user_id AND event_id = p_event_id;
    RETURN;
  END IF;
  RETURN QUERY INSERT INTO public.listening_history
    (user_id, song_id, duration_listened, played_at, event_id)
    VALUES (p_user_id, p_song_id, p_duration_listened, p_played_at, p_event_id)
    RETURNING *;
END;
$function$;
REVOKE ALL ON FUNCTION public.record_listening_history_event(text, bigint, integer, timestamptz, uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_listening_history_event(text, bigint, integer, timestamptz, uuid) TO service_role;

-- Serialize invitation responses with collaboration toggles, and commit both state changes together.
CREATE OR REPLACE FUNCTION public.respond_to_playlist_invitation(
  p_token_hash text, p_user_id text, p_accept boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE
  v_invite public.playlist_invitations%ROWTYPE;
  v_playlist public.playlists%ROWTYPE;
  v_playlist_id bigint;
BEGIN
  SELECT playlist_id INTO v_playlist_id FROM public.playlist_invitations
    WHERE token_hash = p_token_hash;
  IF NOT FOUND THEN
    RETURN '{"error":"invalid"}'::jsonb;
  END IF;
  -- Lock playlist before invitation, matching set_playlist_collaboration lock order.
  SELECT * INTO v_playlist FROM public.playlists
    WHERE playlist_id = v_playlist_id FOR UPDATE;
  IF NOT FOUND OR NOT v_playlist.is_collaborative THEN
    RETURN '{"error":"invalid"}'::jsonb;
  END IF;
  SELECT * INTO v_invite FROM public.playlist_invitations
    WHERE token_hash = p_token_hash FOR UPDATE;
  IF NOT FOUND OR v_invite.status <> 'pending' OR v_invite.expires_at <= now() THEN
    RETURN '{"error":"invalid"}'::jsonb;
  END IF;
  IF v_invite.invited_user_id IS NOT NULL AND v_invite.invited_user_id <> p_user_id THEN
    RETURN '{"error":"forbidden"}'::jsonb;
  END IF;
  UPDATE public.playlist_invitations
    SET invited_user_id = p_user_id,
        status = CASE WHEN p_accept THEN 'accepted' ELSE 'declined' END
    WHERE invitation_id = v_invite.invitation_id AND status = 'pending';
  IF NOT FOUND THEN
    RETURN '{"error":"invalid"}'::jsonb;
  END IF;
  IF p_accept THEN
    INSERT INTO public.playlist_shared_users (playlist_id, shared_with_user_id)
    VALUES (v_invite.playlist_id, p_user_id) ON CONFLICT DO NOTHING;
  END IF;
  RETURN jsonb_build_object('accepted', p_accept, 'playlist_id', v_invite.playlist_id);
END;
$function$;
REVOKE ALL ON FUNCTION public.respond_to_playlist_invitation(text, text, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.respond_to_playlist_invitation(text, text, boolean) TO service_role;

CREATE OR REPLACE FUNCTION public.set_playlist_collaboration(p_playlist_id bigint, p_enabled boolean)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $function$
BEGIN
  -- FR-065-10: collaborative playlists are public by default (same rule as migration 012);
  -- turning collaboration off keeps the current visibility.
  UPDATE public.playlists
    SET is_collaborative = p_enabled,
        status = CASE WHEN p_enabled THEN 'Public' ELSE status END,
        updated_at = now()
    WHERE playlist_id = p_playlist_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Playlist not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT p_enabled THEN
    DELETE FROM public.playlist_shared_users WHERE playlist_id = p_playlist_id;
    UPDATE public.playlist_invitations SET status = 'revoked'
      WHERE playlist_id = p_playlist_id AND status = 'pending';
  END IF;
END;
$function$;
REVOKE ALL ON FUNCTION public.set_playlist_collaboration(bigint, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_playlist_collaboration(bigint, boolean) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
