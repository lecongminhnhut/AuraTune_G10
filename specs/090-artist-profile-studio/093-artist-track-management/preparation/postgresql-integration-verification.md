# PostgreSQL integration verification

**Local evidence only; shared rollout remains blocked.** Existing proposal documents are preserved. No shared database or media provider was contacted.

## Environment and isolation

Branch `090-artist-profile-studio-implementation`, commit `2a80ac0c5d90276841b053aee61554d139bb6e45`; Node 26.13.0, npm 11.20.0, Docker 29.3.1 / Docker Desktop 4.68.0, Linux ARM64 PostgreSQL **17.12**, image `postgres:17-alpine`. Host `psql`, `postgres` and `initdb` were not found in PATH. The historical harness uses 17-alpine; this does not assert the shared server version. Session container `auratune-follow-092-codex-session` used `--network none`, no published ports or mounts, synthetic password and databases; `pg_isready` passed. `docker stop` removed the `--rm` container and a name-filtered `docker ps -a` returned no container. No pre-existing resources were removed. Docker image cache was retained.

## Migration and privilege evidence

A separate `foundation_fixture` database loaded the synthetic schema extracted from [foundation compatibility test](../../../../src/backend/tests/foundation-compatibility.test.js). Existing cluster roles came from the concurrency harness. The source schema models the supplied owner evidence but does not certify all live constraints, policy, roles or data. Exact files 003_artist_visibility, 004_artist_profile_read_policy, 005_artist_follows and 006_artist_studio_reads were fed in order to `psql -X -v ON_ERROR_STOP=1`; each emitted BEGIN/COMMIT and exited zero. 005 emitted the expected existing relation notice. Legacy Artist visibility and management owner remained NULL; selected original audio, play count, one history row, follow PK/FKs, and session FK to users.id remained. Two expected triggers and six security-definer functions were present. This was not a full source-schema/data comparison or proof of all existing identity defaults.

A 006 rerun explicitly failed: `ERROR: column "management_artist_id" of relation "songs" already exists` (psql exit 3). The new connection ended with its transaction uncommitted; a post-failure data query was not performed, so do not claim separately verified rollback in real PostgreSQL. Other negative scenarios and explicit rollback checks remain PGlite evidence only.

Fixture roles were LOGIN-less, INHERIT=true, with no explicit membership grants; initial BYPASSRLS=false. RLS was enabled and FORCE RLS=false on examined tables. Function owner was postgres, all six functions `SECURITY DEFINER` with empty search_path. Effective privilege inspection: anon lacked songs SELECT and view SELECT; authenticated lacked follow SELECT; service_role retained songs SELECT and view SELECT. Anon and authenticated lacked Studio/follow RPC execute; service_role had Studio/read and follow set/list but not internal authorize/trigger functions. `SET ROLE anon; SELECT * FROM songs` failed permission denied; `SET ROLE authenticated; SELECT artist_studio_read(...)` failed permission denied. `SET ROLE service_role` returned Studio identity id 7; direct songs SELECT returned zero rows with RLS and no fixture policies. After explicitly setting service_role BYPASSRLS, direct SELECT returned one row. This is a deliberate representative assumption, not a claim about live Supabase. PUBLIC privileges, role inheritance paths beyond no fixture memberships, existing policies and actual deployment roles require further assessment. No production security certification is claimed.

## Existing PostgreSQL concurrency harness

`env -i PATH="$PATH" HOME="$HOME" FOLLOW_PG_CONTAINER=auratune-follow-092-codex-session npm run test:follow:concurrency`: **5 PASS, 0 FAIL, 0 SKIP**. Existing unmodified test definitions create independent docker-exec psql connections, observe lock waits and cover opposing follows, duplicate timestamp preservation, rollback, hide ordering, refollow and FK behavior. They do **not** cover session revocation races or lock-wait expiry; these remain unverified on real PostgreSQL. The general suite intentionally skips the five opt-in cases; the separate execution above is their evidence.

## Cross-feature access review

All paths below are backend mediated unless stated; [supabaseClient.js](../../../../src/database/supabaseClient.js) uses configured service-role key or a service key fallback, whose actual privileges are unverified. No direct Supabase client import was found in `src/frontend/src`; deployed browser clients and other repositories require independent inventory. The 003 NULL default can remove existing Artist identities from the new public view; 006 revokes browser song privileges and defaults legacy preference hidden. No individual consumer below has been proved compatible by a real integration run.

