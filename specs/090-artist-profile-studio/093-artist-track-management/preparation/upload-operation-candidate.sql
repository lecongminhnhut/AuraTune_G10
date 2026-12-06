-- TEST-ONLY / PROPOSED / NOT FOR SHARED DEPLOYMENT.
-- This table has NO application privileges and is not an authorized mutation API.
BEGIN;
CREATE TABLE public.artist_upload_operation_candidate (
  operation_id uuid PRIMARY KEY,
  owner_user_id text NOT NULL REFERENCES public.users(user_id),
  artist_id bigint NOT NULL REFERENCES public.artists(artist_id),
  request_fingerprint bytea NOT NULL CHECK(octet_length(request_fingerprint)=32),
  content_digest bytea CHECK(content_digest IS NULL OR octet_length(content_digest)=32),
  verified_bytes bigint CHECK(verified_bytes BETWEEN 1 AND 52428800),
  state text NOT NULL DEFAULT 'reserved' CHECK(state IN ('reserved','uploading','uploaded','committed','failed','cleanup_pending','cleaned')),
  provider_object_id text NOT NULL UNIQUE CHECK(length(provider_object_id) BETWEEN 1 AND 512),
  provider_resource_type text NOT NULL DEFAULT 'video' CHECK(provider_resource_type='video'),
  provider_delivery_type text NOT NULL DEFAULT 'authenticated' CHECK(provider_delivery_type='authenticated'),
  song_id bigint UNIQUE REFERENCES public.songs(song_id),
  lease_owner uuid,
  lease_expires_at timestamptz,
  fencing_version bigint NOT NULL DEFAULT 0 CHECK(fencing_version>=0),
  attempt_count integer NOT NULL DEFAULT 0 CHECK(attempt_count>=0),
  error_category text CHECK(error_category IS NULL OR error_category IN ('provider','validation','authorization','internal')),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((lease_owner IS NULL) = (lease_expires_at IS NULL)),
  CHECK ((state='committed') = (song_id IS NOT NULL)),
  CHECK (state NOT IN ('uploaded','committed') OR (content_digest IS NOT NULL AND verified_bytes IS NOT NULL))
);
CREATE INDEX artist_upload_candidate_recovery_idx ON public.artist_upload_operation_candidate(state,updated_at) WHERE state IN ('reserved','uploading','uploaded','cleanup_pending');
ALTER TABLE public.artist_upload_operation_candidate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.artist_upload_operation_candidate FROM PUBLIC;
DO $roles$ DECLARE r text; BEGIN FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN EXECUTE format('REVOKE ALL ON public.artist_upload_operation_candidate FROM %I',r); END IF; END LOOP; END $roles$;
-- Trigger enforces immutable identities and explicit lifecycle. It does not authorize actors,
-- fence workers, prove provider cleanup safety, or establish transaction outcome.
CREATE FUNCTION public.artist_upload_candidate_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $guard$
BEGIN
 IF TG_OP='DELETE' THEN RAISE EXCEPTION 'candidate operations cannot be deleted'; END IF;
 IF (NEW.operation_id,NEW.owner_user_id,NEW.artist_id,NEW.request_fingerprint,NEW.provider_object_id,NEW.provider_resource_type,NEW.provider_delivery_type,NEW.created_at) IS DISTINCT FROM (OLD.operation_id,OLD.owner_user_id,OLD.artist_id,OLD.request_fingerprint,OLD.provider_object_id,OLD.provider_resource_type,OLD.provider_delivery_type,OLD.created_at) THEN RAISE EXCEPTION 'immutable operation identity'; END IF;
 IF OLD.state='committed' THEN RAISE EXCEPTION 'committed operation immutable'; END IF;
 IF NEW.state IS DISTINCT FROM OLD.state AND NOT ((OLD.state='reserved' AND NEW.state IN ('uploading','failed')) OR (OLD.state='uploading' AND NEW.state IN ('uploaded','failed')) OR (OLD.state='uploaded' AND NEW.state IN ('committed','failed')) OR (OLD.state='failed' AND NEW.state='cleanup_pending') OR (OLD.state='cleanup_pending' AND NEW.state='cleaned')) THEN RAISE EXCEPTION 'invalid operation transition'; END IF;
 IF NEW.fencing_version<OLD.fencing_version OR NEW.attempt_count<OLD.attempt_count THEN RAISE EXCEPTION 'nonmonotonic fence'; END IF;
 NEW.updated_at=clock_timestamp(); RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION public.artist_upload_candidate_guard() FROM PUBLIC;
CREATE TRIGGER artist_upload_candidate_guard BEFORE UPDATE OR DELETE ON public.artist_upload_operation_candidate FOR EACH ROW EXECUTE FUNCTION public.artist_upload_candidate_guard();
COMMIT;

-- TEST-ONLY candidate primitives. No execution grants to application roles.
BEGIN;
CREATE FUNCTION public.studio_candidate_actor(p_user text,p_session text,p_device text)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a bigint; role_name text;
BEGIN
 PERFORM public.artist_follow_authorize(p_user,p_session,p_device);
 SELECT role INTO role_name FROM public.users WHERE user_id=p_user;
 IF role_name IS DISTINCT FROM 'artist' THEN RAISE EXCEPTION 'Studio unavailable'; END IF;
 SELECT artist_id INTO a FROM public.artists WHERE user_id=p_user FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Studio unavailable'; END IF;
 PERFORM public.artist_follow_authorize(p_user,p_session,p_device);
 RETURN a;
