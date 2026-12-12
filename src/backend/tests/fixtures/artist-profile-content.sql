-- Disposable fixture candidate only. No inferred credits or publication backfill.
CREATE TABLE public.artist_profile_song_credit_candidate(artist_id bigint NOT NULL REFERENCES public.artists(artist_id),song_id bigint NOT NULL REFERENCES public.songs(song_id),PRIMARY KEY(artist_id,song_id));
CREATE TABLE public.artist_profile_song_publication_candidate(song_id bigint PRIMARY KEY REFERENCES public.songs(song_id),release_date date,playable boolean NOT NULL);
CREATE TABLE public.artist_profile_album_publication_candidate(album_id bigint PRIMARY KEY REFERENCES public.albums(album_id),is_public boolean NOT NULL);
CREATE TABLE public.artist_profile_playlist_candidate(artist_id bigint NOT NULL REFERENCES public.artists(artist_id),playlist_id text NOT NULL REFERENCES public.playlists(id),PRIMARY KEY(artist_id,playlist_id));
CREATE FUNCTION public.artist_profile_content_candidate(p_artist_id bigint,p_section text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $f$
DECLARE result jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.artist_profile_public WHERE id=p_artist_id::text) THEN RAISE EXCEPTION USING ERRCODE='P0404',MESSAGE='Artist not found'; END IF;
 IF p_section='songs' THEN
   IF EXISTS(SELECT 1 FROM public.artist_profile_song_credit_candidate c JOIN public.songs s USING(song_id) JOIN public.artist_profile_song_publication_candidate p USING(song_id) WHERE c.artist_id=p_artist_id AND p.playable AND s.total_plays IS NULL) THEN RAISE EXCEPTION 'Missing play counts'; END IF;
   SELECT COALESCE(jsonb_agg(jsonb_build_object('id',x.song_id::text,'title',x.title) ORDER BY x.total_plays DESC,x.release_date DESC NULLS LAST,x.song_id ASC),'[]'::jsonb) INTO result FROM (
    SELECT s.song_id,s.title,s.total_plays,p.release_date FROM public.artist_profile_song_credit_candidate c JOIN public.songs s USING(song_id) JOIN public.artist_profile_song_publication_candidate p USING(song_id)
    WHERE c.artist_id=p_artist_id AND p.playable AND s.deleted_at IS NULL AND NOT s.admin_restricted AND (s.management_artist_id IS NULL OR (s.artist_preference='active' AND EXISTS(SELECT 1 FROM public.artist_profile_public a WHERE a.id=s.management_artist_id::text))) ORDER BY s.total_plays DESC,p.release_date DESC NULLS LAST,s.song_id ASC LIMIT 5) x;
 ELSIF p_section='albums' THEN
   IF EXISTS(SELECT 1 FROM public.albums a JOIN public.artist_profile_album_publication_candidate v USING(album_id) WHERE a.artist_id=p_artist_id AND v.is_public AND a.title IS NULL) THEN RAISE EXCEPTION 'Missing album ordering data'; END IF;
   SELECT COALESCE(jsonb_agg(jsonb_build_object('id',a.album_id::text,'title',a.title) ORDER BY a.release_date DESC NULLS LAST,a.title COLLATE "C" ASC,a.album_id ASC),'[]'::jsonb) INTO result FROM public.albums a JOIN public.artist_profile_album_publication_candidate v USING(album_id) WHERE a.artist_id=p_artist_id AND v.is_public;
 ELSIF p_section='playlists' THEN
   SELECT COALESCE(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title) ORDER BY x.updated_at DESC,x.id COLLATE "C" ASC),'[]'::jsonb) INTO result FROM (
     SELECT p.id,p.title,p.updated_at FROM public.artist_profile_playlist_candidate ap JOIN public.playlists p ON p.id=ap.playlist_id
     WHERE ap.artist_id=p_artist_id AND p.status='Public' AND p.is_official AND EXISTS(
       SELECT 1 FROM public.playlist_songs ps JOIN public.artist_profile_song_credit_candidate c ON c.song_id::text=ps.song_id JOIN public.songs s ON s.song_id=c.song_id JOIN public.artist_profile_song_publication_candidate sp ON sp.song_id=s.song_id
       WHERE ps.playlist_id=p.id AND c.artist_id=p_artist_id AND sp.playable AND s.deleted_at IS NULL AND NOT s.admin_restricted AND (s.management_artist_id IS NULL OR (s.artist_preference='active' AND EXISTS(SELECT 1 FROM public.artist_profile_public a WHERE a.id=s.management_artist_id::text)))) ORDER BY p.updated_at DESC,p.id COLLATE "C" ASC LIMIT 6) x;
 ELSE RAISE EXCEPTION 'Invalid section'; END IF;
 RETURN result;
END $f$;
REVOKE ALL ON FUNCTION public.artist_profile_content_candidate(bigint,text) FROM PUBLIC;
DO $$ BEGIN IF EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN GRANT EXECUTE ON FUNCTION public.artist_profile_content_candidate(bigint,text) TO service_role; END IF; END $$;
