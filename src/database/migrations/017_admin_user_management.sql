-- Feature 111. Requires 001_auth_tables.sql. No catalog/Artist/history changes.
BEGIN;
DO $$ BEGIN
  IF EXISTS(SELECT 1 FROM public.users a JOIN public.users b ON a.user_id=b.id WHERE a.id<>b.id) THEN
    RAISE EXCEPTION 'Cross-account id/user_id collision requires explicit identity repair before Feature 111 rollout';
  END IF;
END; $$;
ALTER TABLE public.users ADD COLUMN ban_reason text, ADD COLUMN sessions_revoked_at timestamptz;
ALTER TABLE public.users ADD CONSTRAINT users_ban_reason_nonblank CHECK (ban_reason IS NULL OR
  (length(btrim(ban_reason)) BETWEEN 1 AND 1000 AND ban_reason ~ '[^[:space:]]'));

-- Serialize active-session writes with bans; delayed pre-ban logins cannot revive.
CREATE FUNCTION public.admin_session_account_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE account public.users%ROWTYPE;
BEGIN
  IF TG_OP='UPDATE' THEN
    IF OLD.is_revoked AND NOT NEW.is_revoked THEN RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Revoked session'; END IF;
    IF NEW.user_id IS DISTINCT FROM OLD.user_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Immutable session identity';
    END IF;
  END IF;
  IF NEW.is_revoked THEN RETURN NEW; END IF;
  SELECT * INTO account FROM public.users WHERE id=NEW.user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Unauthorized'; END IF;
  IF account.is_banned THEN RAISE EXCEPTION USING ERRCODE='P0403',MESSAGE='User banned'; END IF;
  IF account.sessions_revoked_at IS NOT NULL AND NEW.created_at<=account.sessions_revoked_at THEN
    RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Session predates revocation';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER admin_session_account_guard BEFORE INSERT OR UPDATE ON public.user_sessions FOR EACH ROW EXECUTE FUNCTION public.admin_session_account_guard();
-- Existing banned accounts also need a revocation boundary before any unban.
UPDATE public.users SET sessions_revoked_at=clock_timestamp() WHERE is_banned;
UPDATE public.user_sessions s SET is_revoked=true FROM public.users u WHERE s.user_id=u.id AND u.is_banned AND NOT s.is_revoked;

CREATE FUNCTION public.admin_user_authorize(p_user_id text,p_session_id text,p_device text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor public.users%ROWTYPE; active_session public.user_sessions%ROWTYPE;
BEGIN
  SELECT * INTO actor FROM public.users WHERE user_id=p_user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Unauthorized'; END IF;
  IF actor.is_banned THEN RAISE EXCEPTION USING ERRCODE='P0403',MESSAGE='User banned'; END IF;
  SELECT * INTO active_session FROM public.user_sessions WHERE session_id=p_session_id FOR SHARE;
  IF NOT FOUND OR active_session.user_id IS DISTINCT FROM actor.id OR active_session.is_revoked
    OR active_session.expires_at<=clock_timestamp() OR active_session.inactive_at<=clock_timestamp()
    OR (active_session.device_info IS NOT NULL AND active_session.device_info IS DISTINCT FROM p_device) THEN
    RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Unauthorized';
  END IF;
  IF actor.role IS DISTINCT FROM 'admin' THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
END; $$;

CREATE FUNCTION public.admin_user_list(p_user_id text,p_session_id text,p_device text,
  p_q text DEFAULT '',p_role text DEFAULT NULL,p_banned boolean DEFAULT NULL,p_page integer DEFAULT 1)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
  PERFORM public.admin_user_authorize(p_user_id,p_session_id,p_device);
  IF p_page IS NULL OR p_page<1 OR p_page>1000000 OR p_q IS NULL OR length(p_q)>200
    OR (p_role IS NOT NULL AND p_role NOT IN ('user','artist','admin')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid query'; END IF;
  WITH matches AS (
    SELECT u.user_id,u.display_name,u.email,u.role,u.created_at,u.is_banned,u.ban_reason FROM public.users u
    WHERE (p_role IS NULL OR u.role=p_role) AND (p_banned IS NULL OR u.is_banned=p_banned)
      AND (btrim(p_q)='' OR position(lower(btrim(p_q)) IN lower(u.email))>0 OR position(lower(btrim(p_q)) IN lower(u.display_name))>0)
  ), page AS (
    SELECT * FROM matches ORDER BY created_at DESC,user_id COLLATE "C" ASC LIMIT 20 OFFSET (p_page-1)*20
  ) SELECT jsonb_build_object('users',COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.created_at DESC,p.user_id COLLATE "C" ASC) FROM page p),'[]'::jsonb),
    'page',p_page,'page_size',20,'has_more',(SELECT count(*) FROM matches)>p_page*20,
    'capabilities',jsonb_build_object('change_role',false)) INTO result;
  RETURN result;
