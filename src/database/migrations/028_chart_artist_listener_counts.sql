-- Group 020/070: unique listeners per artist, counted in the database over the whole period.
-- A listener who plays several songs of one artist counts once, so per-song numbers cannot be
-- added up and the distinct count has to see every event of the period.
-- The backend decides which songs are available and which artist each one belongs to (the same
-- catalog rules as the chart), and passes them as two parallel arrays. Only totals per artist are
-- returned; listener ids never leave the database.
-- Requires 022_public_play_count_events.sql and 025_public_listener_and_follower_counts.sql.
-- Read-only and safe to re-run.

BEGIN;

CREATE OR REPLACE FUNCTION public.chart_artist_listener_counts(
  p_song_ids bigint[], p_artist_ids text[], p_since timestamptz DEFAULT NULL
)
RETURNS TABLE(artist_id text, listener_count bigint)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT credited.artist_id, count(DISTINCT e.listener_id)::bigint
  FROM unnest(p_song_ids, p_artist_ids) AS credited(song_id, artist_id)
  JOIN public.public_play_events e ON e.song_id = credited.song_id
  WHERE e.listener_id IS NOT NULL AND (p_since IS NULL OR e.played_at >= p_since)
  GROUP BY credited.artist_id
  ORDER BY credited.artist_id
$$;

REVOKE ALL ON FUNCTION public.chart_artist_listener_counts(bigint[], text[], timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chart_artist_listener_counts(bigint[], text[], timestamptz) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
