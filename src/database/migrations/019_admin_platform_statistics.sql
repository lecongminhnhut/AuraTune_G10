-- Requires 004 public Artist policy, 007 history and 017 current Admin authorization.
-- No counters, history backfill or shared-data changes.
BEGIN;
CREATE FUNCTION public.admin_platform_stats(p_user_id text,p_session_id text,p_device text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb='{}'; metric text; n text; stamp timestamptz; invalid_source boolean;
  missing jsonb=jsonb_build_object('status','unavailable','value',NULL,'calculatedAt',NULL);
BEGIN
  PERFORM public.admin_user_authorize(p_user_id,p_session_id,p_device);
  FOREACH metric IN ARRAY ARRAY['users','artists','tracks','plays'] LOOP
    BEGIN
      IF metric='users' THEN SELECT count(*)::text INTO n FROM public.users;
      ELSIF metric='artists' THEN SELECT count(*)::text INTO n FROM public.artist_profile_public;
      ELSIF metric='plays' THEN
        -- Nullable historical identifiers cannot establish event validity. Never
        -- silently return a known-valid subtotal or join against current eligibility.
        SELECT count(DISTINCT history_id)::text,
          COALESCE(bool_or(history_id IS NULL OR user_id IS NULL OR song_id IS NULL OR played_at IS NULL),false)
          INTO n,invalid_source FROM public.listening_history;
        IF invalid_source THEN
          RAISE EXCEPTION 'Untrusted source';
        END IF;
      ELSE
        -- Inventory/deletion mapping awaits owner approval.
        result=result||jsonb_build_object(metric,missing);CONTINUE;
      END IF;
      stamp=clock_timestamp();
      result=result||jsonb_build_object(metric,jsonb_build_object('status','available','value',n,'calculatedAt',stamp));
    EXCEPTION WHEN OTHERS THEN result=result||jsonb_build_object(metric,missing);
    END;
  END LOOP;
  RETURN jsonb_build_object('metrics',result);
END $$;
REVOKE ALL ON FUNCTION public.admin_platform_stats(text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.admin_platform_stats(text,text,text) TO service_role;
COMMIT;
