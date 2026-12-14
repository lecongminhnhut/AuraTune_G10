# Feature 112 content moderation — delivery evidence

Date: 2026-12-13. Branch: `110-admin-management-implementation`. HEAD: `e4aa83b543e9b7db468eb67053d7b84596f922e0`.

## Delivered result and requirement status

**Implemented and fixture-verified:** Admin song directory; literal search and restriction filters; deterministic server-side 20-row pages; minimal private upload-rights projection; durable restriction/restoration and required/default reasons; transactional duplicate/concurrency/rollback handling; owning Artist reason visibility; real moderation UI with safe pending/error/retry/session states; current catalog and new-playback eligibility integration. Feature 111 and Group 090 regressions pass.

**Full Feature 112 acceptance remains partial.** Terminal Admin deletion is explicitly disabled. Shared provider/deployment behavior, complete legacy rights/timestamps, independent review and the disputed global playback-stop interpretation are not accepted by these fixtures.

| Requirement | Disposition |
| --- | --- |
| FR-001–006, 008–015 | Delivered Admin directory/rights/restriction/restore, current database authority, minimal projections, validation, missing/deleted-target errors, empty/failure states. Restore changes only the Admin layer. |
| FR-007 | **Blocked for terminal Admin deletion.** Reversible delisting is delivered under the recorded newer owner policy; DELETE is registered but disabled, with no deletion control. |
| FR-016–020 | Existing boundaries preserved. No account/role management, stats, prior-approval workflow, reports, AI review, notifications, physical media deletion or full audit UI/API introduced. Minimal private transition events retain moderation reasons across restoration. |
| FR-021–025 | Verified through disposable SQL/repository/API/player tests: public catalog exclusion, new streaming denial, preserved personal history, owning Artist reason privacy, no self-unrestriction or visibility bypass. Live provider URLs/caches and production playback activation remain unverified. |
| FR-026 | Implemented literal title/Artist search, AND restriction filter, default both, fixed 20, reset-on-filter, source timestamp descending/nulls last then numeric ID ascending. **Legacy timestamp completeness remains a source-quality limit**; unknown times are not fabricated. |
| FR-027 | Delivered no-op reason/event preservation, serialized successful processing, rollback and terminal-row restore rejection. Missing-target terminal DELETE semantics remain blocked with the entire disabled action. |
| FR-028–029 | Restriction, Artist-hidden/profile-hidden, missing/unavailable and pending terminal deletion are distinguished. UI confirmation follows the current user's explicit request; restoration is direct. Default reason is the recorded copyright literal. A separate terminal-removal workflow is not claimed complete. |
| FR-030 | Track rows, play counters, historical events, playlist/follow/ownership links, provider references and moderation transition events are preserved. New app playback is blocked/skipped; no claim of revoking known external URLs or forcibly stopping all active streams. |

Recorded owner decision PA4-D06 and UC-110-005 select reversible, non-destructive delisting and preserved history. The implementation uses the independent `admin_restricted` layer for that operation. It does not reinterpret `deleted_at` as reversible or resurrect deleted songs. The latest user instruction authorizes reason/confirmation dialogs. Older/global hard-stop versus already-open-stream wording is retained as a review limit, not silently resolved by changing existing streaming behavior.

## Implemented API contracts

