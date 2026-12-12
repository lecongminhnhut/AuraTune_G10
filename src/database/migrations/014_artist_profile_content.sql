-- Feature 091 schema foundation. Requires 003/004 and existing songs/albums.
-- No historical credits or publication states are inferred or backfilled.
-- Requires playlist schema 008: bigint playlists.playlist_id and
-- playlist_songs(playlist_id,song_id), plus Studio columns from 006.
BEGIN;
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
COMMIT;
