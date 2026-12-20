BEGIN;

ALTER TABLE public.songs ADD COLUMN IF NOT EXISTS track_number integer;

CREATE OR REPLACE VIEW public.playable_catalog_songs WITH (security_invoker = true) AS
SELECT s.* FROM public.songs s
WHERE s.deleted_at IS NULL
  AND NOT COALESCE(s.admin_restricted, false)
  AND COALESCE((to_jsonb(s)->>'is_active')::boolean,
               (to_jsonb(s)->>'status') = 'active', true)
  AND (s.management_artist_id IS NULL OR
       (s.artist_preference = 'active' AND EXISTS (
         SELECT 1 FROM public.artist_profile_public a WHERE a.id::text = s.management_artist_id::text
       )));

CREATE OR REPLACE FUNCTION public.catalog_song_artist_credit_roles(p_song_ids bigint[])
RETURNS TABLE (song_id text, artist_id text, name text, is_public boolean, is_featured boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH credits AS (
    SELECT c.song_id, c.artist_id
    FROM public.artist_song_credits c
    WHERE c.song_id = ANY(p_song_ids)
    UNION
    SELECT s.song_id, s.featured_artist_id
    FROM public.songs s
    WHERE s.song_id = ANY(p_song_ids) AND s.featured_artist_id IS NOT NULL
  )
  SELECT c.song_id::text, c.artist_id::text, a.name::text,
         profile.id IS NOT NULL,
         COALESCE(c.artist_id = s.featured_artist_id, false)
  FROM credits c
  JOIN public.songs s ON s.song_id = c.song_id
  JOIN public.artists a ON a.artist_id = c.artist_id
  LEFT JOIN public.artist_profile_public profile ON profile.id = c.artist_id::text
  ORDER BY c.song_id, COALESCE(c.artist_id = s.featured_artist_id, false), c.artist_id;
$$;

CREATE OR REPLACE FUNCTION public.artist_profile_song_candidates(p_artist_id bigint, p_offset integer, p_limit integer)
RETURNS TABLE (song_id text, title text, management_artist_id text, artist_preference text, audio_url text, file_url text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.song_id::text, s.title::text, s.management_artist_id::text, s.artist_preference::text,
         to_jsonb(s)->>'audio_url', to_jsonb(s)->>'file_url'
  FROM public.artist_song_credits c
  JOIN public.playable_catalog_songs s ON s.song_id = c.song_id
  WHERE c.artist_id = p_artist_id
    AND EXISTS (SELECT 1 FROM public.artist_profile_public a WHERE a.id = p_artist_id::text)
    AND lower(COALESCE(to_jsonb(s)->>'status', '')) NOT IN ('hidden', 'inactive', 'deleted')
  ORDER BY s.total_plays DESC NULLS LAST, s.release_date DESC NULLS LAST, s.song_id
  LIMIT least(greatest(p_limit, 1), 100) OFFSET greatest(p_offset, 0);
$$;

REVOKE ALL ON FUNCTION public.catalog_song_artist_credit_roles(bigint[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.artist_profile_song_candidates(bigint, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_song_artist_credit_roles(bigint[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.artist_profile_song_candidates(bigint, integer, integer) TO service_role;

COMMIT;