| Group | Source/function and dependency | Impact and owner coordination |
|---|---|---|
| 010 | `authRepository.js` db.findUserById/findSessionById: users/sessions | Distinct IDs and role/grant mapping; review auth/session owners. |
| 020 | `HomePage.jsx` via content APIs and `catalogRepository.js` loadCatalog | Artist availability and filtered catalog changes require Home owner review. |
| 030 | `searchRepository.js` createSearchRepository; `semanticCatalogRepository.js` getRows/getArtistNames: songs/artists | Separate queries do not universally enforce the new visibility policy; legacy/public filtering and row counts need Search review. |
| 040 | `songRepository.js` findSongById/listCatalogSongs; `songController.js` streamSong | Normalization does not enforce Artist preference/admin restriction; legacy/managed eligibility and stream access require Player coordination. |
| 050 | `PlayerContext.jsx` usePlayer and queue consumers use playback APIs | Queue new-start availability and skip semantics depend on 040. |
| 060 | `playlistRepository.js` getSongs, song lookups | Song grants and eligibility can change playlist entries/counts; legacy rows must remain accessible. |
| 070 | `historyRepository.js` findListeningAnalysis and song metadata | Source song visibility, preserved history FKs and schema naming need review. |
| 080 | `albumRepository.js` findAlbumDetails | Embedded songs query may not apply new policy; album owner to review eligibility and counts. |
| 090 | `artistRepository.js` findPublicArtistById uses artist_profile_public; `followArtistRepository.js`/`artistTrackRepository.js` invoke backend RPCs | Visibility NULL means no automatic publication; ensure separate legacy track handling and private access. |
| 100 | `preferenceSignalRepository.js` getUserPreferenceSignals reads follows; `catalogRepository.js` loadCatalog reads songs/artists | Service-role access and legacy/owned filtering require recommendation owner review. |
| 110 | Admin/moderation boundaries and `songs.admin_restricted` | Confirm Admin client/privileges and independent restriction; actual end-to-end enforcement unverified. |
| 120 | `catalogHydrationService.js` hydrateCandidate and agent services consume catalog APIs | May propagate stale eligibility or audio references; coordinate with agent and player owners. |

Legacy tracks have NULL management ownership and hidden default preference; any consumer that filters by preference without first distinguishing unowned legacy rows can hide the catalog. Conversely, existing `songRepository.js` ignores Artist preference and restriction and can expose managed unavailable tracks. Evidence is source inspection, not complete dynamic cross-feature proof; function-level traces and deployed access patterns need owner review.

## Regression

Commands ran in indicated backend/frontend directory with `env -i PATH="$PATH" HOME="$HOME"`:

| Command | Pass | Fail | Skip |
|---|---:|---:|---:|
| backend `npm run test:artist-profile` | 7 | 0 | 0 |
| backend `npm run test:artist-migrations` | 8 | 0 | 0 |
| backend `npm run test:follow` | 13 | 0 | 0 |
| backend `node --test tests/studio-authorization.test.js tests/artist-track-repository.test.js` | 9 | 0 | 0 |
| backend `node --test tests/foundation-compatibility.test.js` | 7 | 0 | 0 |
| backend `npm test` | 287 | 0 | 5 |
| frontend `npm run test:artist-profile` | 7 | 0 | 0 |
| frontend `npm run test:follow` | 14 | 0 | 0 |
| frontend `node --import ./tests/register-loader.js --test src/services/sessionApiClient.studio.test.js src/pages/Studio/StudioPage.test.jsx src/hooks/useArtistTracks.test.js src/services/artistTrackService.test.js` | 8 | 0 | 0 |
| frontend `npm test` | 154 | 0 | 0 |

Frontend `npm run build` passed with chunk-size warning. Full backend skips five opt-in cases; their separate real execution is recorded above.

## Decision and remaining work

Local mutation implementation may begin in a bounded test-first area: validate rights, MP3 metadata and duration using synthetic inputs and no shared services, after precise rights-field semantics are reviewed. This does not authorize production mutation enablement. Shared rollout is BLOCKED on independent review/authorization, real deployment schema, ACL/RLS/role-inheritance and browser-client inventory, negative real-PostgreSQL rollback tests, session-revocation/expiry concurrency, legacy catalog and all listed owner coordination, and a verified backup/recovery plan. No task checkbox was changed.
