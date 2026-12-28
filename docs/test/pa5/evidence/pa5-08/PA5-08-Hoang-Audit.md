# PA5-08 — Studio, Admin and media-storage verification audit

_Performed by: Thái Hoàng, Reviewed by: Nguyễn Khánh Đăng, Edited by: []_

| Field | Record |
|---|---|
| Project | AuraTune_G10 — Group 10, PA5, M0 |
| Task | PA5-08 / A3 (D-30, D-32), P0 |
| Task owner | Thái Hoàng (Member D, 24120316; student ID confirmed by owner against group roster on 2026-12-28) |
| Prepared by | ChatGPT, AI-assisted source and evidence audit on behalf of the task owner |
| Independent reviewer | Nguyễn Khánh Đăng; initial review received; revised report sign-off pending. Additional review: Lê Công Minh Nhựt. [PR #135](https://github.com/lecongminhnhut/AuraTune_G10/pull/135) |
| Due | 2026-12-28 18:00 ICT |
| Baseline | `main` at `e0ce9f6c967d088a2d774747b264eb02333528ad` (verified 2026-12-28) |
| Jira | [SCRUM-218](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-218), Highest, assigned to Thái Hoàng, due 2026-12-28; open pending review |
| Disposition | Audit and handoff prepared; actual shared-service acceptance remains BLOCKED/PENDING. Not a declaration of 160 passed cases. |

## 1. Scope and conclusion

Reviewed all 16 assigned use-case specifications (090-001–008, 110-001–008), all six Spec Kit quickstarts (091–093, 111–113), selected implementation paths, opt-in integration cases, historical completion reports and the latest CI baseline. This task inventories and classifies evidence and open scope decisions before PA5-17 (160 cases), PA5-22 (fixes and regression) and PA5-31 (execution). It does not replace those tasks.

There is substantial implemented and fixture-tested functionality; however, the shared Supabase/Cloudinary deployment is not certified. Studio upload is enabled only by one of two non-production integration runtimes described in §6; several lifecycle/metadata operations also have environment guards. Role changes and system/demo reset remain without the required implementation. The shared comment delete endpoint already exists, but its current-Admin security boundary needs verification. Admin track statistics lack an approved inventory definition. PA4-D06 already establishes reversible, history-preserving Admin removal, disabled terminal Admin deletion, four statistics cards and retained-event Plays. Permanent deletion if later proposed, open-stream interpretation, Tracks inventory and unsupported auxiliary metrics remain unresolved. Do not mark these features passed on the basis of successful aggregate CI alone.

**Evidence labels:** CODE = implementation inspected; CI = automated evidence on the pinned baseline; FIXTURE = locally executed isolated component test; OPEN = unapproved requirement; BLOCKED = unavailable environment or disabled path; PENDING = case-level/manual/shared-service result not obtained. A source observation or mocked RPC response is not a successful real user journey.

## 2. Evidence provenance and test results

- Pinned [main commit](https://github.com/lecongminhnhut/AuraTune_G10/commit/e0ce9f6c967d088a2d774747b264eb02333528ad), merge of PR #132. GitHub connector retrieved 162 relevant files at the exact SHA (a scoped source snapshot, not a full checkout). The direct Git fetch attempt failed certificate verification; TLS verification was not disabled. The owner's MacBook folder was not accessed or modified.
- [PR #92](https://github.com/lecongminhnhut/AuraTune_G10/pull/92), merge `bad8f6093812eaafaf94fa7a01dc3315254182b3`; [PR #95](https://github.com/lecongminhnhut/AuraTune_G10/pull/95), merge `9395ead3c2e2aada79e13a8ddf8d1a2565398439`; [PR #118](https://github.com/lecongminhnhut/AuraTune_G10/pull/118), merge `7b136ca9c65b1938ba13ce10b4cfa42b3f5a12b8`. The latter redesigns public Artist and dashboard UI, and adds dashboard event/time-window behavior. Historical PR evidence is not equivalent to current browser verification.
- Official team planning: `pa5/ke-hoach/hoang.md` (PA5-08, PA5-17, PA5-22 and PA5-31) from supplied plan; PA5 assignment A3. Historical evidence: `specs/110-admin-functions/group-110-completion-report.md`, `docs/test/local-validation-2026-12-16.md`; opt-in sources `src/backend/tests/group110-integration-postgres.test.js`, `src/frontend/e2e/group110.spec.js`. Treat older runs as historical only.

| Evidence | Environment | Outcome | Limit |
|---|---|---|---|
| [GitHub Actions run #163](https://github.com/lecongminhnhut/AuraTune_G10/actions/runs/52229716468), pinned main | CI, backend | 558 pass, 0 fail, 25 skipped (583 total) | Whole project; several actual PG/audio opt-ins skipped |
| Artist visibility migration in CI | CI | 8 pass | Separate migration checks |
| Frontend CI | CI | 413 pass, 0 fail; build passed | Not manual browser or shared-service validation |
| Supabase/Firebase integration CI | Local service integration in CI | 5 pass, 0 fail | Not the group's hosted Supabase/Cloudinary |
| Existing `studio-metadata-validation.test.js` | Isolated partial source, Node v24.24.0 | 7 pass, 0 fail | Pure validation rules |
| Supplemental `pa5-08-fixture-probes.mjs` | Isolated partial source, injected database transports | 12 pass, 0 fail | Component-only; no SQL or actual network calls |
| Synthetic MP3 + byte-bound checks | Local FFmpeg/FFprobe v7.1.6, file and range parser | Decode and first/last/out-of-bounds checks passed | No HTTP call, Cloudinary write, or actual Studio upload |
| Attempt to run original upload validation/audio-decode files | Partial source without dependencies | 2 test files could not load (`file-type` absent) | No assertions in those files executed; not a diagnosed application failure |
| Shared Supabase, Cloudinary, real browser | User confirmed common environment; no credentials/authorized isolated fixture runtime supplied | BLOCKED/PENDING | No shared write, read-back, reset, role change or production request performed |

The 7+12 checks are separate from CI totals, not 19 completed PA5 functional cases. CI has real fixture coverage of ownership, follow isolation, permissions, moderation and controlled streaming; its green status does not certify skipped or deployment-disabled paths. Raw local logs and supplemental probe source are linked in §8. [Backend job log](https://github.com/lecongminhnhut/AuraTune_G10/actions/runs/52229716468/job/161514522279) and its [selected case-level excerpt](ci-163-backend-selected.log) support the specific PASS/SKIPPED statuses below. These statuses refer only to CI #163, not to the formal PA5-17 case results.

## 3. Inventory of 16 use cases

All cases below require the actual PA5 case IDs and results in PA5-17/31. Status here describes the evidence, never final acceptance.

| UC | Scope | Current evidence / classification | Required closure |
|---|---|---|---|
| 090-001 | View public Artist profile | CODE + CI. Public identity, content and visibility/privacy checks; public Artist redesign in #118. | Check anonymous/signed-in roles, hidden/nonexistent equivalence, distinct eligible featured top-five, albums/official playlists, error vs empty; align expanded all-song listing with 091 acceptance. |
| 090-002 | Follow or unfollow Artist | CODE + CI + FIXTURE dispatch/denial. Authenticated owner and target forwarded; hidden relationship retention and server order designed/tested. | Shared fixture two devices, verify one row per account/artist, hidden owner removal, no leak/count inference, ordering and re-auth. |
| 090-003 | View followed artists | CODE + CI + FIXTURE dispatch. Own-list scope and order. | Verify authoritative persisted time DESC, tie ID ASC, account isolation and hidden exclusion after reload. |
| 090-004 | Access Artist Studio dashboard | CODE + CI. Linked Artist authority, own track list, post-#118 7/30-day and lifetime metrics. | Verify Studio actor/artist linkage, catalog/status/counts/zero-unavailable and denied roles against approved DB fixture. |
| 090-005 | Upload audio track | CODE + CI + FIXTURE; BLOCKED shared. **CI PASS:** `rights confirmation is explicit`; `recorded rights cases require explicit declarations`; `injected upload HTTP path reconciles a lost commit response and avoids duplicate uploads`; `invalid rights, provider failure and unknown commit do not delete media`; `provider failure reconciles a concurrently committed operation without deleting media`; `managed uploader requests authenticated non-overwriting media and exposes only object identity`; `managed uploader fails closed when the provider returns public media`; `upload repository maps authorized operations to RPCs and rejects unsafe errors`; `size is separate from audio content`; `bounded MPEG frame inspection rejects malformed bytes`. **CI SKIPPED:** `actual app multipart upload persists once, reconciles and streams controlled bytes`; `upload migration reserves, authorizes, finalizes and preserves legacy data`; `authorized reservation, fenced upload and atomic new song finalization`; `concurrent reservation is unique`; `conditional lease acquisition and stale token`; `concurrent authorized reservation retries return the same operation`; `invalid transition, rollback and committed immutability`; `direct table access denied`; `candidate functions denied to browser and service roles`; `real synthetic CBR, VBR, mono, stereo, MPEG 2 and ID3 decode`; `reject non-MP3, empty, truncated and corrupt audio regardless of labels`; `concurrent validation is bounded and releases slots`. Local MP3 decode and two range-parser probes passed separately, not an HTTP upload. | Approve deployment-safe managed upload; rights, metadata, object identity, read-back, actual HTTP Range, progress/time and reconciliation; run skipped multipart, SQL and decoder cases in an approved isolated environment. |
| 090-006 | Edit track metadata | CODE + CI + FIXTURE pure validation and service forwarding; production guard. | Verify Artist A's own track and owned album; reject B/Admin/expired actor, unchanged owner/audio/play count and read-back; measure accepted latency. |
| 090-007 | Hide or unhide track | CODE + CI + FIXTURE forwarding; activation guard. | Enable only approved environment; separately exercise Artist hide versus Admin restriction, fresh catalog and queue eligibility, unchanged media/history. |
| 090-008 | Delete track from Studio | CODE + CI + FIXTURE forwarding; activation guard. | Confirm/cancel, durable soft delete, no resurrection/new play, unrelated rows unchanged, preserve history/media as specified. |
| 110-001 | View and search users | CODE + CI + FIXTURE list RPC args/error mapping. | Current DB Admin session, all other roles denied, stable paging/filter, no private/secret fields. |
| 110-002 | Ban user account | CODE + CI + FIXTURE ban RPC args. Current DB session protections and reason; self/other-Admin protections. | Confirm authorized target policy; atomic ban+session revocation, login paths, rollback/concurrency and public-media non-effect. |
| 110-003 | Unban user account | CODE + CI + FIXTURE unban args. Existing sessions not automatically revived. | Verify target scope (especially other Admin), fresh login after unban, old tokens remain invalid, duplicates safe. |
| 110-004 | Manage user roles | OPEN + missing required role-write operation. 111 FR-022 conditional/pending. | Team approval, current-authority atomic role change, no self-escalation, target policy, session revocation and no implicit artist-link creation. |
| 110-005 | Moderate platform tracks | CODE + CI + FIXTURE. **CI PASS:** `Admin session/database authorization covers reads, mutations and disabled deletion`; `directory excludes deleted rows, pages/filter/search before slicing, and projects declared rights without private data`; `durable reasons, duplicates and Artist/Admin independence preserve ownership and history`; `invalid/missing/deleted targets and terminal deletion never mutate or resurrect`; `moderation excludes public catalog/search/albums before pagination and denies fresh streams; restore respects legacy eligibility`; `reason/event persistence failure rolls back flags and duplicate actions add no events; private RPCs are denied to browser roles`. **CI SKIPPED:** `independent transactions serialize duplicate/opposing moderation and preserve first reason on no-op`; `Artist preference and Admin restriction cannot overwrite each other under concurrency`; `terminal Artist deletion wins against a later Admin restore; no resurrection or historical deletion`; `current actor demotion/revocation and failure rollback cannot acknowledge moderation`; `public profile filtering, minimal owner reason and private privilege boundaries use real PostgreSQL`. | PA4-D06 oracle: reversible Admin restriction/restore, retained history and no terminal Admin deletion. Verify reason/confirmation, current authority, concurrency, history, owner Studio privacy and catalog/new-playback eligibility without changing Artist hide. A future terminal-delete workflow and active-stream interpretation remain open. |
| 110-006 | Moderate platform comments | CODE + CI for shared Group 040 endpoint; OPEN current-Admin authority and scope. Not wholly missing. | Verify current database-backed authority incl. expired/revoked/banned/demoted cases; confirm allowed list/navigation, own/other comment, reply preservation and no side effects. |
| 110-007 | View platform statistics | CODE + CI + FIXTURE. **CI PASS:** `SQL full aggregates, lifecycle retention, partial failures, zero, authorization and grants`; `repository fails closed and maps database authority without exposing diagnostics`; `HTTP endpoint denies anonymous, invalid, expired, sessionless and non-Admin credentials`. **CI SKIPPED:** `real PostgreSQL exact aggregates, retained events, partial source failure and browser-role denial`. PA4-D06: four cards; Users, public Artists and retained Plays have defined oracles; Tracks remains unavailable. | Recompute the three confirmed formulas independently using the complete authoritative source; verify retained-event mutations, zero vs unavailable, read-only behavior, authorization and performance. Approve Tracks predicate and auxiliary metric definitions before testing a numeric value; run skipped PostgreSQL case. |
| 110-008 | Manage system and demo reset | OPEN + missing dedicated System/AI setting/reset path. | Written scope decision and isolated sandbox only; unauthorized request leaves data unchanged. No reset on common Supabase/Cloudinary. |

## 4. Spec Kit scenario crosswalk

All six quickstarts contain 88 enumerated V-scenarios. They are scenario groups, not 88 individually executed results and not a substitute for the official 160-case design.

| Quickstart | Cases | Evidence themes and coverage to retain | Outstanding gates |
|---|---:|---|---|
| 091 Artist profile | V01–V10 (10) | identity/privacy V01–02/V10; selection/album/playlist V03–05; empty/failure/races/navigation V06–09 | exact 091 feature selection vs #118 all-song presentation; browser and source oracle |
| 092 Follow artist | V01–V14 (14) | follow/list V01–04; privacy V05–07; no-op/uncertainty/races V08–12; count/security V13–14 | concurrency/read-back, count rule, direct API and account-switch journey |
| 093 Artist track management | V01–V16 (16) | identity/catalog V01–02; real upload/validation/rights V03–07; lifecycle/access V08–10; fault/auth/races V11–13; cross-feature/privacy/timing V14–16 | deployed upload and lifecycle activation, real provider and Range, current authority, UX timing |
| 111 User management | V01–V15 (15) | directory/filter/bans V01–08; role V09; races/failure/privacy/peer/browser V10–15 | U02/U05 role policy, actual sessions/concurrency, independently read DB |
| 112 Content moderation | V01–V17 (17) | current Admin/list/rights V01–04; restrict/restore V05–06; removal/deletion V07–08; owner/catalog/queue/history V09–12; concurrency/errors/scope/browser V13–17 | PA4-D06 reversible removal oracle; future terminal-delete scope, open-stream interpretation, current Admin and post-write catalog/playback |
| 113 Platform stats | V01–V16 (16) | authority/scope/counts V01–07; zero/failure/freshness/races/privacy/performance V08–13; read-only/System/browser V14–16 | PA4-D06 four-card/retained-event oracle; Tracks and auxiliary metric definitions, independent DB evidence, sandbox reset (P11) |
| **Total** | **88** | Prior generated scenarios for case design, not formal execution | PA5-17 must allocate 10 IDs to each of 16 UCs (160) |

## 5. Main implementation paths and risk notes

Relevant paths are relative to the pinned repository. Use the exact baseline, rather than assuming prior-PR behavior still holds.

| Concern | Source path / evidence | Review finding |
|---|---|---|
| Identity, public visibility and lists | `src/backend/tests/artist-profile-identity.test.js`, `artist-profile-content-api.test.js`, `artist-profile-content-postgres.test.js`; `src/frontend/src/pages/Artist/ArtistPage.jsx` | Test parent privacy on all four reads, not just HTML. Featured top five and expanded complete eligible public list are distinct views; agree whether carousels/listing follow original 091 acceptance. |
| Follow | `src/backend/repositories/followArtistRepository.js` and 092 quickstart | Injected test proves caller/target RPC contract, not persisted relation or race result. |
| Artist Studio | `src/backend/routes/studioRoutes.js`, `src/backend/repositories/artistDashboardRepository.js`, `src/frontend/src/pages/Studio/ArtistDashboardPage.jsx`; CI `studio-authorization.test.js`, `studio-metadata-mutation.test.js`, `studio-lifecycle.test.js` | Current Artist/owner checks must be evaluated on real identity, not UI visibility; metadata and lifecycle paths remain environment gated. |
| Upload | `src/backend/server.js`, `studioRoutes.js`, `src/backend/services/cloudinaryStorageService.js`, `src/backend/scripts/verifyStudioCloudinary.mjs`, `src/backend/tests/studio-upload-integration.test.js`, `managed-cloudinary-upload.test.js` | Managed local service is not a general shared-project upload runtime; see section 6. |
| Playback | `src/backend/controllers/songController.js`, `src/backend/utils/httpRange.js`; controlled stream tests in CI | Range parser is separate from provider byte fetch, HTTP status, auth and catalog/queue/replay behavior. |
| Admin users | `src/backend/routes/adminUserRoutes.js`, `src/database/migrations/017_admin_user_management.sql`; `admin-user-postgres.test.js`, `admin-user-login.test.js` | List and ban/unban exist; write-role missing. Strict session RPC and atomic ban/revocation must not be bypassed. |
| Admin tracks | `src/backend/routes/adminSongRoutes.js`, `src/database/migrations/018_admin_content_moderation.sql`; `admin-content-postgres.test.js` | Reversible separate Admin restriction exists; terminal delete intentionally denied. Artist hidden flag and moderation are separate. |
| Comments | `src/backend/routes/commentRoutes.js`, `src/backend/controllers/commentController.js`, `src/backend/middleware/authMiddleware.js` | Shared DELETE endpoint allows current request's Admin or comment owner; parent soft delete preserves replies. Generic auth middleware can have optional session and fallback identity/role paths. Treat strict current-Admin behavior as a security review risk, not as a confirmed exploitable bypass. |
| Stats | `src/backend/routes/adminStatsRoutes.js`, `src/backend/repositories/adminStatsRepository.js`, `src/database/migrations/019_admin_platform_statistics.sql`, `admin-stats-postgres.test.js` | Counts current extant account rows and public artists; plays use distinct retained valid history events. Track inventory intentionally unavailable. Artist dashboard `public_play_events` is not the Admin retained-event Plays source; Admin Plays is not a lifetime counter. Separate unavailable and trusted zero. |
| Opt-in | `src/backend/tests/group110-integration-postgres.test.js`, `src/frontend/e2e/group110.spec.js` | Use local/disposable harness only unless approved isolated target. CI skips are not passes; older completion reports do not prove current hosted schema. |

Migration prefix reuse exists (e.g. `019_admin_platform_statistics.sql` and `019_playable_catalog.sql`); verify full migration identity, dependencies and actual applied schema before any migration. Do not run a bulk migration against shared Supabase merely because a file is present.

## 6. Media handling, test fixture and boundaries

### Verified locally

A 1-second synthetic silent MP3 was generated solely for test use, with no external recording. FFprobe: MP3, 44,100 Hz mono, duration 1.044898 s (encoder padding), 17,179 bytes. FFmpeg decode succeeded. SHA-256:
`6437f57616b26a3cd5ac29f7b8ce03611e460aac15711efa6667a03890a34dd7`.
Local range parser accepted the first 16 bytes (0–15), last 16 bytes (17163–17178) and rejected an out-of-bounds start. Six range syntaxes/error boundaries are also covered by the two supplemental parser tests. This does not establish HTTP 206/416 response headers or remote storage.

### Deployment blockers

- [`server.js` at the pinned baseline, lines 41–53](https://github.com/lecongminhnhut/AuraTune_G10/blob/e0ce9f6c967d088a2d774747b264eb02333528ad/src/backend/server.js#L41-L53) configures two independent integration runtimes:
  - `localRuntime`: when `STUDIO_LOCAL_CONTAINER` is set, the [disposable fixture factory](https://github.com/lecongminhnhut/AuraTune_G10/blob/e0ce9f6c967d088a2d774747b264eb02333528ad/src/backend/tests/fixtures/localUploadRuntime.mjs) checks non-production and a container name matching `auratune-093-foundation-[a-z0-9-]+`. It uses Docker/PostgreSQL fixture data rather than Supabase. It does **not** require `STUDIO_MANAGED_LOCAL_ENABLED`.
  - `managedRuntime`: when `STUDIO_MANAGED_LOCAL_ENABLED === 'true'`, it requires non-production and a parsed `SUPABASE_URL` hostname in the source allowlist `localhost`, `127.0.0.1`, `::1`; otherwise startup throws. It constructs the repository, managed uploader and media adapter. It does **not** require `STUDIO_LOCAL_CONTAINER`.
  - If both runtimes initialize successfully, [the Studio route at line 122](https://github.com/lecongminhnhut/AuraTune_G10/blob/e0ce9f6c967d088a2d774747b264eb02333528ad/src/backend/server.js#L122) uses `localRuntime || managedRuntime`, so localRuntime wins. Setting both does not bypass either initialization guard. Without either valid upload runtime, the default Studio route has no managed upload service and POST returns 503. Neither path certifies shared or production upload. Do not bypass the guards or substitute generic media upload: it does not prove managed Studio identity, rights, metadata and persistence.
- Metadata editing is guarded outside production; lifecycle also requires `STUDIO_LIFECYCLE_ENABLED=true` and non-production runtime. Frontend upload and lifecycle controls depend on their respective `VITE_STUDIO_UPLOAD_ENABLED` / `VITE_STUDIO_LIFECYCLE_ENABLED` flags. A frontend button alone cannot establish backend capability.
- Cloudinary candidate adapter implements authenticated, non-overwriting media and validates provider result; controlled playback rejects unauthorized/invalid availability and parses ranges. Whether the group's actual provider object and persisted DB metadata satisfy those decisions is unknown. Existing raw/legacy URLs, already opened streams, continuation vs new replay, play queues and cross-feature visibility require separate evidence.
- There is a submission-pending label; no measured binary transfer progress evidence was produced. For 093 SC-002, measure the actual timing/progress contract after real upload is safely enabled.

### Safe real-storage acceptance checklist (PA5-22, not executed)

1. Obtain approval from team owner for a named isolated/staging fixture project or isolated fixture namespace with cleanup, explicit Artist A/B and Admin test accounts, permission boundaries, and current schema/migration list. Do not use normal student accounts or user media. No credentials in reports or logs.
2. Use the synthetic MP3 above with unique test identifiers and rights confirmation. Verify correct Artist identity, owner-linked row, title/genre/duration/album, authenticated Cloudinary object ID and storage metadata via authorized read-back. Record redacted API response and provider/DB corroboration; confirm no duplicates and no partial public row after deliberate bounded failures.
3. Read the managed backend playback endpoint with `Range: bytes=0-15` and `Range: bytes=-16`; assert 206 and exact Content-Range/length/bytes; unsatisfiable bounds return 416. Compare bytes to the stored/served test object. No raw provider URL disclosure. Test legitimate initial play vs new start/replay after restrictions.
4. Capture states before/after Artist hide/unhide, Admin restrict/restore, Artist delete. Test owner/nonowner, active/expired/revoked sessions, role and public catalog/search/queue/playlist behavior. The two visibility layers must not overwrite one another; histories remain under approved policy.
5. Clean up only confirmed fixture objects and rows using a reviewed script. No mass delete, reset or migration on the common environment. Abort if ownership, isolation or read-back cannot be proved. Do not run `verifyStudioCloudinary.mjs` on the shared provider without explicit review of its upload/delete scope.

## 7. Confirmed decisions and outstanding decisions before PA5-17/22

### 7.1 PA4-D06 expected results to use in PA5-17

The team already decided the following; these are **expected results**, not freshly executed PA5 cases. Sources: [PA4-D06 and S05/S06/S10](https://github.com/lecongminhnhut/AuraTune_G10/blob/e0ce9f6c967d088a2d774747b264eb02333528ad/docs/requirements/use-case-model.md), [Feature 112 delivery evidence](https://github.com/lecongminhnhut/AuraTune_G10/blob/e0ce9f6c967d088a2d774747b264eb02333528ad/specs/110-admin-functions/112-content-moderation/implementation-results.md), [Group 110 completion report](https://github.com/lecongminhnhut/AuraTune_G10/blob/e0ce9f6c967d088a2d774747b264eb02333528ad/specs/110-admin-functions/group-110-completion-report.md) and [Nhựt's PR #135 review](https://github.com/lecongminhnhut/AuraTune_G10/pull/135#pullrequestreview-6527268778).

| UC / test intent | Confirmed oracle |
|---|---|
| 110-005 Admin removal | Reversible delisting through independent `admin_restricted`; no physical deletion, no change to `deleted_at`, no override of Artist preference. Track, play counters, retained history, playlist/ownership links, provider references and reason history are preserved. Restrict requires a valid reason; omitted reason defaults to `Vi phạm bản quyền`. Duplicate desired state preserves first reason; restore clears active restriction/reason only. |
| 110-005 terminal Admin deletion | No enabled UI control; authorized valid DELETE returns 403/FORBIDDEN and leaves source rows unchanged. Artist-deleted rows must not be resurrected. New starts/replays/queue candidates respect eligibility; already-open-stream global-stop scope is still open. |
| 110-007 Users | Count all extant account rows once by unique canonical user_id, all roles and ban states, no guests/deleted accounts. |
| 110-007 Artists | Count public Artist profiles from the Group 090 `artist_profile_public` view, not accounts with Artist role. |
| 110-007 Tracks | Fourth card is in scope; authoritative inventory predicate (including hidden/restricted/deleted and legacy rows) is unresolved. Until approved, unavailable, not an invented number or zero. |
| 110-007 Plays | Count distinct retained `listening_history.history_id` with required user/song/time present, without current eligibility join or invented threshold. Clear/purge/physical FK cascade reduces retained count; soft delete, hide, restriction and ban do not remove retained events. This is not lifetime plays; do not use song counters or public-play-event totals. |
| 110-007 source failure / freshness | Distinguish trusted zero from unavailable per metric. Successful counts from their SQL statement snapshot with database calculation time; open/manual refresh, UTC+7, strict Admin authorization, no scope expansion to unsupported auxiliary cards. |

### 7.2 Remaining decision ledger

| ID | Priority | Owner / reviewer to consult | Decision requested and acceptance |
|---|---|---|---|
| D08-01 | P0 | Nhựt + Đăng | 110-004/U02/U05: allowed role transitions and target policies (self, other Admin, banned target), atomic persisted authority and revocation; existing artist linkage not silently created. Until approved, role write unavailable, no mutation. |
| D08-02 | P0 | Nhựt + Đăng + Huy | PARTLY CLOSED by PA4-D06: reversible removal, preserved history, disabled terminal Admin DELETE and default reason are expected results in §7.1. OPEN only: future permanent-removal scope (if proposed), physical object/data retention and exact already-open-stream/global-stop interpretation; confirm cross-feature behavior without overriding Artist hide. |
| D08-03 | P0 | Đăng + Khoa/Huy (Group 040 coordination) | 110-006: reuse existing comment delete or require Admin global list? Guarantee current Admin authority on peer delete, expired/revoked/banned/demoted denial, safe errors and parent/reply behavior. Existing endpoint is evidence; security negative tests still required. |
| D08-04 | P0 | Nhựt + Đăng | PARTLY CLOSED by PA4-D06: four-card scope and Users, public Artists and retained-event Plays oracles in §7.1. OPEN: exact Tracks inventory predicate (including hidden/restricted/deleted/legacy and union) and unsupported auxiliary hints (locked/Artist-role/hidden-removed/demo; any additional requested metrics). Verify complete independent DB oracle; no invented zeros. |
| D08-05 | P0 | Nhựt + Đăng | 110-008/P02/P11: AI toggle behavior and authorized demo reset scope/actor, dry run and isolation. If scope not approved, document blocked; never reset common service. |
| D08-06 | P0 | Nhựt + Đăng + Huy | Approve deployment and safety design for 090-005/006/007/008; storage auth, service flags, environment, migrations, cleanup, actual HTTP Range and post-mutation cross-feature semantics. |
| D08-07 | P1 | Đăng + Huy | Agree 091 featured vs expanded song-list scope, eligibility and visibility ordering after #118; verify post-upload/profile and all-list behaviors distinctly. |

The confirmed sub-decisions are sourced from existing team decisions, not newly approved on the team's behalf. All remaining open items require owner/reviewer disposition, date and evidence before downstream implementation/acceptance.

## 8. Handoff and next actions

- **Đăng**: review this inventory and sources; approve schema/authority rules, fixture identities, current-session assertions and metric oracles before PA5-17/22.
- **Huy**: reconcile explicit new play, ongoing response, queue/playlist/replay, discovery and Artist/Admin visibility; validate real HTTP Range on isolated managed media.
- **Khoa / relevant comment owner**: review the cross-group comment endpoint and strict Admin authorization contract.
- **Nhựt**: approve D08-01–06 as applicable, particularly scope of System reset and isolation of real provider tests.
- **Hoàng**: use evidence to design 160 cases in PA5-17; implement approved fixes/regression in PA5-22; run reviewed cases in PA5-31. Jira [SCRUM-218](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-218) created for PA5-08, assigned to Hoàng with 28 Dec due date and Highest priority. No PA5 sprint was created; mapping remaining PA5 work is PA5-04, not this task.
- Canonical placement: `docs/test/pa5/evidence/pa5-08/`. One report only, with reviewable evidence files rather than a redundant ZIP. Initial reviewers reported different local line-ending/checksum observations; the GitHub blob and extracted original report were identical LF bytes in this review environment. The revised canonical report has changed content intentionally.
- Evidence: [metadata test log](pa5-08-metadata-test.log), [fixture probe source](pa5-08-fixture-probes.mjs), [probe test log](pa5-08-fixture-probes.log), [initial dependency-load failure](pa5-08-initial-attempt.log), [silent MP3](pa5-08-synthetic.mp3), [media validation log](pa5-08-media-fixture.log), [CI #163 selected case-level log](ci-163-backend-selected.log), [historical AI addendum](PA5-08-AI-log-addendum.md).
- Required PA5-44 handoff: [Member D AI log](../../../../ai-log/AI_log_4.md) is the official template-based record. The historical addendum is retained only as original evidence; it does not replace the official log. Record final review before closing Jira.

### Reproduce the isolated evidence safely on macOS

From the checked-out PR branch containing this evidence directory, use a clean detached worktree at the pinned SHA (do not expose or copy any .env). The baseline has the code, but not this later evidence:

```zsh
git status --short --branch
AUDIT_EVIDENCE="$(git rev-parse --show-toplevel)/docs/test/pa5/evidence/pa5-08"
test -f "$AUDIT_EVIDENCE/pa5-08-fixture-probes.mjs" || exit 1
git fetch origin main
git worktree add --detach ../auratune-pa5-08-check e0ce9f6c967d088a2d774747b264eb02333528ad
cd ../auratune-pa5-08-check
node --test src/backend/tests/studio-metadata-validation.test.js
node --test "$AUDIT_EVIDENCE/pa5-08-fixture-probes.mjs"
# Optional local decode of the included synthetic fixture:
ffprobe -v error -show_entries stream=codec_name,sample_rate,channels:format=duration,size -of json "$AUDIT_EVIDENCE/pa5-08-synthetic.mp3"
ffmpeg -v error -i "$AUDIT_EVIDENCE/pa5-08-synthetic.mp3" -f null -
shasum -a 256 "$AUDIT_EVIDENCE/pa5-08-synthetic.mp3"
```

The metadata test and supplemental injected probes need no shared-service configuration. Install exact dependencies via the repository lockfiles in a clean fixture environment for upload-validation/audio-decode test files. Read environment and cleanup gates in the opt-in scripts before executing them; never point the opt-in harness at shared resources. Re-run on a newer main if updated and record the new SHA, keeping old evidence distinct.

## 9. Review checklist

- [x] Identify baseline, six generated quickstarts, 16 UC specifications and prior PRs/opt-in evidence.
- [x] Record environment-specific CI and local probe results without conflating tests and formal cases.
- [x] Generate and decode permitted isolated media fixture; verify parser byte bounds locally.
- [x] Classify role management, comments, stats, track moderation, system/reset and storage blockers.
- [x] Create/assign PA5-08 on Jira; set Highest and due date.
- [x] Record initial [Nhựt review](https://github.com/lecongminhnhut/AuraTune_G10/pull/135#pullrequestreview-6527268778) and [Đăng review comment](https://github.com/lecongminhnhut/AuraTune_G10/pull/135#issuecomment-8143149772); address documented corrections, keeping CI PASS/SKIPPED separate.
- [x] Hoàng confirms personal review of the PA5-08 report (owner-reported on 2026-12-28 in response to the review follow-up; new revision remains available for final review).
- [x] Hoàng confirms local MacBook main synchronized with origin/main (owner-reported on 2026-12-28; AI did not independently access the MacBook or verify its SHA).
- [x] Hoàng confirms student ID 24120316 matches the group roster (owner-reported on 2026-12-28); Member D assignment is verified in [team contract](https://github.com/lecongminhnhut/AuraTune_G10/blob/e0ce9f6c967d088a2d774747b264eb02333528ad/docs/management/team-contract.md).
- [ ] Đăng independently signs off on the revised report and remaining decision ledger.
- [ ] Team approves isolated real-service test environment and scope; complete downstream PA5-22 checks.
- [ ] Actual shared-service and browser functional cases are executed/recorded under the applicable later tasks.

**Sign-off:** Prepared and revised with AI assistance, 2026-12-28. Initial reviews received; owner confirmed personal review, main sync and student ID on 2026-12-28. Final revised-report sign-off by the reviewer and downstream environment/execution remain pending. Do not present unexecuted tests as passed.
