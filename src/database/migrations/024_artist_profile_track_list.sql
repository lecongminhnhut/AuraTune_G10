BEGIN;

CREATE OR REPLACE FUNCTION public.artist_profile_tracks(p_artist_id bigint, p_offset integer, p_limit integer)
RETURNS TABLE (
  song_id text, title text, album_id text, album_title text, image_url text,
  duration text, play_count text, management_artist_id text, artist_preference text,
  audio_url text, file_url text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH credited_songs AS (
    SELECT c.song_id FROM public.artist_song_credits c WHERE c.artist_id = p_artist_id
    UNION
    SELECT s.song_id FROM public.songs s WHERE s.featured_artist_id = p_artist_id
  ), play_totals AS (
    SELECT h.song_id, count(*) AS plays
    FROM public.listening_history h
    JOIN credited_songs c ON c.song_id = h.song_id
    GROUP BY h.song_id
  )
  SELECT s.song_id::text, s.title::text, s.album_id::text, a.title::text,
         COALESCE(s.image_url, a.image_url)::text, s.duration::text,
         COALESCE(p.plays, 0)::text, s.management_artist_id::text, s.artist_preference::text,
         to_jsonb(s)->>'audio_url', to_jsonb(s)->>'file_url'
  FROM credited_songs c
  JOIN public.playable_catalog_songs s ON s.song_id = c.song_id
  LEFT JOIN public.albums a ON a.album_id = s.album_id
  LEFT JOIN play_totals p ON p.song_id = s.song_id
  WHERE EXISTS (SELECT 1 FROM public.artist_profile_public ar WHERE ar.id = p_artist_id::text)
    AND lower(COALESCE(to_jsonb(s)->>'status', '')) NOT IN ('hidden', 'inactive', 'deleted')
  ORDER BY COALESCE(p.plays, 0) DESC, s.release_date DESC NULLS LAST, s.song_id
  LIMIT least(greatest(p_limit, 1), 100) OFFSET greatest(p_offset, 0);
$$;

REVOKE ALL ON FUNCTION public.artist_profile_tracks(bigint, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.artist_profile_tracks(bigint, integer, integer) TO service_role;

COMMIT;
