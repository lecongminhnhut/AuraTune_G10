-- Group 090 shared-project rollout. Execute once in the Supabase SQL Editor
-- connected to the project configured in src/.env.
-- Source order: 003_artist_visibility, 004_artist_profile_read_policy,
-- 005_artist_follows, 006_artist_studio_reads, 012_artist_studio_metadata,
-- 014_artist_profile_content. The individual transaction wrappers are removed
-- so a failure rolls back the entire sequence.
-- This script does not publish existing artists, attribute songs, or enable
-- production playback and Studio feature gates.

BEGIN;

DO $preflight$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'artists'
      AND column_name = 'artist_visibility'
  ) OR to_regclass('public.artist_profile_public') IS NOT NULL
    OR to_regprocedure('public.artist_follow_set(text,text,text,bigint,boolean)') IS NOT NULL
    OR to_regprocedure('public.artist_studio_read(text,text,text,text)') IS NOT NULL
    OR to_regprocedure('public.artist_studio_update_metadata(text,text,text,bigint,jsonb)') IS NOT NULL
    OR to_regprocedure('public.artist_profile_content(bigint,text)') IS NOT NULL
    OR to_regclass('public.artist_song_credits') IS NOT NULL
    OR to_regclass('public.artist_official_playlists') IS NOT NULL THEN
    RAISE EXCEPTION 'Group 090 schema is already partially or fully applied; stop and inspect before rerunning';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'songs'
      AND column_name IN ('management_artist_id', 'artist_preference', 'admin_restricted', 'deleted_at')
  ) OR EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'albums'
      AND column_name = 'artist_profile_public'
  ) THEN
    RAISE EXCEPTION 'Group 090 columns are already partially applied; stop and inspect before rerunning';
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'songs'
      AND column_name = 'release_date' AND data_type <> 'date'
  ) THEN
    RAISE EXCEPTION 'songs.release_date exists with a non-date type';
  END IF;
END;
$preflight$;

-- Feature 091: extend the existing Supabase artists table.
-- Prerequisite: public.artists already exists (owner-supplied schema).
-- Apply once. No artist table recreation, account-state change or publication.


-- Add without a default first: existing rows retain NULL (not reviewed).
-- Do not backfill existing artists to either public or hidden implicitly.
ALTER TABLE public.artists
  ADD COLUMN artist_visibility text;

-- This default applies to subsequent INSERTs that omit the column only.
ALTER TABLE public.artists
  ALTER COLUMN artist_visibility SET DEFAULT 'hidden';

-- NULL is intentionally allowed for existing, unreviewed records.
-- Public reads must require artist_visibility = 'public', not COALESCE to public.
ALTER TABLE public.artists
  ADD CONSTRAINT artists_artist_visibility_check
  CHECK (artist_visibility IN ('public', 'hidden'));

COMMENT ON COLUMN public.artists.artist_visibility IS
  'Public profile state: public/hidden; NULL is legacy-unreviewed and not public. New rows default hidden. Unban must not publish an Artist.';

-- Feature 091. Requires the existing users/artists schema and migration 003.
-- Backend-only, lossless public projection; never expose raw account rows.

CREATE VIEW public.artist_profile_public WITH (security_barrier = true) AS
SELECT a.artist_id::text AS id, a.name, a.image_url, a.biography
FROM public.artists AS a
LEFT JOIN public.users AS u ON u.user_id = a.user_id
WHERE a.artist_visibility = 'public'
  AND (a.user_id IS NULL OR u.is_banned = false);

REVOKE ALL ON public.artist_profile_public FROM PUBLIC;
DO $permissions$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON public.artist_profile_public FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON public.artist_profile_public FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT SELECT ON public.artist_profile_public TO service_role;
  END IF;
END;
$permissions$;

-- Both ban and unban persist hidden. No remembered-public restoration.
CREATE FUNCTION public.artist_profile_hide_on_account_status()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT NEW.is_banned THEN RETURN NEW; END IF;
  ELSE
    IF NOT NEW.is_banned AND NOT OLD.is_banned THEN RETURN NEW; END IF;
  END IF;
  UPDATE public.artists SET artist_visibility = 'hidden'
  WHERE user_id = NEW.user_id AND artist_visibility IS DISTINCT FROM 'hidden';
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.artist_profile_hide_on_account_status() FROM PUBLIC;

CREATE TRIGGER artist_profile_hide_on_account_status
AFTER INSERT OR UPDATE OF is_banned ON public.users
FOR EACH ROW EXECUTE FUNCTION public.artist_profile_hide_on_account_status();

