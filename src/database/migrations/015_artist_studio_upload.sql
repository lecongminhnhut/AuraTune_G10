-- Feature 093 candidate. Requires 003-006, existing nullable songs.album_id,
-- and reviewed authenticated media delivery. Never infer legacy ownership.
BEGIN;
CREATE TABLE public.artist_upload_operations (
  operation_id uuid PRIMARY KEY,
  owner_user_id text NOT NULL REFERENCES public.users(user_id),
  artist_id bigint NOT NULL REFERENCES public.artists(artist_id),
  fingerprint text NOT NULL CHECK(fingerprint ~ '^[0-9a-f]{64}$'),
  provider_object_id text NOT NULL UNIQUE,
  worker_id uuid NOT NULL,
  fencing_version bigint NOT NULL DEFAULT 1 CHECK (fencing_version > 0),
  lease_expires_at timestamptz NOT NULL,
  song_id bigint UNIQUE REFERENCES public.songs(song_id),
  rights jsonb,
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((song_id IS NULL)=(rights IS NULL))
);
ALTER TABLE public.artist_upload_operations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.artist_upload_operations FROM PUBLIC;

CREATE FUNCTION public.artist_upload_actor(p_user_id text,p_session_id text,p_device text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a bigint;
BEGIN
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF (SELECT role FROM public.users WHERE user_id=p_user_id) IS DISTINCT FROM 'artist' THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  SELECT artist_id INTO a FROM public.artists WHERE user_id=p_user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  RETURN a;
END $body$;

CREATE FUNCTION public.artist_upload_reserve(p_user_id text,p_session_id text,p_device text,p_operation_id uuid,p_fingerprint text,p_album_id bigint,p_worker_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a bigint; o public.artist_upload_operations%ROWTYPE;
BEGIN
  a:=public.artist_upload_actor(p_user_id,p_session_id,p_device);
  IF p_operation_id IS NULL OR p_worker_id IS NULL OR p_fingerprint IS NULL OR p_fingerprint !~ '^[0-9a-f]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid operation'; END IF;
  IF p_album_id IS NOT NULL THEN PERFORM 1 FROM public.albums WHERE album_id=p_album_id AND artist_id=a FOR SHARE; IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Album unavailable'; END IF; END IF;
  INSERT INTO public.artist_upload_operations(operation_id,owner_user_id,artist_id,fingerprint,provider_object_id,worker_id,lease_expires_at)
    VALUES(p_operation_id,p_user_id,a,p_fingerprint,'auratune/managed/'||p_operation_id::text,p_worker_id,clock_timestamp()+interval '5 minutes') ON CONFLICT DO NOTHING;
  SELECT * INTO o FROM public.artist_upload_operations WHERE operation_id=p_operation_id FOR UPDATE;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF o.owner_user_id IS DISTINCT FROM p_user_id OR o.artist_id IS DISTINCT FROM a THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Operation unavailable'; END IF;
  IF o.fingerprint IS DISTINCT FROM p_fingerprint THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='Operation conflict'; END IF;
  IF o.song_id IS NOT NULL THEN RETURN jsonb_build_object('status','committed','songId',o.song_id::text); END IF;
  IF o.lease_expires_at <= clock_timestamp() THEN
    UPDATE public.artist_upload_operations SET worker_id=p_worker_id, fencing_version=fencing_version+1, lease_expires_at=clock_timestamp()+interval '5 minutes' WHERE operation_id=p_operation_id RETURNING * INTO o;
  ELSIF o.worker_id IS DISTINCT FROM p_worker_id THEN RETURN jsonb_build_object('status','busy'); END IF;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  RETURN jsonb_build_object('status','acquired','objectId',o.provider_object_id,'token',jsonb_build_object('worker',o.worker_id::text,'fence',o.fencing_version::text));
END $body$;

CREATE FUNCTION public.artist_upload_lookup(p_user_id text,p_session_id text,p_device text,p_operation_id uuid,p_fingerprint text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a bigint; o public.artist_upload_operations%ROWTYPE;
BEGIN
  a:=public.artist_upload_actor(p_user_id,p_session_id,p_device);
  SELECT * INTO o FROM public.artist_upload_operations WHERE operation_id=p_operation_id;
  IF o.owner_user_id IS DISTINCT FROM p_user_id OR o.artist_id IS DISTINCT FROM a OR o.fingerprint IS DISTINCT FROM p_fingerprint THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Operation unavailable'; END IF;
  RETURN jsonb_build_object('status',CASE WHEN o.song_id IS NULL THEN 'pending' ELSE 'committed' END,'songId',o.song_id::text);
END $body$;

CREATE FUNCTION public.artist_upload_finalize(p_user_id text,p_session_id text,p_device text,p_operation_id uuid,p_fingerprint text,p_worker_id uuid,p_fence bigint,p_declaration jsonb)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE a bigint; o public.artist_upload_operations%ROWTYPE; album bigint; song bigint; r jsonb;
BEGIN
  a:=public.artist_upload_actor(p_user_id,p_session_id,p_device);
  SELECT * INTO o FROM public.artist_upload_operations WHERE operation_id=p_operation_id FOR UPDATE;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF o.owner_user_id IS DISTINCT FROM p_user_id OR o.artist_id IS DISTINCT FROM a OR o.fingerprint IS DISTINCT FROM p_fingerprint THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Operation unavailable'; END IF;
  IF o.worker_id IS DISTINCT FROM p_worker_id OR o.fencing_version IS DISTINCT FROM p_fence THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='Operation unavailable'; END IF;
  IF o.song_id IS NOT NULL THEN RETURN o.song_id::text; END IF;
  IF o.lease_expires_at<=clock_timestamp() THEN RAISE EXCEPTION USING ERRCODE='P0409',MESSAGE='Operation unavailable'; END IF;
  r:=p_declaration->'rights';
  IF jsonb_typeof(p_declaration) IS DISTINCT FROM 'object' OR jsonb_typeof(p_declaration->'title') IS DISTINCT FROM 'string' OR btrim(p_declaration->>'title')='' OR jsonb_typeof(p_declaration->'genre') IS DISTINCT FROM 'string' OR p_declaration->>'genre' NOT IN ('vpop','indie','rnb','lofi','ballad','chill') OR jsonb_typeof(p_declaration->'durationSeconds') IS DISTINCT FROM 'number' OR (p_declaration->>'durationSeconds') !~ '^(0|[1-9][0-9]{0,3})$' OR (p_declaration->>'durationSeconds')::integer>5999 OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR r->'confirmed' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(r->'type') IS DISTINCT FROM 'string' OR r->>'type' NOT IN ('self_owned','licensed','open') OR jsonb_typeof(r->'attributionRequired') IS DISTINCT FROM 'boolean' OR (r->>'type' IN ('licensed','open') AND (jsonb_typeof(r->'source') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'permission') IS DISTINCT FROM 'string' OR NULLIF(btrim(r->>'source'),'') IS NULL OR NULLIF(btrim(r->>'permission'),'') IS NULL)) OR (r->'attributionRequired'='true'::jsonb AND (jsonb_typeof(r->'attribution') IS DISTINCT FROM 'string' OR NULLIF(btrim(r->>'attribution'),'') IS NULL)) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid metadata'; END IF;
  IF p_declaration->>'albumId' IS NOT NULL THEN
    BEGIN album:=(p_declaration->>'albumId')::bigint; EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid album'; END;
    PERFORM 1 FROM public.albums WHERE album_id=album AND artist_id=a FOR SHARE; IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Album unavailable'; END IF;
  END IF;
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  INSERT INTO public.songs(title,album_id,audio_url,duration,genre,management_artist_id,artist_preference)
    VALUES(btrim(p_declaration->>'title'),album,'managed:'||p_operation_id::text,(p_declaration->>'durationSeconds')::integer,p_declaration->>'genre',a,'hidden') RETURNING song_id INTO song;
  UPDATE public.artist_upload_operations SET song_id=song,rights=r WHERE operation_id=p_operation_id;
  RETURN song::text;
END $body$;

CREATE FUNCTION public.artist_upload_media_object(p_song_id bigint) RETURNS text LANGUAGE sql SECURITY DEFINER SET search_path='' AS $body$
  SELECT o.provider_object_id FROM public.artist_upload_operations o WHERE o.song_id=p_song_id
$body$;
REVOKE ALL ON FUNCTION public.artist_upload_actor(text,text,text),public.artist_upload_reserve(text,text,text,uuid,text,bigint,uuid),public.artist_upload_lookup(text,text,text,uuid,text),public.artist_upload_finalize(text,text,text,uuid,text,uuid,bigint,jsonb),public.artist_upload_media_object(bigint) FROM PUBLIC;
DO $permissions$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON public.artist_upload_operations FROM %I',r); END IF;
  END LOOP;
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_upload_actor(text,text,text),public.artist_upload_reserve(text,text,text,uuid,text,bigint,uuid),public.artist_upload_lookup(text,text,text,uuid,text),public.artist_upload_finalize(text,text,text,uuid,text,uuid,bigint,jsonb),public.artist_upload_media_object(bigint) FROM %I',r);
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN GRANT EXECUTE ON FUNCTION public.artist_upload_reserve(text,text,text,uuid,text,bigint,uuid),public.artist_upload_lookup(text,text,text,uuid,text),public.artist_upload_finalize(text,text,text,uuid,text,uuid,bigint,jsonb),public.artist_upload_media_object(bigint) TO service_role; END IF;
END $permissions$;
COMMIT;
