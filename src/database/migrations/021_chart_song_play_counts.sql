-- Group 020 (Home and Charts, 021-FR-013, 024-FR-003): plays per song, counted in the database.
-- Charts and featured artists rank by listening_history. They used to read every play row
-- into the backend, which stopped at 50,000 rows. This function returns one row per played
-- song, so every play is counted and only the totals leave the database.
-- p_since = NULL counts all plays. Otherwise it counts plays at or after p_since.
-- Requires 007 (listening_history). Read-only and safe to re-run. songs.total_plays is not
-- used: it is only incremented for new listens, so it misses older history.

BEGIN;

CREATE OR REPLACE FUNCTION public.chart_song_play_counts(p_since timestamptz DEFAULT NULL)
RETURNS TABLE(song_id text, play_count bigint)
LANGUAGE sql STABLE SET search_path = '' AS $$
  SELECT h.song_id::text, count(*)::bigint
  FROM public.listening_history h
  WHERE h.song_id IS NOT NULL AND (p_since IS NULL OR h.played_at >= p_since)
  GROUP BY h.song_id
  ORDER BY h.song_id
$$;

-- Supports the period filter (last 1, 7 or 30 days) without scanning older plays.
CREATE INDEX IF NOT EXISTS idx_listening_history_played_song
  ON public.listening_history (played_at, song_id);

-- Only the backend (service role) reads play events (007).
REVOKE ALL ON FUNCTION public.chart_song_play_counts(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.chart_song_play_counts(timestamptz) TO service_role;

COMMIT;
