BEGIN;

ALTER TABLE public.songs
  ADD COLUMN featured_artist_id bigint,
  ADD CONSTRAINT songs_featured_artist_id_fkey
    FOREIGN KEY (featured_artist_id)
    REFERENCES public.artists (artist_id);

COMMIT;
