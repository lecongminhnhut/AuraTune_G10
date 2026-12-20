BEGIN;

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
  SELECT c.song_id::text, c.artist_id::text,
         COALESCE(NULLIF(btrim(u.display_name), ''), a.name)::text,
         profile.id IS NOT NULL,
         COALESCE(c.artist_id = s.featured_artist_id, false)
  FROM credits c
  JOIN public.songs s ON s.song_id = c.song_id
  JOIN public.artists a ON a.artist_id = c.artist_id
  LEFT JOIN public.artist_profile_public profile ON profile.id = c.artist_id::text
  LEFT JOIN public.users u ON u.user_id = a.user_id AND profile.id IS NOT NULL
  ORDER BY c.song_id, COALESCE(c.artist_id = s.featured_artist_id, false), c.artist_id;
$$;

CREATE OR REPLACE FUNCTION public.catalog_song_artist_credits(p_song_ids bigint[])
RETURNS TABLE (song_id text, artist_id text, name text, is_public boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT c.song_id, c.artist_id, c.name, c.is_public
  FROM public.catalog_song_artist_credit_roles(p_song_ids) c
  ORDER BY c.song_id::bigint, c.is_featured, c.artist_id::bigint;
$$;

REVOKE ALL ON FUNCTION public.catalog_song_artist_credit_roles(bigint[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.catalog_song_artist_credits(bigint[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_song_artist_credit_roles(bigint[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.catalog_song_artist_credits(bigint[]) TO service_role;

COMMIT;
