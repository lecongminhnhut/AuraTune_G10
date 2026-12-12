-- Catalog-reviewed labels used by Feature 123.
BEGIN;

ALTER TABLE public.songs ADD COLUMN IF NOT EXISTS is_instrumental boolean;

CREATE TABLE IF NOT EXISTS public.song_catalog_tags (
  song_id bigint NOT NULL REFERENCES public.songs(song_id) ON DELETE CASCADE,
  tag_key text NOT NULL CHECK (tag_key = 'indie-viet'),
  matches boolean NOT NULL,
  PRIMARY KEY (song_id, tag_key)
);

COMMENT ON COLUMN public.songs.is_instrumental IS
  'Catalog-reviewed vocal classification. NULL means the recording has not been reviewed.';
COMMENT ON COLUMN public.song_catalog_tags.matches IS
  'Catalog-reviewed membership. A missing row means the tag has not been reviewed for the song.';

ALTER TABLE public.song_catalog_tags ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.song_catalog_tags FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.song_catalog_tags TO service_role;

CREATE OR REPLACE FUNCTION public.song_workflow_filter_evidence(p_song_id bigint)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = pg_catalog, public AS $$
  SELECT NULLIF(jsonb_strip_nulls(jsonb_build_object(
    'instrumental', song.is_instrumental,
    'indieViet', tag.matches
  )), '{}'::jsonb)
  FROM public.songs AS song
  LEFT JOIN public.song_catalog_tags AS tag
    ON tag.song_id = song.song_id AND tag.tag_key = 'indie-viet'
  WHERE song.song_id = p_song_id;
$$;

REVOKE ALL ON FUNCTION public.song_workflow_filter_evidence(bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.song_workflow_filter_evidence(bigint) TO service_role;

COMMIT;
