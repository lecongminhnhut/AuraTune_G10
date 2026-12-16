-- Feature 112. Requires 003-006, 015 (private upload declarations), 017.
-- Reversible delisting only; no physical delete, media mutation or ownership rewrite.
BEGIN;
ALTER TABLE public.songs ADD COLUMN moderation_reason text
  CHECK (moderation_reason IS NULL OR (length(btrim(moderation_reason)) BETWEEN 1 AND 1000 AND moderation_reason ~ '[^[:space:]]'));
CREATE TABLE public.song_moderation_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  song_id bigint NOT NULL REFERENCES public.songs(song_id),
  action text NOT NULL CHECK(action IN ('restrict','restore')),
  reason text,
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
ALTER TABLE public.song_moderation_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.song_moderation_events FROM PUBLIC;

CREATE FUNCTION public.admin_song_list(p_user_id text,p_session_id text,p_device text,
  p_q text DEFAULT '',p_restricted boolean DEFAULT NULL,p_page integer DEFAULT 1)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
  PERFORM public.admin_user_authorize(p_user_id,p_session_id,p_device);
  IF p_page IS NULL OR p_page<1 OR p_page>1000000 OR p_q IS NULL OR length(p_q)>200 THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid query';
  END IF;
  WITH matches AS (
    SELECT s.song_id,s.title,s.management_artist_id,s.artist_preference,s.admin_restricted,s.moderation_reason,
      a.name AS artist_name,a.artist_id,a.artist_visibility,
      COALESCE((to_jsonb(s)->>'uploaded_at')::timestamptz,(to_jsonb(s)->>'created_at')::timestamptz) AS uploaded_at,
      CASE WHEN o.rights IS NULL THEN NULL ELSE jsonb_build_object(
        'type',o.rights->'type','source',o.rights->'source','permission',o.rights->'permission',
        'attributionRequired',o.rights->'attributionRequired','attribution',o.rights->'attribution') END AS rights
    FROM public.songs s LEFT JOIN public.albums al ON al.album_id=s.album_id
    LEFT JOIN public.artists a ON a.artist_id=COALESCE(s.management_artist_id,al.artist_id)
    LEFT JOIN public.artist_upload_operations o ON o.song_id=s.song_id
    WHERE s.deleted_at IS NULL AND (p_restricted IS NULL OR s.admin_restricted=p_restricted)
      AND (btrim(p_q)='' OR position(lower(btrim(p_q)) IN lower(s.title))>0 OR position(lower(btrim(p_q)) IN lower(a.name))>0)
  ), page AS (
    SELECT * FROM matches ORDER BY uploaded_at DESC NULLS LAST,song_id ASC LIMIT 20 OFFSET (p_page-1)*20
  ) SELECT jsonb_build_object('songs',COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'id',p.song_id::text,'title',p.title,'artistId',p.artist_id::text,'artistName',p.artist_name,
    'managementArtistId',p.management_artist_id::text,'artistVisibility',p.artist_visibility,
    'artistPreference',p.artist_preference,'adminRestricted',p.admin_restricted,'moderationReason',p.moderation_reason,
    'uploadedAt',p.uploaded_at,'rights',p.rights) ORDER BY p.uploaded_at DESC NULLS LAST,p.song_id) FROM page p),'[]'::jsonb),
    'page',p_page,'page_size',20,'has_more',(SELECT count(*) FROM matches)>p_page*20,
    'capabilities',jsonb_build_object('terminalDelete',false)) INTO result;
  RETURN result;
END; $$;

CREATE FUNCTION public.admin_song_moderate(p_user_id text,p_session_id text,p_device text,p_song_id bigint,p_action text,p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target public.songs%ROWTYPE; requested boolean; changed boolean; effective_reason text;
BEGIN
  PERFORM public.admin_user_authorize(p_user_id,p_session_id,p_device);
  IF p_action='delete' THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Terminal deletion pending review'; END IF;
  IF p_song_id IS NULL OR p_song_id<=0 OR p_action IS NULL OR p_action NOT IN ('restrict','restore') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid action';
  END IF;
  requested:=p_action='restrict';
  effective_reason:=CASE WHEN p_reason IS NULL THEN 'Vi phạm bản quyền' ELSE btrim(p_reason) END;
  IF (requested AND (length(effective_reason) NOT BETWEEN 1 AND 1000 OR effective_reason !~ '[^[:space:]]'))
    OR (NOT requested AND p_reason IS NOT NULL) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid reason'; END IF;
  SELECT * INTO target FROM public.songs WHERE song_id=p_song_id FOR UPDATE;
  -- Recheck expiry/current authority after any target-lock wait.
  PERFORM public.admin_user_authorize(p_user_id,p_session_id,p_device);
  IF NOT FOUND OR target.song_id IS NULL OR target.deleted_at IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Not found'; END IF;
  changed:=target.admin_restricted IS DISTINCT FROM requested;
  IF changed THEN
    UPDATE public.songs SET admin_restricted=requested,
      moderation_reason=CASE WHEN requested THEN effective_reason ELSE NULL END WHERE song_id=p_song_id;
    INSERT INTO public.song_moderation_events(song_id,action,reason) VALUES(p_song_id,p_action,CASE WHEN requested THEN effective_reason ELSE target.moderation_reason END);
  END IF;
  SELECT * INTO target FROM public.songs WHERE song_id=p_song_id;
  RETURN jsonb_build_object('id',target.song_id::text,'changed',changed,'adminRestricted',target.admin_restricted,
    'moderationReason',target.moderation_reason,'artistPreference',target.artist_preference);
END; $$;

-- Preserve Group 090 projections/authorization and add only current own-track reasons.
ALTER FUNCTION public.artist_studio_read(text,text,text,text) RENAME TO artist_studio_read_before_moderation;
CREATE FUNCTION public.artist_studio_read(p_user_id text,p_session_id text,p_device text,p_section text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
  result:=public.artist_studio_read_before_moderation(p_user_id,p_session_id,p_device,p_section);
  IF p_section='catalog' THEN
    SELECT jsonb_set(result,'{tracks}',COALESCE(jsonb_agg(t.value||jsonb_build_object(
      'artistPreference',s.artist_preference,'adminRestricted',s.admin_restricted,
      'moderationReason',CASE WHEN s.admin_restricted THEN s.moderation_reason ELSE NULL END) ORDER BY t.ordinality),'[]'::jsonb)) INTO result
    FROM jsonb_array_elements(result->'tracks') WITH ORDINALITY t(value,ordinality)
    JOIN public.songs s ON s.song_id=(t.value->>'id')::bigint
    WHERE s.management_artist_id=(result->>'artistId')::bigint AND s.deleted_at IS NULL;
  END IF;
  RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.admin_song_list(text,text,text,text,boolean,integer),
  public.admin_song_moderate(text,text,text,bigint,text,text),public.artist_studio_read(text,text,text,text),
  public.artist_studio_read_before_moderation(text,text,text,text) FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON public.song_moderation_events FROM %I',r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.admin_song_list(text,text,text,text,boolean,integer),public.admin_song_moderate(text,text,text,bigint,text,text),public.artist_studio_read(text,text,text,text),public.artist_studio_read_before_moderation(text,text,text,text) FROM %I',r);
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    GRANT EXECUTE ON FUNCTION public.admin_song_list(text,text,text,text,boolean,integer),public.admin_song_moderate(text,text,text,bigint,text,text),public.artist_studio_read(text,text,text,text) TO service_role;
  END IF;
END; $$;
COMMIT;