-- Publication must recheck the linked account, including after relinking.
-- FOR SHARE conflicts with account-status updates; a racing transaction must
-- wait/recheck or roll back, rather than publish based on an obsolete ban flag.
CREATE FUNCTION public.artist_profile_check_publication()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $function$
DECLARE linked_banned boolean;
BEGIN
  IF NEW.artist_visibility = 'public' AND NEW.user_id IS NOT NULL THEN
    SELECT u.is_banned INTO linked_banned FROM public.users AS u
    WHERE u.user_id = NEW.user_id FOR SHARE;
    IF NOT FOUND OR linked_banned IS DISTINCT FROM false THEN
      RAISE EXCEPTION USING ERRCODE = '23514',
        MESSAGE = 'Artist profile cannot be public while its linked account is unavailable';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.artist_profile_check_publication() FROM PUBLIC;

CREATE TRIGGER artist_profile_check_publication
BEFORE INSERT OR UPDATE OF artist_visibility, user_id ON public.artists
FOR EACH ROW EXECUTE FUNCTION public.artist_profile_check_publication();

COMMENT ON VIEW public.artist_profile_public IS
  'Backend-only Artist identity. Int8 IDs are text before JSON serialization. Only explicit public profiles and active linked accounts qualify.';
-- Owner-supplied follow schema. Requires existing users/artists/user_sessions
-- and migrations 003/004. No history invention or delete-policy changes.
CREATE TABLE IF NOT EXISTS public.user_follows_artist (
  user_id text NOT NULL REFERENCES public.users(user_id),
  artist_id bigint NOT NULL REFERENCES public.artists(artist_id),
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (user_id, artist_id)
);
DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_follows_artist WHERE created_at IS NULL) THEN
    RAISE EXCEPTION 'Follow history contains NULL created_at; resolve authoritative original times before rollout';
  END IF;
END;
$preflight$;
ALTER TABLE public.user_follows_artist ALTER COLUMN created_at SET NOT NULL;
ALTER TABLE public.user_follows_artist ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_follows_artist FROM PUBLIC;

-- Actor is the canonical signed JWT user_id; session owner references users.id.
-- Locks keep ban/revocation ordered with the current operation's commit.
CREATE FUNCTION public.artist_follow_authorize(p_user_id text,p_session_id text,p_device text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE actor public.users%ROWTYPE; active_session public.user_sessions%ROWTYPE;
BEGIN
  SELECT * INTO actor FROM public.users WHERE user_id=p_user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Unauthorized'; END IF;
  IF actor.is_banned THEN RAISE EXCEPTION USING ERRCODE='P0403',MESSAGE='User banned'; END IF;
  IF actor.role IS NULL OR actor.role NOT IN ('user','artist','admin') THEN
    RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Forbidden';
  END IF;
  SELECT * INTO active_session FROM public.user_sessions WHERE session_id=p_session_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Unauthorized'; END IF;
  IF active_session.user_id IS DISTINCT FROM actor.id OR active_session.is_revoked
    OR active_session.expires_at<=clock_timestamp() OR active_session.inactive_at<=clock_timestamp()
    OR (active_session.device_info IS NOT NULL AND p_device IS DISTINCT FROM active_session.device_info) THEN
    RAISE EXCEPTION USING ERRCODE='P0401',MESSAGE='Unauthorized';
  END IF;
END;
$body$;

CREATE FUNCTION public.artist_follow_set(p_user_id text,p_session_id text,p_device text,p_artist_id bigint,p_follow boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE target public.artists%ROWTYPE; is_public boolean; removed integer;
BEGIN
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  IF p_follow IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid operation'; END IF;
  SELECT * INTO target FROM public.artists WHERE artist_id=p_artist_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Artist not found'; END IF;
  IF target.user_id IS NOT NULL THEN
    PERFORM 1 FROM public.users WHERE user_id=target.user_id FOR SHARE;
  END IF;
  -- A long lock wait must not allow an expired session to write afterwards.
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  SELECT EXISTS(SELECT 1 FROM public.artist_profile_public WHERE id=p_artist_id::text) INTO is_public;
  IF p_follow THEN
    IF NOT is_public THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Artist not found'; END IF;
    INSERT INTO public.user_follows_artist(user_id,artist_id,created_at)
    VALUES(p_user_id,p_artist_id,clock_timestamp()) ON CONFLICT(user_id,artist_id) DO NOTHING;
  ELSE
    DELETE FROM public.user_follows_artist WHERE user_id=p_user_id AND artist_id=p_artist_id;
    GET DIAGNOSTICS removed=ROW_COUNT;
    IF NOT is_public AND removed=0 THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Artist not found'; END IF;
  END IF;
  RETURN 'null'::jsonb;
END;
$body$;

CREATE FUNCTION public.artist_follow_list(p_user_id text,p_session_id text,p_device text,p_artist_id bigint DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE snapshot jsonb;
BEGIN
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  -- Target visibility and full list use one statement snapshot. No row-cap or
  -- two-request visibility gap can turn a hidden retained pair into negative state.
  SELECT CASE WHEN p_artist_id IS NOT NULL AND NOT EXISTS(
      SELECT 1 FROM public.artist_profile_public WHERE id=p_artist_id::text
    ) THEN NULL ELSE jsonb_build_object('complete',true,'artists',COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id',a.id,'name',a.name,'imageUrl',a.image_url,
        'followedAt',f.created_at) ORDER BY f.created_at DESC,f.artist_id ASC)
      FROM public.user_follows_artist f JOIN public.artist_profile_public a ON a.id=f.artist_id::text
      WHERE f.user_id=p_user_id
    ),'[]'::jsonb)) END INTO snapshot;
  IF snapshot IS NULL THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Artist not found'; END IF;
  RETURN snapshot;
