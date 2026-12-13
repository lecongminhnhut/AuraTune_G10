-- Preserve bigint song identifiers through PostgREST JSON serialization.
BEGIN;

DROP FUNCTION public.append_playlist_songs(bigint, bigint[], text);

CREATE FUNCTION public.append_playlist_songs(
  p_playlist_id bigint,
  p_song_ids bigint[],
  p_user_id text
)
RETURNS text[]
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  requested_song_id bigint;
  next_order integer;
  added_song_ids text[] := ARRAY[]::text[];
BEGIN
  PERFORM 1
  FROM public.playlists
  WHERE playlist_id = p_playlist_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Playlist not found' USING ERRCODE = 'P0002';
  END IF;

  FOREACH requested_song_id IN ARRAY coalesce(p_song_ids, ARRAY[]::bigint[]) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM public.playlist_songs
      WHERE playlist_id = p_playlist_id AND song_id = requested_song_id
    ) THEN
      SELECT coalesce(max(sort_order), -1) + 1 INTO next_order
      FROM public.playlist_songs
      WHERE playlist_id = p_playlist_id;

      INSERT INTO public.playlist_songs
        (playlist_id, song_id, sort_order, added_by_user_id)
      VALUES
        (p_playlist_id, requested_song_id, next_order, p_user_id);

      added_song_ids := array_append(added_song_ids, requested_song_id::text);
    END IF;
  END LOOP;

  IF cardinality(added_song_ids) > 0 THEN
    UPDATE public.playlists SET updated_at = now() WHERE playlist_id = p_playlist_id;
  END IF;

  RETURN added_song_ids;
END;
$$;

REVOKE ALL ON FUNCTION public.append_playlist_songs(bigint, bigint[], text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.append_playlist_songs(bigint, bigint[], text) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
