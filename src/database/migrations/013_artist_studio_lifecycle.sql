-- Feature 093 lifecycle. Requires 003 artist visibility, 004 public profile,
-- 005 follow/session authorization, and 006 Studio ownership columns.
-- Apply only with reviewed grants and controlled playback/discovery gates.
BEGIN;
CREATE FUNCTION public.artist_studio_lifecycle(p_user_id text,p_session_id text,p_device text,p_song_id bigint,p_action text,p_preference text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE artist bigint; target public.songs%ROWTYPE;
BEGIN
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF (SELECT role FROM public.users WHERE user_id=p_user_id) IS DISTINCT FROM 'artist' THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  SELECT artist_id INTO artist FROM public.artists WHERE user_id=p_user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  IF ((p_action='visibility' AND p_preference IN ('active','hidden')) OR (p_action='delete' AND p_preference IS NULL)) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid action'; END IF;
  SELECT * INTO target FROM public.songs WHERE song_id=p_song_id FOR UPDATE;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF target.song_id IS NULL OR target.management_artist_id IS DISTINCT FROM artist OR target.deleted_at IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Not found'; END IF;
  IF p_action='visibility' THEN
    UPDATE public.songs SET artist_preference=p_preference WHERE song_id=p_song_id;
  ELSE
    UPDATE public.songs SET deleted_at=clock_timestamp() WHERE song_id=p_song_id;
  END IF;
END $body$;
REVOKE ALL ON FUNCTION public.artist_studio_lifecycle(text,text,text,bigint,text,text) FROM PUBLIC;
DO $grant$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_studio_lifecycle(text,text,text,bigint,text,text) FROM %I',role_name);
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    GRANT EXECUTE ON FUNCTION public.artist_studio_lifecycle(text,text,text,bigint,text,text) TO service_role;
  END IF;
END $grant$;
COMMIT;
