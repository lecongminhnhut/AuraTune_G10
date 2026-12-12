-- Feature 093: metadata-only update. Apply only after independent rollout review.
BEGIN;
CREATE FUNCTION public.artist_studio_update_metadata(p_user_id text,p_session_id text,p_device text,p_song_id bigint,p_patch jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE artist bigint; target public.songs%ROWTYPE; v_album_id bigint; k text;
BEGIN
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF (SELECT role FROM public.users WHERE user_id=p_user_id) IS DISTINCT FROM 'artist' THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  SELECT artist_id INTO artist FROM public.artists WHERE user_id=p_user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  IF jsonb_typeof(p_patch) IS DISTINCT FROM 'object' OR p_patch='{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END IF;
  FOR k IN SELECT jsonb_object_keys(p_patch) LOOP
    IF k NOT IN ('title','albumId','genre','durationSeconds') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END IF;
  END LOOP;
  SELECT * INTO target FROM public.songs WHERE song_id=p_song_id FOR UPDATE;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF target.song_id IS NULL OR target.management_artist_id IS DISTINCT FROM artist OR target.deleted_at IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Not found'; END IF;
  IF p_patch ? 'title' AND (jsonb_typeof(p_patch->'title') IS DISTINCT FROM 'string' OR length(btrim(p_patch->>'title')) NOT BETWEEN 1 AND 200) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END IF;
  IF p_patch ? 'genre' AND (jsonb_typeof(p_patch->'genre') IS DISTINCT FROM 'string' OR p_patch->>'genre' NOT IN ('vpop','indie','rnb','lofi','ballad','chill')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END IF;
  IF p_patch ? 'durationSeconds' AND (jsonb_typeof(p_patch->'durationSeconds') IS DISTINCT FROM 'number' OR (p_patch->>'durationSeconds') !~ '^(0|[1-9][0-9]{0,3})$' OR (p_patch->>'durationSeconds')::integer > 5999) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END IF;
  IF p_patch ? 'albumId' AND p_patch->'albumId' <> 'null'::jsonb THEN
    IF jsonb_typeof(p_patch->'albumId') IS DISTINCT FROM 'string' OR (p_patch->>'albumId') !~ '^[1-9][0-9]{0,18}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END IF;
    BEGIN v_album_id:=(p_patch->>'albumId')::bigint; EXCEPTION WHEN numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END;
    PERFORM 1 FROM public.albums WHERE albums.album_id=v_album_id AND artist_id=artist FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Not found'; END IF;
  END IF;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  UPDATE public.songs SET title=CASE WHEN p_patch ? 'title' THEN btrim(p_patch->>'title') ELSE title END,
    album_id=CASE WHEN p_patch ? 'albumId' THEN v_album_id ELSE target.album_id END,
    genre=CASE WHEN p_patch ? 'genre' THEN p_patch->>'genre' ELSE genre END,
    duration=CASE WHEN p_patch ? 'durationSeconds' THEN (p_patch->>'durationSeconds')::integer ELSE duration END
  WHERE song_id=p_song_id;
END $body$;
REVOKE ALL ON FUNCTION public.artist_studio_update_metadata(text,text,text,bigint,jsonb) FROM PUBLIC;
CREATE FUNCTION public.artist_studio_albums(p_user_id text,p_session_id text,p_device text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE artist bigint; result jsonb;
BEGIN
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF (SELECT role FROM public.users WHERE user_id=p_user_id) IS DISTINCT FROM 'artist' THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  SELECT artist_id INTO artist FROM public.artists WHERE user_id=p_user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  SELECT jsonb_build_object('artistId',artist::text,'complete',true,'albums',COALESCE(jsonb_agg(jsonb_build_object('id',a.album_id::text,'title',a.title) ORDER BY a.album_id),'[]'::jsonb)) INTO result FROM public.albums a WHERE a.artist_id=artist;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  RETURN result;
END $body$;
REVOKE ALL ON FUNCTION public.artist_studio_albums(text,text,text) FROM PUBLIC;
DO $permissions$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_studio_update_metadata(text,text,text,bigint,jsonb) FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_studio_albums(text,text,text) FROM %I',role_name);
    END IF;
  END LOOP;
END $permissions$;
DO $grant$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN GRANT EXECUTE ON FUNCTION public.artist_studio_update_metadata(text,text,text,bigint,jsonb) TO service_role; END IF; END $grant$;
DO $grant$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN GRANT EXECUTE ON FUNCTION public.artist_studio_albums(text,text,text) TO service_role; END IF; END $grant$;
COMMIT;
