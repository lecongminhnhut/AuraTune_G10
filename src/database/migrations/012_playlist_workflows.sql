-- Group 060 restricted workflow writes on the bigint playlist schema.
-- Apply after 008 and 009. Existing REST callers continue to use their routes.
BEGIN;

ALTER TABLE public.playlists ADD COLUMN IF NOT EXISTS workflow_revision bigint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.playlist_creation_receipts (
  owner_id text NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  operation_key text NOT NULL,
  session_id text NOT NULL,
  fingerprint text NOT NULL,
  playlist_id bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  PRIMARY KEY (owner_id, operation_key)
);
CREATE INDEX IF NOT EXISTS playlist_creation_receipts_playlist_idx ON public.playlist_creation_receipts (playlist_id);
ALTER TABLE public.playlist_creation_receipts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.playlist_creation_receipts FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.playlist_creation_receipts TO service_role;

CREATE OR REPLACE FUNCTION public.playlist_workflow_check_session(p_actor text, p_session text, p_device text)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  PERFORM 1 FROM public.user_sessions s JOIN public.users u ON u.id = s.user_id
  WHERE s.session_id = p_session AND s.user_id = p_actor
    AND NOT s.is_revoked AND NOT u.is_banned
    AND clock_timestamp() < s.expires_at AND clock_timestamp() < s.inactive_at
    AND (s.device_info IS NULL OR s.device_info = p_device)
  FOR SHARE OF s, u;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invalid listener session' USING ERRCODE = 'WT401'; END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.playlist_workflow_create(
  p_actor text, p_session text, p_device text, p_key text, p_title text, p_description text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE
  title text := btrim(p_title);
  description text := btrim(coalesce(p_description, ''));
  fingerprint_value text;
  receipt public.playlist_creation_receipts%ROWTYPE;
  created_id bigint;
BEGIN
  PERFORM public.playlist_workflow_check_session(p_actor, p_session, p_device);
  IF p_key IS NULL OR p_key !~ '^[A-Za-z0-9:_-]{1,240}$' OR title IS NULL
      OR char_length(title) NOT BETWEEN 1 AND 80 OR char_length(description) > 300 THEN
    RAISE EXCEPTION 'Invalid private playlist input or operation key' USING ERRCODE = 'WT422';
  END IF;

  fingerprint_value := encode(sha256(convert_to(jsonb_build_array(title, description, 'Private')::text, 'UTF8')), 'hex');
  PERFORM pg_advisory_xact_lock(hashtextextended(p_actor || ':' || p_key, 0));
  SELECT * INTO receipt FROM public.playlist_creation_receipts
    WHERE owner_id = p_actor AND operation_key = p_key;
  IF FOUND THEN
    IF receipt.session_id <> p_session THEN
      RAISE EXCEPTION 'Receipt is unavailable in this session' USING ERRCODE = 'WT404';
    END IF;
    IF receipt.fingerprint <> fingerprint_value THEN
      RAISE EXCEPTION 'Operation key already used for different input' USING ERRCODE = 'WT409';
    END IF;
    IF receipt.deleted_at IS NOT NULL THEN
      RAISE EXCEPTION 'Created playlist was deleted' USING ERRCODE = 'WT410';
    END IF;
    RETURN jsonb_build_object('id', receipt.playlist_id::text);
  END IF;

  INSERT INTO public.playlists (user_id_creator, name, description, status, is_official, is_collaborative)
    VALUES (p_actor, title, description, 'Private', false, false) RETURNING playlist_id INTO created_id;
  INSERT INTO public.playlist_creation_receipts (owner_id, operation_key, session_id, fingerprint, playlist_id)
    VALUES (p_actor, p_key, p_session, fingerprint_value, created_id);
  RETURN jsonb_build_object('id', created_id::text);
END;
$$;

CREATE OR REPLACE FUNCTION public.playlist_workflow_receipt(p_actor text, p_session text, p_device text, p_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
DECLARE receipt public.playlist_creation_receipts%ROWTYPE;
BEGIN
  PERFORM public.playlist_workflow_check_session(p_actor, p_session, p_device);
  SELECT * INTO receipt FROM public.playlist_creation_receipts WHERE owner_id = p_actor AND operation_key = p_key;
  IF NOT FOUND THEN RETURN jsonb_build_object('status', 'unrecorded'); END IF;
  IF receipt.session_id <> p_session THEN RAISE EXCEPTION 'Receipt unavailable' USING ERRCODE = 'WT404'; END IF;
  IF receipt.deleted_at IS NOT NULL THEN RETURN jsonb_build_object('status', 'deleted'); END IF;
  RETURN jsonb_build_object('status', 'created', 'id', receipt.playlist_id::text);
END;
$$;

CREATE OR REPLACE FUNCTION public.playlist_workflow_revision()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  NEW.workflow_revision := OLD.workflow_revision + 1;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS playlist_workflow_revision ON public.playlists;
CREATE TRIGGER playlist_workflow_revision BEFORE UPDATE ON public.playlists
  FOR EACH ROW EXECUTE FUNCTION public.playlist_workflow_revision();

CREATE OR REPLACE FUNCTION public.playlist_workflow_membership_revision()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP <> 'INSERT' THEN
    UPDATE public.playlists SET workflow_revision = workflow_revision WHERE playlist_id = OLD.playlist_id;
  END IF;
  IF TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.playlist_id <> OLD.playlist_id) THEN
    UPDATE public.playlists SET workflow_revision = workflow_revision WHERE playlist_id = NEW.playlist_id;
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS playlist_workflow_track_revision ON public.playlist_songs;
CREATE TRIGGER playlist_workflow_track_revision AFTER INSERT OR UPDATE OR DELETE ON public.playlist_songs
  FOR EACH ROW EXECUTE FUNCTION public.playlist_workflow_membership_revision();
DROP TRIGGER IF EXISTS playlist_workflow_access_revision ON public.playlist_shared_users;
CREATE TRIGGER playlist_workflow_access_revision AFTER INSERT OR UPDATE OR DELETE ON public.playlist_shared_users
  FOR EACH ROW EXECUTE FUNCTION public.playlist_workflow_membership_revision();

CREATE OR REPLACE FUNCTION public.playlist_workflow_tombstone()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public AS $$
BEGIN
  UPDATE public.playlist_creation_receipts SET deleted_at = now()
    WHERE playlist_id = OLD.playlist_id AND owner_id = OLD.user_id_creator AND deleted_at IS NULL;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS playlist_workflow_tombstone ON public.playlists;
CREATE TRIGGER playlist_workflow_tombstone AFTER DELETE ON public.playlists
  FOR EACH ROW EXECUTE FUNCTION public.playlist_workflow_tombstone();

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
      PERFORM public.reorder_playlist_songs(target_id, requested_ids);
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

REVOKE ALL ON FUNCTION public.playlist_workflow_check_session(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.playlist_workflow_create(text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.playlist_workflow_receipt(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.playlist_workflow_access(text, text, text, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.playlist_workflow_check_session(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.playlist_workflow_create(text, text, text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.playlist_workflow_receipt(text, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.playlist_workflow_access(text, text, text, text, text, text, jsonb) TO service_role;

COMMIT;