END $f$;
CREATE FUNCTION public.studio_candidate_reserve(p_user text,p_session text,p_device text,p_id uuid,p_fingerprint bytea,p_object text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a bigint; op public.artist_upload_operation_candidate%ROWTYPE;
BEGIN
 a:=public.studio_candidate_actor(p_user,p_session,p_device);
 INSERT INTO public.artist_upload_operation_candidate(operation_id,owner_user_id,artist_id,request_fingerprint,provider_object_id)
 VALUES(p_id,p_user,a,p_fingerprint,p_object) ON CONFLICT DO NOTHING;
 SELECT * INTO op FROM public.artist_upload_operation_candidate WHERE operation_id=p_id FOR UPDATE;
 PERFORM public.artist_follow_authorize(p_user,p_session,p_device);
 IF op.owner_user_id IS DISTINCT FROM p_user OR op.artist_id IS DISTINCT FROM a THEN RAISE EXCEPTION 'Operation unavailable'; END IF;
 IF op.request_fingerprint IS DISTINCT FROM p_fingerprint OR op.provider_object_id IS DISTINCT FROM p_object THEN RAISE EXCEPTION 'Operation conflict'; END IF;
 RETURN op.operation_id;
END $f$;
CREATE FUNCTION public.studio_candidate_lease(p_id uuid,p_worker uuid,p_seconds integer)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE token bigint;
BEGIN
 IF p_worker IS NULL OR p_seconds NOT BETWEEN 1 AND 300 THEN RAISE EXCEPTION 'Invalid lease'; END IF;
 UPDATE public.artist_upload_operation_candidate SET state='uploading',lease_owner=p_worker,lease_expires_at=clock_timestamp()+make_interval(secs=>p_seconds),fencing_version=fencing_version+1,attempt_count=attempt_count+1
 WHERE operation_id=p_id AND state IN ('reserved','uploading') AND (lease_owner IS NULL OR lease_expires_at<=clock_timestamp()) RETURNING fencing_version INTO token;
 IF NOT FOUND THEN RAISE EXCEPTION 'Lease unavailable'; END IF;
 RETURN token;
END $f$;
CREATE FUNCTION public.studio_candidate_uploaded(p_id uuid,p_worker uuid,p_token bigint,p_digest bytea,p_bytes bigint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
BEGIN
 UPDATE public.artist_upload_operation_candidate SET state='uploaded',content_digest=p_digest,verified_bytes=p_bytes
 WHERE operation_id=p_id AND state='uploading' AND lease_owner=p_worker AND fencing_version=p_token AND lease_expires_at>clock_timestamp();
 IF NOT FOUND THEN RAISE EXCEPTION 'Lease unavailable'; END IF;
END $f$;
CREATE FUNCTION public.studio_candidate_finalize(p_user text,p_session text,p_device text,p_id uuid,p_worker uuid,p_token bigint,p_title text,p_album bigint)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE a bigint; op public.artist_upload_operation_candidate%ROWTYPE; result bigint;
BEGIN
 a:=public.studio_candidate_actor(p_user,p_session,p_device);
 SELECT * INTO op FROM public.artist_upload_operation_candidate WHERE operation_id=p_id FOR UPDATE;
 PERFORM public.artist_follow_authorize(p_user,p_session,p_device);
 IF NOT FOUND OR op.owner_user_id IS DISTINCT FROM p_user OR op.artist_id IS DISTINCT FROM a THEN RAISE EXCEPTION 'Operation unavailable'; END IF;
 IF op.state='committed' THEN RETURN op.song_id; END IF;
 IF op.state<>'uploaded' OR op.lease_owner IS DISTINCT FROM p_worker OR op.fencing_version IS DISTINCT FROM p_token OR op.lease_expires_at<=clock_timestamp() THEN RAISE EXCEPTION 'Lease unavailable'; END IF;
 IF p_album IS NOT NULL THEN PERFORM 1 FROM public.albums WHERE album_id=p_album AND artist_id=a FOR SHARE; IF NOT FOUND THEN RAISE EXCEPTION 'Album unavailable'; END IF; END IF;
 PERFORM public.artist_follow_authorize(p_user,p_session,p_device);
 INSERT INTO public.songs(title,album_id,audio_url,management_artist_id,artist_preference) VALUES(p_title,p_album,'fixture:controlled-reference',a,'active') RETURNING song_id INTO result;
 UPDATE public.artist_upload_operation_candidate SET state='committed',song_id=result WHERE operation_id=p_id;
 RETURN result;
END $f$;
REVOKE ALL ON FUNCTION public.studio_candidate_actor(text,text,text),public.studio_candidate_reserve(text,text,text,uuid,bytea,text),public.studio_candidate_lease(uuid,uuid,integer),public.studio_candidate_uploaded(uuid,uuid,bigint,bytea,bigint),public.studio_candidate_finalize(text,text,text,uuid,uuid,bigint,text,bigint) FROM PUBLIC;
COMMIT;
