-- Group 060: saving a new playlist together with its songs is one operation.
--
-- The backend used to insert the playlist and add its songs in a second step, so the request key
-- (021_playlist_idempotent_saves.sql) only said that the playlist row existed, not that the save had
-- finished. Sending a finished save again added songs back that the listener had removed since.
--
-- Here the playlist, its request key and its songs are stored in one transaction. A stored key
-- therefore always means a finished save, and sending the same key again only returns that playlist:
-- nothing is added, renamed or reordered. If anything fails, nothing is stored and the same key can
-- be used again. Two requests with one key at the same time: the second waits for the first.
--
-- Requires 008_playlist_schema_alignment.sql, 016_playlist_rpc_text_ids.sql (append_playlist_songs)
-- and 021_playlist_idempotent_saves.sql. Safe to re-run.

BEGIN;

CREATE OR REPLACE FUNCTION public.create_playlist_with_songs(
  p_user_id text,
  p_request_key text,
  p_name text,
  p_description text,
  p_cover_url text,
  p_cover_key text,
  p_song_ids bigint[]
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $function$
DECLARE
  saved_id bigint;
BEGIN
  LOOP
    INSERT INTO public.playlists
      (user_id_creator, name, description, cover_url, cover_key, status, is_official, is_collaborative, client_request_key)
    VALUES
      (p_user_id, p_name, p_description, p_cover_url, p_cover_key, 'Private', false, false, p_request_key)
    ON CONFLICT (user_id_creator, client_request_key) WHERE client_request_key IS NOT NULL DO NOTHING
    RETURNING playlist_id INTO saved_id;

    IF saved_id IS NOT NULL THEN
      PERFORM public.append_playlist_songs(saved_id, p_song_ids, p_user_id);
      RETURN jsonb_build_object('id', saved_id::text, 'created', true);
    END IF;

    SELECT playlist_id INTO saved_id
      FROM public.playlists
     WHERE user_id_creator = p_user_id AND client_request_key = p_request_key;
    IF saved_id IS NOT NULL THEN
      RETURN jsonb_build_object('id', saved_id::text, 'created', false);
    END IF;
    -- The playlist with this key was deleted between the two statements: save it anew.
  END LOOP;
END;
$function$;

REVOKE ALL ON FUNCTION public.create_playlist_with_songs(text, text, text, text, text, text, bigint[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_playlist_with_songs(text, text, text, text, text, text, bigint[]) TO service_role;

COMMIT;

NOTIFY pgrst, 'reload schema';
