-- Apply eligibility before LIMIT/OFFSET so each catalog page reads only its own rows.
BEGIN;
CREATE VIEW public.playable_catalog_songs WITH (security_invoker = true) AS
SELECT s.* FROM public.songs s
WHERE s.deleted_at IS NULL
  AND NOT COALESCE(s.admin_restricted, false)
  AND COALESCE((to_jsonb(s)->>'is_active')::boolean,
               (to_jsonb(s)->>'status') = 'active', true)
  AND (s.management_artist_id IS NULL OR
       (s.artist_preference = 'active' AND EXISTS (
         SELECT 1 FROM public.artist_profile_public a WHERE a.id::text = s.management_artist_id::text
       )));
REVOKE ALL ON public.playable_catalog_songs FROM PUBLIC;
GRANT SELECT ON public.playable_catalog_songs TO service_role;
COMMIT;