See [behavioral contract](./contracts/content-moderation.md#implemented-slice--2026-12-13) and [OpenAPI 3.0.3](./contracts/content-moderation.openapi.yaml).

| Endpoint | Contract |
| --- | --- |
| GET `/api/v1/admin/songs` | Optional `q` (trimmed, up to 200 chars), `restricted=true|false`, `page` (positive decimal, at most 1,000,000). Unknown/repeated/structured values rejected. Non-deleted rows; literal case-insensitive title OR Artist-name match AND filter; 20 rows. Returns `songs,page,page_size,has_more,capabilities.terminalDelete:false`. |
| PUT `/api/v1/admin/songs/:id` | Positive PostgreSQL bigint ID as a string. `{action:'restrict',reason?:string}` or `{action:'restore'}`. Effective restriction reason is nonblank, trimmed, max 1000 chars; omission defaults to `Vi phạm bản quyền`. Explicit blank/null/non-string is invalid; restore rejects a reason. Unknown metadata/ownership fields rejected. |
| PUT acknowledgement | `id,changed,adminRestricted,moderationReason,artistPreference`. Desired-state duplicate is 200 with `changed:false`, without replacing the first reason or adding another event. Restore clears the active reason only, retaining its history internally. |
| DELETE `/api/v1/admin/songs/:id` | **Disabled.** Current database Admin authorization still required; authorized valid requests receive 403/FORBIDDEN. No physical or terminal deletion happens. |
| GET `/api/v1/studio/me/tracks` | Existing Artist-only capability gains nullable `moderationReason` for the actual owner's currently restricted non-deleted tracks. No Admin identity, private upload declaration or provider reference is added. |

Only current unbanned database Admins with valid stored sessions may manage content. Signed sessionless/expired/revoked credentials and token-role fallback cannot authorize an action. Feature 111's database authorization is reused before work and after song-lock waits. The shared four-field envelope and 400/401/403/404/500 error vocabulary are retained; database failures never become empty/success responses. Admin/Studio responses use private/no-store. Mutations do not auto-replay after auth/network failure; uncertain outcomes clear the list and require an explicit reload before a new action.

Directory items expose only song/Artist identity and state, source timestamp and allowlisted declared rights. Management ownership is explicit and separate from album attribution. Rights contain only type/source/permission/attribution requirement/attribution; absent declarations are null, retrieval errors fail rather than fabricate absence. These are declarations, not independent legal verification. No CSV-to-song rights linkage is guessed.

## Migration and prerequisites

The inventory ended at 017. New migration: [018_admin_content_moderation.sql](../../../src/database/migrations/018_admin_content_moderation.sql).

Prerequisites are the existing auth/catalog schema and Group 090 foundations 003–006, private upload operations from 015, and Feature 111 authorization from 017. Existing songs/albums/artists and their reviewed canonical bigint keys must already exist. The end-to-end fixture additionally applies 013 lifecycle and 014 Artist content to verify their integration; these capabilities retain their own rollout prerequisites/gates.

Migration 018 adds:

- Nullable `songs.moderation_reason` with nonblank/length validation.
- A private `song_moderation_events` table recording only successful restriction/restore transitions and their reason. No full audit service/UI, Admin-private identity or public event endpoint.
- Transaction-bound `admin_song_list` and `admin_song_moderate` functions.
- An existing Studio-read wrapper that retains Group 090's authorization/projection and adds current actual-owner reasons. The pre-wrapper function is renamed and direct execution revoked so it is not an alternate privileged surface.
- Browser/PUBLIC execution denied; service role receives only the reviewed wrapper capabilities. Direct event-table reads/writes are denied to browser and service roles; definer-owned functions perform required event writes.

All writes are narrow. The migration does not change Artist preference/linkage, ownership, `deleted_at`, source/rights, provider references, counters, history or playlist/follow relationships. Song-row locks serialize Admin and Artist operations; event/state/reason writes roll back together. Events retain the song FK without cascading historical deletion. Duplicate operations add no event. No provider SDK is invoked.

Source ordering uses existing `songs.uploaded_at` or `songs.created_at` where available. Missing times sort last; no current-time backfill or upload-reservation timestamp is represented as a song upload. Review legacy timestamp quality before claiming complete upload-order acceptance.

**Not applied to shared Supabase.** Migration deployment, privileges, legacy data and the Studio wrapper require independent review/team authorization. It is a one-time migration; no reset/rollback of shared data is performed or supplied as an automatic action.

## Changed files in this Feature 112 turn

Created:

- [migration 018](../../../src/database/migrations/018_admin_content_moderation.sql).
- [adminSongRepository.js](../../../src/backend/repositories/adminSongRepository.js), [adminSongRoutes.js](../../../src/backend/routes/adminSongRoutes.js).
- [admin-content-moderation.test.js](../../../src/backend/tests/admin-content-moderation.test.js), [admin-content-postgres.test.js](../../../src/backend/tests/admin-content-postgres.test.js), [adminSongDatabase.mjs](../../../src/backend/tests/fixtures/adminSongDatabase.mjs).
- [AdminSongsPanel.jsx](../../../src/frontend/src/pages/Admin/AdminSongsPanel.jsx), [adminSongApi.js](../../../src/frontend/src/services/adminSongApi.js), [adminSongsController.js](../../../src/frontend/src/services/adminSongsController.js), [playbackEligibility.js](../../../src/frontend/src/services/playbackEligibility.js).
- [AdminSongsPanel.test.jsx](../../../src/frontend/src/pages/Admin/AdminSongsPanel.test.jsx), [StudioModeration.test.jsx](../../../src/frontend/src/pages/Studio/StudioModeration.test.jsx), [adminSongApi.test.js](../../../src/frontend/src/services/adminSongApi.test.js), [adminSongsController.test.js](../../../src/frontend/src/services/adminSongsController.test.js), [playbackEligibility.test.js](../../../src/frontend/src/services/playbackEligibility.test.js), [useAudioPlayer.moderation.test.js](../../../src/frontend/src/hooks/useAudioPlayer.moderation.test.js).
- [Chromium journey](../../../src/frontend/e2e/adminSongs.spec.js), [browser harness](../../../src/frontend/e2e/fixtures/adminSongs.html), [OpenAPI contract](./contracts/content-moderation.openapi.yaml), this report.

Modified:

- [server.js](../../../src/backend/server.js): register moderation routes/transport errors while preserving Feature 111.
- [artistTrackRepository.js](../../../src/backend/repositories/artistTrackRepository.js), [artistTrackService.js](../../../src/frontend/src/services/artistTrackService.js), [StudioPage.jsx](../../../src/frontend/src/pages/Studio/StudioPage.jsx): safe current own-track reason projection/display.
- [songRepository.js](../../../src/backend/repositories/songRepository.js): filter eligibility before public pagination; allow the existing multi-song metadata lookup to use its caller's database client.
- [albumRepository.js](../../../src/backend/repositories/albumRepository.js): exclude unavailable album tracks using the existing public predicate and actual manager visibility; never project raw internal fields.
- [playlistRepository.js](../../../src/backend/repositories/playlistRepository.js): pass the repository database client into its existing metadata lookup, preserving the stored relationships.
- [songController.js](../../../src/backend/controllers/songController.js), [searchController.js](../../../src/backend/controllers/searchController.js), [homeRoutes.js](../../../src/backend/routes/homeRoutes.js), [albumRoutes.js](../../../src/backend/routes/albumRoutes.js): fresh eligibility responses; managed and legacy app stream responses use no-store.
- [useAudioPlayer.js](../../../src/frontend/src/hooks/useAudioPlayer.js), [songApi.js](../../../src/frontend/src/services/songApi.js), [homeApi.js](../../../src/frontend/src/services/homeApi.js), [searchApi.js](../../../src/frontend/src/services/searchApi.js): fresh reads and bounded new-start/replay/resume/queue revalidation; preserve ongoing stream behavior.
- [AdminPage.jsx](../../../src/frontend/src/pages/Admin/AdminPage.jsx): add moderation tab; preserve Users, overview and read-only catalog.
- [homeCharts.test.js](../../../src/backend/tests/homeCharts.test.js): require no-store rather than old 60-second freshness.
- [contract](./contracts/content-moderation.md), [tasks](./tasks.md): delivered technical slice and scoped progress; historical external-review gates remain unapproved.

Existing Feature 111 changes/migration 017 and unrelated work were preserved. No package manifest, lockfile, credentials or environment file was edited in this turn.

## Verification results

Node 26.13.0; npm 11.20.0. Tests use synthetic identities and actual migration SQL in disposable PGlite/PostgreSQL. External HTTP/fetch is blocked during the full backend suite, with shared Supabase disabled. No live provider mutation or shared-account acceptance run occurs.

| Check | Result |
| --- | --- |
| Full backend regression suite, one full run | **423 PASS, 0 FAIL, 25 SKIP**; 448 tests |
| Full frontend regression suite, one full run | **256 PASS, 0 FAIL** |
| Independent PostgreSQL 17 concurrency/privilege run | **5 PASS, 0 FAIL** |
| Chromium moderation journey plus Feature 111 regression | **2 PASS, 0 FAIL** |
| Final targeted backend freshness/integration follow-up | **38 PASS, 0 FAIL** |
| Final targeted frontend freshness/player follow-up | **11 PASS, 0 FAIL** |
| Final production build | **PASS**; existing large-bundle warning remains |
| `git diff --check` | **PASS** |

The full-suite results include six new moderation API/SQL/integration cases and fourteen new frontend cases. Default backend skips include the five opt-in Feature 112 PostgreSQL checks, which were run and passed separately. Other optional provider/database/decoder checks retain their configured skips; none is claimed passed. Existing Feature 111 and Group 090 tests remain in the full suites.

Final review found Home's old 60-second response-cache allowance after the full run. That gap was corrected with no-store response/request handling; the affected Home/catalog/moderation and frontend/player suites were run separately afterward, then the production bundle was rebuilt. Full suites were not repeatedly rerun for this narrow, covered follow-up.

Commands, from the relevant package directory:

```sh
# Backend: shared services disabled; non-loopback HTTP/fetch denied.
SUPABASE_URL='' SUPABASE_SERVICE_ROLE_KEY='' SUPABASE_SERVICE_KEY='' \
GOOGLE_APPLICATION_CREDENTIALS='' FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
NODE_OPTIONS='--import=./tests/fixtures/localOnlyNetwork.mjs' npm test

# Dedicated cached postgres:17-alpine container, network none, no mounted data.
ADMIN_SONG_PG_CONTAINER=auratune-moderation-112-local node --test tests/admin-content-postgres.test.js

# Frontend
npm test
npm run build
SUPABASE_URL='' SUPABASE_SERVICE_ROLE_KEY='' SUPABASE_SERVICE_KEY='' \
GOOGLE_APPLICATION_CREDENTIALS='' node --test --test-concurrency=1 e2e/adminSongs.spec.js e2e/adminUsers.spec.js
```

Focused follow-up suites: backend `homeCharts.test.js`, `admin-content-moderation.test.js`, `song-public-playback-readiness.test.js`; frontend `homeApi.test.js`, `playbackEligibility.test.js`, `useAudioPlayer.moderation.test.js` through the existing JSX loader. Results overlap the full suite and must not be summed as unique test counts.

Independent PostgreSQL tests force actual lock waits between separate connections: duplicate and opposing actions, Artist preference versus Admin restrictions, Artist terminal deletion versus Admin restore, actor demotion/revocation, transaction/event failure rollback and private grants. They apply the real auth, Group 090, 017 and 018 migrations; they do not mock persistence.

## Chromium and cross-feature evidence

Chromium executes the real moderation component/API/repositories over disposable SQL: search target → inspect declared license → confirm custom-reason restriction → independently read saved reason → verify public catalog exclusion and 410 stream denial → open actual owner Studio with reason → open another Artist Studio without that reason → restore → verify 206 controlled-byte streaming → reload owner Studio without the cleared active reason → inject write failure → explicit retry → replace session and verify private list clearing. Feature 111's existing directory/ban/unban browser journey also passes. These are component integration journeys with synthetic accounts, not deployed-login or complete cross-browser acceptance.

| Surface | Evidence and limits |
| --- | --- |
| Home/charts/new-album tracks | Actual repository catalog filtering and Home regression tests; no-store freshness follow-up. |
| Search | Actual search repository filters current SQL rows before slicing; fresh request/response behavior. |
| Artist Profile | Actual PostgreSQL `artist_profile_content` excludes the restricted owned song after proving it was present before. The disposable readiness setting is enabled only for that controlled-media fixture, not production. |
| Albums | Actual album repository excludes restricted/hidden/deleted or non-public-managed tracks using current SQL rows. |
| Playlists | Actual repository suppresses unavailable playback metadata; stored playlist-song links remain unchanged. |
| Recommendations | Current eligible catalog feeds production general/mood hydration; restricted candidate is rejected, legacy eligible candidate retained. Full recommendation regressions pass. Live model/provider behavior is not separately exercised. |
| Listening History | Personal historical row remains and exposes `is_active:false` metadata, without reason/rights/provider details. No counters/events are deleted. |
| Player/Queue | Managed-byte API rejects fresh requests after restriction and permits eligible restoration. Real player engine tests revalidate buffered replay, skip unavailable candidates with a bounded loop, cancel late intents and preserve existing ongoing playback. |
| Artist ownership/visibility | Own-only reason; non-owner cannot see it. Artist preference writes cannot clear Admin restriction. Admin restore cannot publish Artist-hidden content. Deleted tracks return not-found on restore. Legacy unowned rows retain their existing eligibility rules. |

## Remaining business decisions and deployment blockers

1. Terminal Admin deletion remains disabled; do not mark terminal-delete acceptance criteria complete. Reversible delisting is delivered without physical deletion or deleted-row restoration.
2. Owner sources contain tension between immediate active-queue removal/global hard-stop and allowing an already-started stream to finish. Existing open streams are preserved; new starts/repeats/resumes and subsequent queue candidates are checked. No global real-time interruption mechanism is invented.
3. Known legacy public provider URLs may remain directly accessible outside AuraTune. They were not modified or revoked. Authenticated managed-media production activation, provider/CDN cache behavior, previously cached responses and direct-URL protection require separate authorized verification/rollout. No provider-level protection is claimed.
4. Legacy rows may lack authoritative upload timestamps or linked rights declarations. Unknown values are displayed honestly; no rights or historical timestamps are manufactured. Review source coverage before full list/rights acceptance.
5. Independent migration/schema/grant/Studio-wrapper review and team authorization are required before shared deployment. Full production-login, browser breadth, performance and live provider acceptance remain unverified. Feature 111 role changes and Admin-target unban remain explicit independent unresolved requirements.

## Final Git and environment state

Branch/HEAD are unchanged from the top of this report. All Feature 112 edits/new files above remain uncommitted and unstaged, alongside preserved Feature 111 work. No reset, discard, stash, branch switch, commit or push occurred.

Original unrelated changes remain: modified root `package.json` and `src/backend/scripts/bulkUploadAudio.js`; untracked `reports/`, upload/preparation scripts and their tests. They were not overwritten or incorporated into moderation work. Environment/credential files were not changed or printed. Shared Supabase was not migrated; Cloudinary assets were not touched. The dedicated disposable PostgreSQL container is removed after verification.
