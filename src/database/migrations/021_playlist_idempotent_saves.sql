-- Group 060: saving a playlist several times must not create duplicates.
-- Apply after 008_playlist_schema_alignment.sql. Safe to re-run.
--
-- 1. playlists.client_request_key: one key per "create playlist" form submission. A repeated
--    submission with the same key returns the playlist created first instead of a new one.
-- 2. playlist_songs keeps one row per (playlist_id, song_id). The team ER schema declares that
--    primary key, but a database created without it may already hold duplicate rows: those are
--    removed (the oldest row is kept) before the unique index is created.

BEGIN;

ALTER TABLE public.playlists ADD COLUMN IF NOT EXISTS client_request_key text;

DO $keys$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.playlists'::regclass AND conname = 'playlists_client_request_key_check') THEN
    ALTER TABLE public.playlists ADD CONSTRAINT playlists_client_request_key_check
      CHECK (client_request_key IS NULL OR client_request_key ~ '^[A-Za-z0-9:_-]{8,120}$');
  END IF;
END;
$keys$;

CREATE UNIQUE INDEX IF NOT EXISTS playlists_creator_request_key_idx
  ON public.playlists (user_id_creator, client_request_key)
  WHERE client_request_key IS NOT NULL;

DO $membership$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_index i
    WHERE i.indrelid = 'public.playlist_songs'::regclass
      AND i.indisunique
      AND i.indpred IS NULL
      AND i.indnkeyatts = 2
      AND (SELECT array_agg(a.attname::text ORDER BY a.attname::text)
           FROM pg_attribute a
           WHERE a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey::int2[])) = ARRAY['playlist_id', 'song_id']
  ) THEN
    DELETE FROM public.playlist_songs AS duplicate
    USING public.playlist_songs AS kept
    WHERE duplicate.playlist_id = kept.playlist_id
      AND duplicate.song_id = kept.song_id
      AND (duplicate.added_at, duplicate.ctid) > (kept.added_at, kept.ctid);

    CREATE UNIQUE INDEX playlist_songs_playlist_song_idx ON public.playlist_songs (playlist_id, song_id);
  END IF;
END;
$membership$;

COMMIT;

NOTIFY pgrst, 'reload schema';
