-- Restore the approved playlist visibility transition and serialize concurrent track writes.
-- Apply after 008_playlist_schema_alignment.sql and 009_playlist_collaboration_preserve_visibility.sql.

BEGIN;

CREATE OR REPLACE FUNCTION public.reorder_playlist_songs(p_playlist_id bigint, p_song_ids bigint[])
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  membership_count integer;
BEGIN
  -- Use the playlist row as a mutex so complete-order writes are applied in sequence.
  PERFORM 1
  FROM public.playlists
  WHERE playlist_id = p_playlist_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Playlist not found' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*) INTO membership_count
  FROM public.playlist_songs
  WHERE playlist_id = p_playlist_id;

  IF coalesce(array_length(p_song_ids, 1), 0) <> membership_count
     OR (SELECT count(DISTINCT requested.song_id)
         FROM unnest(p_song_ids) AS requested(song_id)) <> membership_count
     OR EXISTS (
       SELECT 1
       FROM unnest(p_song_ids) AS requested(song_id)
       WHERE NOT EXISTS (
         SELECT 1
         FROM public.playlist_songs ps
         WHERE ps.playlist_id = p_playlist_id
           AND ps.song_id = requested.song_id
       )
     ) THEN
    RAISE EXCEPTION 'Invalid playlist order' USING ERRCODE = '22023';
  END IF;

  -- Move positions out of the indexed range first, then apply the requested order.
  UPDATE public.playlist_songs ps
  SET sort_order = 1000000 + requested.position - 1
  FROM unnest(p_song_ids) WITH ORDINALITY AS requested(song_id, position)
  WHERE ps.playlist_id = p_playlist_id
    AND ps.song_id = requested.song_id;

  UPDATE public.playlist_songs ps
  SET sort_order = requested.position - 1
  FROM unnest(p_song_ids) WITH ORDINALITY AS requested(song_id, position)
  WHERE ps.playlist_id = p_playlist_id
    AND ps.song_id = requested.song_id;

  UPDATE public.playlists
  SET updated_at = now()
  WHERE playlist_id = p_playlist_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.append_playlist_songs(
  p_playlist_id bigint,
  p_song_ids bigint[],
  p_user_id text
)
RETURNS bigint[]
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  requested_song_id bigint;
  next_order integer;
  added_song_ids bigint[] := ARRAY[]::bigint[];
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

      added_song_ids := array_append(added_song_ids, requested_song_id);
    END IF;
  END LOOP;

  IF cardinality(added_song_ids) > 0 THEN
    UPDATE public.playlists SET updated_at = now() WHERE playlist_id = p_playlist_id;
  END IF;

  RETURN added_song_ids;
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_playlist_song(p_playlist_id bigint, p_song_id bigint)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  remaining_song_ids bigint[];
BEGIN
  PERFORM 1
  FROM public.playlists
  WHERE playlist_id = p_playlist_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Playlist not found' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.playlist_songs
  WHERE playlist_id = p_playlist_id AND song_id = p_song_id;

  SELECT array_agg(song_id ORDER BY sort_order, song_id)
  INTO remaining_song_ids
  FROM public.playlist_songs
  WHERE playlist_id = p_playlist_id;

  PERFORM public.reorder_playlist_songs(p_playlist_id, remaining_song_ids);
END;
$$;

-- Enabling collaboration makes the playlist public. Disabling it revokes member
-- access without changing the current visibility or removing playlist songs.
CREATE OR REPLACE FUNCTION public.set_playlist_collaboration(p_playlist_id bigint, p_enabled boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  UPDATE public.playlists
  SET is_collaborative = p_enabled,
      status = CASE WHEN p_enabled THEN 'Public' ELSE status END,
      updated_at = now()
  WHERE playlist_id = p_playlist_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Playlist not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT p_enabled THEN
    DELETE FROM public.playlist_shared_users
    WHERE playlist_id = p_playlist_id;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.reorder_playlist_songs(bigint, bigint[]) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.append_playlist_songs(bigint, bigint[], text) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.remove_playlist_song(bigint, bigint) FROM public, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_playlist_collaboration(bigint, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reorder_playlist_songs(bigint, bigint[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.append_playlist_songs(bigint, bigint[], text) TO service_role;
GRANT EXECUTE ON FUNCTION public.remove_playlist_song(bigint, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_playlist_collaboration(bigint, boolean) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
