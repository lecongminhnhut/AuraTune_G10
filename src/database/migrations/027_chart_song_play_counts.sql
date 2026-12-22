-- Group 020 (Home and Charts, 021-FR-013, 024-FR-003): plays per song, counted in the database.
-- The backend used to read play rows and count them itself, so a read that stopped early gave
-- wrong totals. This function returns one row per played song: every play is counted and only
-- the totals leave the database.
-- The source is public_play_events (022), not listening_history: a listener who deletes their own
-- history does not remove a public play.
-- p_since = NULL counts all plays; otherwise plays at or after p_since.
-- Requires 022_public_play_count_events.sql. Read-only and safe to re-run.

BEGIN;

CREATE OR REPLACE FUNCTION public.chart_song_play_counts(p_since timestamptz DEFAULT NULL)
RETURNS TABLE(song_id text, play_count bigint)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT e.song_id::text, count(*)::bigint
  FROM public.public_play_events e
  WHERE p_since IS NULL OR e.played_at >= p_since
  GROUP BY e.song_id
  ORDER BY e.song_id
$$;

-- Only the backend (service role) reads play events (022).
REVOKE ALL ON FUNCTION public.chart_song_play_counts(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chart_song_play_counts(timestamptz) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
