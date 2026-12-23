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

-- A reorder from the If-Match workflow carries only the songs the listener can see. Merge it
-- into the full order inside the same revision-checked transaction: hidden songs keep their
-- slots and the visible songs fill the remaining slots in the requested order.
CREATE OR REPLACE FUNCTION public.playlist_merge_visible_order(p_current bigint[], p_visible bigint[])
RETURNS bigint[] LANGUAGE plpgsql IMMUTABLE SET search_path = pg_catalog, public AS $merge$
DECLARE
  merged bigint[] := '{}';
  next_visible integer := 1;
  song bigint;
BEGIN
  IF NOT coalesce(p_visible, '{}') <@ coalesce(p_current, '{}') THEN
    RAISE EXCEPTION 'Song membership changed' USING ERRCODE = 'WT412';
  END IF;
  FOREACH song IN ARRAY coalesce(p_current, '{}') LOOP
    IF song = ANY(p_visible) THEN
      merged := merged || p_visible[next_visible];
      next_visible := next_visible + 1;
    ELSE
      merged := merged || song;
    END IF;
  END LOOP;
  RETURN merged;
END;
$merge$;
REVOKE ALL ON FUNCTION public.playlist_merge_visible_order(bigint[], bigint[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.playlist_merge_visible_order(bigint[], bigint[]) TO service_role;

-- Same as migration 012 except for the reorder branch, which now merges the visible order.
CREATE OR REPLACE FUNCTION public.playlist_workflow_access(
  p_actor text, p_session text, p_device text, p_playlist text, p_action text,
  p_expected text, p_args jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  target public.playlists%ROWTYPE;
  target_id bigint;
  owner boolean;
  editor boolean;
  current_ids bigint[];
  desired_ids bigint[];
  requested_ids bigint[];
  song bigint;
  anchor bigint;
  position_in_order integer;
  item_index integer;
  next_order integer;
  placements jsonb := p_args -> 'placements';
  entry jsonb;
BEGIN
  PERFORM public.playlist_workflow_check_session(p_actor, p_session, p_device);
  IF p_playlist IS NULL OR p_playlist !~ '^[0-9]{1,18}$' THEN
    RAISE EXCEPTION 'Playlist unavailable' USING ERRCODE = 'WT404';
  END IF;
  target_id := p_playlist::bigint;
  SELECT * INTO target FROM public.playlists WHERE playlist_id = target_id FOR UPDATE;
  IF NOT FOUND OR target.is_official THEN RAISE EXCEPTION 'Playlist unavailable' USING ERRCODE = 'WT404'; END IF;
  owner := target.user_id_creator = p_actor;
  editor := owner OR EXISTS (SELECT 1 FROM public.playlist_shared_users
    WHERE playlist_id = target_id AND shared_with_user_id = p_actor);
  IF target.status <> 'Public' AND NOT editor THEN RAISE EXCEPTION 'Playlist unavailable' USING ERRCODE = 'WT404'; END IF;

  SELECT coalesce(array_agg(song_id ORDER BY sort_order), '{}'::bigint[]), coalesce(max(sort_order) + 1, 0)
    INTO current_ids, next_order FROM public.playlist_songs WHERE playlist_id = target_id;
  IF p_action = 'inspect' THEN
    RETURN jsonb_build_object('revision', target.workflow_revision::text, 'count', cardinality(current_ids),
      'canEdit', editor, 'isOwner', owner);
  END IF;
  IF p_action NOT IN ('edit', 'delete', 'add', 'remove', 'reorder') OR p_action IS NULL THEN
    RAISE EXCEPTION 'Unsupported playlist operation' USING ERRCODE = 'WT422';
  END IF;
  IF NOT editor OR (p_action IN ('edit', 'delete') AND NOT owner) THEN
    RAISE EXCEPTION 'Playlist edit unavailable' USING ERRCODE = 'WT403';
  END IF;
  IF p_expected IS DISTINCT FROM target.workflow_revision::text THEN
    RAISE EXCEPTION 'Playlist changed since it was read' USING ERRCODE = 'WT412';
  END IF;

  IF p_action = 'delete' THEN
    DELETE FROM public.playlist_bookmarks WHERE playlist_id = target_id;
    DELETE FROM public.playlist_shared_users WHERE playlist_id = target_id;
    DELETE FROM public.playlist_songs WHERE playlist_id = target_id;
    DELETE FROM public.playlists WHERE playlist_id = target_id;
    RETURN jsonb_build_object('id', p_playlist, 'deleted', true);
  END IF;

  IF p_action = 'edit' THEN
    IF (p_args ? 'title' AND (p_args->>'title' IS NULL OR char_length(btrim(p_args->>'title')) NOT BETWEEN 1 AND 80))
        OR (p_args ? 'description' AND (p_args->>'description' IS NULL OR char_length(p_args->>'description') > 300))
        OR (p_args ? 'status' AND (p_args->>'status' IS NULL OR p_args->>'status' NOT IN ('Public', 'Private'))) THEN
      RAISE EXCEPTION 'Invalid playlist metadata' USING ERRCODE = 'WT422';
    END IF;
    IF p_args ? 'title' THEN UPDATE public.playlists SET name = btrim(p_args->>'title') WHERE playlist_id = target_id; END IF;
    IF p_args ? 'description' THEN UPDATE public.playlists SET description = btrim(p_args->>'description') WHERE playlist_id = target_id; END IF;
    IF p_args->>'status' = 'Public' THEN UPDATE public.playlists SET status = 'Public' WHERE playlist_id = target_id;
    ELSIF p_args->>'status' = 'Private' THEN UPDATE public.playlists SET status = 'Private' WHERE playlist_id = target_id; END IF;
  ELSIF p_action = 'remove' THEN
    IF jsonb_typeof(p_args->'songIds') IS DISTINCT FROM 'array'
        OR jsonb_array_length(p_args->'songIds') NOT BETWEEN 1 AND 100
        OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(p_args->'songIds') item(id)
                   WHERE id IS NULL OR id !~ '^[0-9]{1,18}$') THEN
      RAISE EXCEPTION 'Invalid song IDs' USING ERRCODE = 'WT422';
    END IF;
    requested_ids := ARRAY(SELECT id::bigint FROM jsonb_array_elements_text(p_args->'songIds') item(id));
    IF NOT requested_ids <@ current_ids THEN RAISE EXCEPTION 'Song membership changed' USING ERRCODE = 'WT412'; END IF;
    DELETE FROM public.playlist_songs WHERE playlist_id = target_id AND song_id = ANY(requested_ids);
  ELSE
    IF jsonb_typeof(p_args->'songIds') IS DISTINCT FROM 'array'
        OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(p_args->'songIds') AS item(id)
                   WHERE id IS NULL OR id !~ '^[0-9]{1,18}$') THEN
      RAISE EXCEPTION 'Invalid song IDs' USING ERRCODE = 'WT422';
    END IF;
    requested_ids := ARRAY(SELECT id::bigint FROM jsonb_array_elements_text(p_args->'songIds') AS item(id));
    IF (SELECT count(DISTINCT id) FROM unnest(requested_ids) AS list(id)) <> cardinality(requested_ids) THEN
      RAISE EXCEPTION 'Duplicate song IDs' USING ERRCODE = 'WT422';
    END IF;

    IF p_action = 'reorder' THEN
      -- The client only knows the songs it can show. Keep hidden songs in their slots.
      PERFORM public.reorder_playlist_songs(target_id, public.playlist_merge_visible_order(current_ids, requested_ids));
    ELSE
      IF cardinality(requested_ids) NOT BETWEEN 1 AND 100 OR (placements IS NOT NULL AND (
          jsonb_typeof(placements) IS DISTINCT FROM 'array' OR jsonb_array_length(placements) <> cardinality(requested_ids))) THEN
        RAISE EXCEPTION 'Invalid playlist additions' USING ERRCODE = 'WT422';
      END IF;
      desired_ids := current_ids;
      FOR item_index IN 1..cardinality(requested_ids) LOOP
        song := requested_ids[item_index];
        IF song = ANY(current_ids) THEN
          IF placements IS NULL THEN CONTINUE; END IF;
          RAISE EXCEPTION 'Placement song already exists' USING ERRCODE = 'WT422';
        END IF;
        PERFORM 1 FROM public.songs s WHERE s.song_id = song AND to_jsonb(s)->>'deleted_at' IS NULL
          AND coalesce((to_jsonb(s)->>'is_active')::boolean, coalesce(to_jsonb(s)->>'status', 'active') = 'active')
          FOR SHARE;
        IF NOT FOUND THEN RAISE EXCEPTION 'Song unavailable' USING ERRCODE = 'WT422'; END IF;

        anchor := NULL;
        IF placements IS NOT NULL THEN
          entry := placements -> (item_index - 1);
          IF jsonb_typeof(entry) IS DISTINCT FROM 'object' OR entry->>'songId' IS DISTINCT FROM song::text
              OR NOT (entry ? 'beforeSongId') OR (entry->>'beforeSongId' IS NOT NULL AND entry->>'beforeSongId' !~ '^[0-9]{1,18}$') THEN
            RAISE EXCEPTION 'Invalid placement' USING ERRCODE = 'WT422';
          END IF;
          anchor := (entry->>'beforeSongId')::bigint;
          IF anchor IS NOT NULL THEN
            PERFORM 1 FROM public.songs s WHERE s.song_id = anchor AND anchor = ANY(current_ids)
              AND to_jsonb(s)->>'deleted_at' IS NULL
              AND coalesce((to_jsonb(s)->>'is_active')::boolean, coalesce(to_jsonb(s)->>'status', 'active') = 'active')
              FOR SHARE;
            IF NOT FOUND THEN RAISE EXCEPTION 'Placement anchor unavailable' USING ERRCODE = 'WT422'; END IF;
          END IF;
        END IF;
        position_in_order := array_position(desired_ids, anchor);
        IF position_in_order IS NULL THEN
          desired_ids := array_append(desired_ids, song);
        ELSE
          desired_ids := desired_ids[:position_in_order - 1] || ARRAY[song] || desired_ids[position_in_order:];
        END IF;
        INSERT INTO public.playlist_songs (playlist_id, song_id, sort_order, added_by_user_id)
          VALUES (target_id, song, next_order, p_actor);
        next_order := next_order + 1;
      END LOOP;
      IF placements IS NOT NULL THEN PERFORM public.reorder_playlist_songs(target_id, desired_ids); END IF;
    END IF;
  END IF;
  UPDATE public.playlists SET updated_at = now() WHERE playlist_id = target_id;
  RETURN jsonb_build_object('id', p_playlist);
END;
$$;

REVOKE ALL ON FUNCTION public.playlist_workflow_access(text, text, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.playlist_workflow_access(text, text, text, text, text, text, jsonb) TO service_role;

COMMIT;
NOTIFY pgrst, 'reload schema';