END; $$;

CREATE FUNCTION public.admin_user_set_ban(p_user_id text,p_session_id text,p_device text,p_target text,p_banned boolean,p_reason text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE target public.users%ROWTYPE; changed boolean; effective_reason text;
BEGIN
  -- Ordered account locks also serialize actor role changes with this action.
  PERFORM 1 FROM public.users WHERE user_id IN (p_user_id,p_target) ORDER BY id COLLATE "C" FOR UPDATE;
  PERFORM public.admin_user_authorize(p_user_id,p_session_id,p_device);
  IF p_target IS NULL OR length(p_target) NOT BETWEEN 1 AND 200 OR p_banned IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid target'; END IF;
  effective_reason:=CASE WHEN p_reason IS NULL THEN 'Vi phạm tiêu chuẩn cộng đồng' ELSE btrim(p_reason) END;
  IF p_banned AND (length(effective_reason) NOT BETWEEN 1 AND 1000 OR effective_reason !~ '[^[:space:]]') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid reason'; END IF;
  SELECT * INTO target FROM public.users WHERE user_id=p_target;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Not found'; END IF;
  -- Admin-target unban is unresolved; both Admin-target actions stay disabled.
  IF target.user_id=p_user_id OR target.role='admin' THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden'; END IF;
  changed:=target.is_banned IS DISTINCT FROM p_banned;
  IF changed THEN
    UPDATE public.users SET is_banned=p_banned,ban_reason=CASE WHEN p_banned THEN effective_reason ELSE NULL END,
      sessions_revoked_at=CASE WHEN p_banned THEN clock_timestamp() ELSE sessions_revoked_at END,
      updated_at=clock_timestamp() WHERE id=target.id;
  END IF;
  IF p_banned THEN UPDATE public.user_sessions SET is_revoked=true WHERE user_id=target.id AND NOT is_revoked; END IF;
  SELECT * INTO target FROM public.users WHERE id=target.id;
  RETURN jsonb_build_object('changed',changed,'user',jsonb_build_object('user_id',target.user_id,'display_name',target.display_name,
    'email',target.email,'role',target.role,'created_at',target.created_at,'is_banned',target.is_banned,'ban_reason',target.ban_reason));
END; $$;
REVOKE ALL ON FUNCTION public.admin_session_account_guard(), public.admin_user_authorize(text,text,text),
  public.admin_user_list(text,text,text,text,text,boolean,integer), public.admin_user_set_ban(text,text,text,text,boolean,text) FROM PUBLIC;
DO $$ DECLARE role_name text; BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.admin_session_account_guard(), public.admin_user_authorize(text,text,text), public.admin_user_list(text,text,text,text,text,boolean,integer), public.admin_user_set_ban(text,text,text,text,boolean,text) FROM %I',role_name);
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    GRANT EXECUTE ON FUNCTION public.admin_user_list(text,text,text,text,text,boolean,integer),public.admin_user_set_ban(text,text,text,text,boolean,text) TO service_role;
  END IF;
END; $$;
COMMIT;
