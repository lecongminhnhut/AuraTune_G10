-- Disposable test database only. Not a deployable migration.
CREATE TABLE public.local_upload_rights(song_id bigint PRIMARY KEY REFERENCES public.songs(song_id), declaration jsonb NOT NULL);
CREATE FUNCTION public.local_upload_reserve(j jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE a bigint; o public.artist_upload_operation_candidate%ROWTYPE; t bigint; w uuid;
BEGIN
 a:=public.studio_candidate_actor(j->>'userId',j->>'sessionId',j->>'device');
 IF j->>'albumId' IS NOT NULL THEN PERFORM 1 FROM public.albums WHERE album_id=(j->>'albumId')::bigint AND artist_id=a FOR SHARE; IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Album unavailable'; END IF; END IF;
 PERFORM public.studio_candidate_reserve(j->>'userId',j->>'sessionId',j->>'device',(j->>'operationId')::uuid,decode(j->>'fingerprint','hex'),'local/'||(j->>'operationId'));
 SELECT * INTO o FROM public.artist_upload_operation_candidate WHERE operation_id=(j->>'operationId')::uuid FOR UPDATE;
 IF o.state='committed' THEN RETURN jsonb_build_object('status','committed','songId',o.song_id::text); END IF;
 IF o.state<>'reserved' AND (o.state<>'uploading' OR o.lease_expires_at>clock_timestamp()) THEN RETURN jsonb_build_object('status','busy'); END IF;
 w:=(j->>'worker')::uuid; t:=public.studio_candidate_lease(o.operation_id,w,300);
 RETURN jsonb_build_object('status','acquired','objectId',o.provider_object_id,'token',jsonb_build_object('worker',w,'fence',t));
END $$;
CREATE FUNCTION public.local_upload_finalize(j jsonb) RETURNS text LANGUAGE plpgsql AS $$
DECLARE result bigint; op public.artist_upload_operation_candidate%ROWTYPE; d jsonb:=j->'declaration';
BEGIN
 SELECT * INTO op FROM public.artist_upload_operation_candidate WHERE operation_id=(j->>'operationId')::uuid FOR UPDATE;
 IF op.request_fingerprint IS DISTINCT FROM decode(j->>'fingerprint','hex') THEN RAISE EXCEPTION 'Operation conflict'; END IF;
 PERFORM public.studio_candidate_uploaded(op.operation_id,(j->'token'->>'worker')::uuid,(j->'token'->>'fence')::bigint,decode(j->>'digest','hex'),(j->>'size')::bigint);
 result:=public.studio_candidate_finalize(j->>'userId',j->>'sessionId',j->>'device',op.operation_id,(j->'token'->>'worker')::uuid,(j->'token'->>'fence')::bigint,d->>'title',NULLIF(d->>'albumId','')::bigint);
 UPDATE public.songs SET genre=d->>'genre',duration=(d->>'durationSeconds')::integer WHERE song_id=result;
 INSERT INTO public.local_upload_rights VALUES(result,d->'rights');
 RETURN result::text;
END $$;
CREATE FUNCTION public.local_upload_lookup(j jsonb) RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE a bigint; o public.artist_upload_operation_candidate%ROWTYPE;
BEGIN
 a:=public.studio_candidate_actor(j->>'userId',j->>'sessionId',j->>'device');
 SELECT * INTO o FROM public.artist_upload_operation_candidate WHERE operation_id=(j->>'operationId')::uuid;
 IF o.owner_user_id IS DISTINCT FROM j->>'userId' OR o.artist_id IS DISTINCT FROM a OR o.request_fingerprint IS DISTINCT FROM decode(j->>'fingerprint','hex') THEN RAISE EXCEPTION 'Operation unavailable'; END IF;
 RETURN jsonb_build_object('status',o.state,'songId',o.song_id::text);
END $$;