END;
$body$;

REVOKE ALL ON FUNCTION public.artist_follow_authorize(text,text,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.artist_follow_set(text,text,text,bigint,boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.artist_follow_list(text,text,text,bigint) FROM PUBLIC;
DO $permissions$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON public.user_follows_artist FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_follow_authorize(text,text,text) FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_follow_set(text,text,text,bigint,boolean) FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_follow_list(text,text,text,bigint) FROM %I',role_name);
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    GRANT EXECUTE ON FUNCTION public.artist_follow_set(text,text,text,bigint,boolean) TO service_role;
    GRANT EXECUTE ON FUNCTION public.artist_follow_list(text,text,text,bigint) TO service_role;
  END IF;
END;
$permissions$;
-- Read-required Studio extension to the owner-supplied existing catalog.
-- Requires 003/004/005. No source-table recreation or legacy-owner inference.
ALTER TABLE public.songs
  ADD COLUMN management_artist_id bigint REFERENCES public.artists(artist_id),
  ADD COLUMN artist_preference text NOT NULL DEFAULT 'hidden'
    CHECK(artist_preference IN ('active','hidden')),
  ADD COLUMN admin_restricted boolean NOT NULL DEFAULT false,
  ADD COLUMN deleted_at timestamptz;

CREATE FUNCTION public.artist_studio_read(p_user_id text,p_session_id text,p_device text,p_section text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE principal public.artists%ROWTYPE; account_role text; result jsonb;
BEGIN
  -- Canonical user_id plus actual users.id session ownership, ban/revocation,
  -- expiry and device checks reuse the established 092 transaction boundary.
  PERFORM public.artist_follow_authorize(p_user_id,p_session_id,p_device);
  SELECT role INTO account_role FROM public.users WHERE user_id=p_user_id;
  IF account_role IS DISTINCT FROM 'artist' THEN
    RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Artist Studio unavailable';
  END IF;
  SELECT * INTO principal FROM public.artists WHERE user_id=p_user_id FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0405',MESSAGE='Artist Studio unavailable'; END IF;
  IF p_section='identity' THEN
    RETURN jsonb_build_object('id',principal.artist_id::text,'name',principal.name,
      'imageUrl',principal.image_url,'profileVisibility',COALESCE(principal.artist_visibility,'unreviewed'));
  ELSIF p_section='catalog' THEN
    SELECT jsonb_build_object('artistId',principal.artist_id::text,'complete',true,'tracks',COALESCE(jsonb_agg(
      jsonb_build_object('id',s.song_id::text,'title',s.title,
        'album',CASE WHEN a.album_id IS NULL THEN NULL ELSE jsonb_build_object('id',a.album_id::text,'title',a.title) END,
        'genre',s.genre,'durationSeconds',CASE WHEN s.duration>=0 THEN s.duration ELSE NULL END,
        'totalPlays',CASE WHEN s.total_plays>=0 THEN s.total_plays::text ELSE NULL END,
        'artistPreference',s.artist_preference,'adminRestricted',s.admin_restricted,
        'coverUrl',NULL,'fileName',NULL)
      ORDER BY s.song_id ASC),'[]'::jsonb)) INTO result
    FROM public.songs s LEFT JOIN public.albums a ON a.album_id=s.album_id AND a.artist_id=principal.artist_id
    WHERE s.management_artist_id=principal.artist_id AND s.deleted_at IS NULL;
    RETURN result;
  ELSIF p_section='stats' THEN
    IF EXISTS(SELECT 1 FROM public.songs WHERE management_artist_id=principal.artist_id
      AND (total_plays IS NULL OR total_plays<0)) THEN
      RAISE EXCEPTION USING ERRCODE='P0500',MESSAGE='Studio statistics unavailable';
    END IF;
    SELECT jsonb_build_object(
      'artistId',principal.artist_id::text,
      'totalTracks',(count(*) FILTER(WHERE s.deleted_at IS NULL))::text,
      'activeTracks',(count(*) FILTER(WHERE s.deleted_at IS NULL AND s.artist_preference='active'
        AND NOT s.admin_restricted AND EXISTS(SELECT 1 FROM public.artist_profile_public WHERE id=principal.artist_id::text)))::text,
      'historicalPlays',COALESCE(sum(s.total_plays::bigint),0)::text) INTO result
    FROM public.songs s WHERE s.management_artist_id=principal.artist_id;
    RETURN result;
  END IF;
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid Studio read';
END;
$body$;
REVOKE ALL ON FUNCTION public.artist_studio_read(text,text,text,text) FROM PUBLIC;
ALTER TABLE public.songs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.songs FROM PUBLIC;
DO $permissions$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_studio_read(text,text,text,text) FROM %I',role_name);
      EXECUTE format('REVOKE ALL ON public.songs FROM %I',role_name);
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN
    GRANT EXECUTE ON FUNCTION public.artist_studio_read(text,text,text,text) TO service_role;
  END IF;
END;
$permissions$;
COMMENT ON COLUMN public.songs.management_artist_id IS
  'Explicit management grant. NULL is unreviewed; never inferred from album credit or browser state.';
COMMENT ON COLUMN public.songs.deleted_at IS
  'Irreversible Studio removal marker; retains original counters and history references. No physical delete policy.';
-- Feature 093: metadata-only update. Apply only after independent rollout review.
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
-- Feature 091 schema foundation. Requires 003/004 and existing songs/albums.
-- No historical credits or publication states are inferred or backfilled.
-- Requires playlist schema 008: bigint playlists.playlist_id and
-- playlist_songs(playlist_id,song_id), plus Studio columns from 006.
CREATE TABLE public.artist_song_credits (
  artist_id bigint NOT NULL REFERENCES public.artists(artist_id),
  song_id bigint NOT NULL REFERENCES public.songs(song_id),
  PRIMARY KEY (artist_id,song_id)
);
CREATE INDEX artist_song_credits_song_id_idx ON public.artist_song_credits(song_id);
ALTER TABLE public.artist_song_credits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.artist_song_credits FROM PUBLIC;
ALTER TABLE public.songs ADD COLUMN IF NOT EXISTS release_date date;
DO $preflight$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='songs' AND column_name='release_date' AND data_type='date') THEN
    RAISE EXCEPTION 'songs.release_date must be a date';
  END IF;
END $preflight$;
ALTER TABLE public.albums ADD COLUMN artist_profile_public boolean NOT NULL DEFAULT false;
CREATE TABLE public.artist_official_playlists (
  artist_id bigint NOT NULL REFERENCES public.artists(artist_id),
  playlist_id bigint NOT NULL REFERENCES public.playlists(playlist_id),
  PRIMARY KEY (artist_id,playlist_id)
);
ALTER TABLE public.artist_official_playlists ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.artist_official_playlists FROM PUBLIC;

CREATE FUNCTION public.artist_profile_content(p_artist_id bigint,p_section text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $body$
DECLARE result jsonb;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.artist_profile_public WHERE id=p_artist_id::text) THEN
    RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Artist not found';
  END IF;
  -- Some catalog schemas omit is_active and status.
  IF p_section='songs' THEN
    IF EXISTS(SELECT 1 FROM public.artist_song_credits c JOIN public.songs s USING(song_id)
      WHERE c.artist_id=p_artist_id AND s.deleted_at IS NULL AND NOT s.admin_restricted AND NULLIF(btrim(s.audio_url),'') IS NOT NULL
      AND (to_jsonb(s) -> 'is_active') IS DISTINCT FROM 'false'::jsonb
      AND lower(COALESCE(to_jsonb(s) ->> 'status', '')) NOT IN ('hidden', 'inactive', 'deleted')
      AND (s.management_artist_id IS NULL OR (current_setting('app.managed_playback_ready',true)='on' AND s.artist_preference='active' AND EXISTS(SELECT 1 FROM public.artist_profile_public a WHERE a.id=s.management_artist_id::text))) AND s.total_plays IS NULL)
    THEN RAISE EXCEPTION 'Missing play counts'; END IF;
    SELECT COALESCE(jsonb_agg(jsonb_build_object('id',x.song_id::text,'title',x.title) ORDER BY x.total_plays DESC,x.release_date DESC NULLS LAST,x.song_id ASC),'[]'::jsonb) INTO result FROM (
      SELECT s.song_id,s.title,s.total_plays,s.release_date FROM public.artist_song_credits c JOIN public.songs s USING(song_id)
      WHERE c.artist_id=p_artist_id AND s.deleted_at IS NULL AND NOT s.admin_restricted AND NULLIF(btrim(s.audio_url),'') IS NOT NULL
      AND (to_jsonb(s) -> 'is_active') IS DISTINCT FROM 'false'::jsonb
      AND lower(COALESCE(to_jsonb(s) ->> 'status', '')) NOT IN ('hidden', 'inactive', 'deleted')
      AND (s.management_artist_id IS NULL OR (current_setting('app.managed_playback_ready',true)='on' AND s.artist_preference='active' AND EXISTS(SELECT 1 FROM public.artist_profile_public a WHERE a.id=s.management_artist_id::text)))
      ORDER BY s.total_plays DESC,s.release_date DESC NULLS LAST,s.song_id ASC LIMIT 5) x;
  ELSIF p_section='albums' THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object('id',a.album_id::text,'title',a.title) ORDER BY a.release_date DESC NULLS LAST,a.title COLLATE "C",a.album_id),'[]'::jsonb) INTO result
      FROM public.albums a WHERE a.artist_id=p_artist_id AND a.artist_profile_public;
  ELSIF p_section='playlists' THEN
    SELECT COALESCE(jsonb_agg(jsonb_build_object('id',x.playlist_id::text,'title',x.name) ORDER BY x.updated_at DESC,x.playlist_id),'[]'::jsonb) INTO result FROM (
      SELECT p.playlist_id,p.name,p.updated_at FROM public.artist_official_playlists ap JOIN public.playlists p USING(playlist_id)
      WHERE ap.artist_id=p_artist_id AND p.status='Public' AND p.is_official AND EXISTS(
        SELECT 1 FROM public.playlist_songs ps JOIN public.artist_song_credits c ON c.song_id=ps.song_id JOIN public.songs s ON s.song_id=c.song_id
        WHERE ps.playlist_id=p.playlist_id AND c.artist_id=p_artist_id AND s.deleted_at IS NULL AND NOT s.admin_restricted AND NULLIF(btrim(s.audio_url),'') IS NOT NULL
        AND (to_jsonb(s) -> 'is_active') IS DISTINCT FROM 'false'::jsonb
        AND lower(COALESCE(to_jsonb(s) ->> 'status', '')) NOT IN ('hidden', 'inactive', 'deleted')
        AND (s.management_artist_id IS NULL OR (current_setting('app.managed_playback_ready',true)='on' AND s.artist_preference='active' AND EXISTS(SELECT 1 FROM public.artist_profile_public a WHERE a.id=s.management_artist_id::text))))
      ORDER BY p.updated_at DESC,p.playlist_id ASC LIMIT 6) x;
  ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='Invalid section'; END IF;
  RETURN result;
END $body$;
REVOKE ALL ON FUNCTION public.artist_profile_content(bigint,text) FROM PUBLIC;
DO $permissions$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated'] LOOP
    IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON public.artist_song_credits,public.artist_official_playlists FROM %I',r);
      EXECUTE format('REVOKE ALL ON FUNCTION public.artist_profile_content(bigint,text) FROM %I',r);
    END IF;
  END LOOP;
  IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN GRANT EXECUTE ON FUNCTION public.artist_profile_content(bigint,text) TO service_role; END IF;
END $permissions$;
COMMENT ON TABLE public.artist_song_credits IS 'Explicit artist attribution only; does not grant management ownership.';
COMMENT ON COLUMN public.albums.artist_profile_public IS 'Explicit Artist Profile publication; unreviewed albums default false without changing other catalog paths.';

-- PostgREST should see the new view, columns, and RPC signatures after commit.
NOTIFY pgrst, 'reload schema';
COMMIT;
