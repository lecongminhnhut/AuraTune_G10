# Group 110 completion and PR readiness — 2026-12-14

**Ready for independent review of the implemented slices; not full feature or production acceptance.** No new policy was approved implicitly. This final increment adds combined PostgreSQL migration/security verification and one integrated browser journey through the actual AuthPage, AppStore, AdminPage and Artist Studio. Existing working functionality was preserved.

## 1. Requirement acceptance

“Verified” below means local synthetic fixtures, not shared Supabase or live-provider verification. Requirement IDs are feature-qualified. Original specifications remain intact; engineering evidence does not approve their conflicting branches.

| Feature / requirements | Final status and evidence |
| --- | --- |
| 111 FR-001–004, 007–010, 012–017, 021 | **Implemented, locally verified:** strict current database Admin/session, safe directory projection, q/role/is_banned filters, deterministic order, 20-row pagination, validation, empty/error/denied states and target guards. API, UI, SQL and browser coverage. |
| 111 FR-005–006, 011, 016, 020 | **Implemented, locally verified for non-Admin targets:** durable required/default ban reason, atomic session invalidation, idempotence, unban, banned login denial, new login after unban, old-session non-revival. Admin-target unban remains incomplete. |
| 111 FR-018–019 | **Boundaries preserved:** no account deletion, impersonation, export, password administration or automatic Artist provisioning/ownership assignment. |
| 111 FR-022 | **Incomplete — business-policy approval required:** no role-write endpoint/control. Preserve self-change prohibition, no automatic Artist linking, durable role/session transaction and old-session non-revival when approved. |
| 111 FR-023 | **Partial:** default reason and confirmed backend success feedback delivered. Direct one-click wording conflicts with the user's required confirmation-dialog journey; existing confirmation UI preserved. No mock AppStore mutation. |
| 112 FR-001–006, 008–018, 020, 026 | **Implemented, locally verified:** safe moderation directory and authorized declared-rights projection, search/filter/order/page20, confirmed reasoned restriction, direct restoration, safe errors, strict Admin/session authorization, no metadata-edit capability. Missing legacy rights/time evidence remains explicitly unknown. |
| 112 FR-007, 019, 027–029 | **Partial:** reversible removal/restoration and ordered/idempotent operations work. Admin terminal deletion remains disabled; terminally Artist-deleted tracks are excluded and cannot be restored. Exact removal/terminal wording and one-click versus confirmation conflicts remain decisions below. |
| 112 FR-021–023, 030 | **Implemented at app boundary, locally verified:** current eligibility before public pagination; catalog/search/Artist/albums/playlists/recommendation hydration exclude unavailable content; new stream requests denied; cached replay/resume/queue starts revalidate and skip unavailable tracks; existing open playback may finish. Historical records/counters/ownership/media references preserved. Live provider/CDN direct-object and active-queue propagation beyond this app are not verified. |
| 112 FR-024–025 | **Implemented, locally verified:** actual owning Artist sees restriction state/reason only; other users receive no private reason/rights projection; Artist cannot override Admin restriction, Admin restore does not change Artist preference. |
| 113 FR-001, 003–020 | **Implemented, locally verified for confirmed metric slice:** strict Admin aggregate GET; complete account/public-Artist/retained-event counts; exact decimal strings; independent unavailable states; server timestamps; UTC+7; open/manual refresh; generation/session safety; no stale values after failure. No date filters, polling, private history or counters-as-plays. |
| 113 FR-002 | **Partial:** PA4-D06 four-card scope honored; Users, public Artists and retained plays verified. Tracks and unresolved hints are unavailable pending approved predicates. |
| 113 FR-021 | **Incomplete — business-policy approval required:** read-only scope conflicts with AI/reset controls; no browser System setters or destructive backend reset added. |
| 111/112/113 success criteria | Engineering journeys have local evidence; complete SC acceptance, production source/schema validity, broad browser/performance acceptance and shared deployment remain **not verified**. No full feature acceptance asserted. |

Exact metrics: Users = all extant users rows, once by unique canonical user_id, every role/ban state. Public Artists = existing Group 090 artist_profile_public view, not Artist-role accounts. Plays = distinct retained listening_history.history_id with required user/song/time present, no current eligibility join or new qualification threshold. Clear/purge/physical FK cascades reduce retained totals; soft deletion, hiding, restriction and ban do not remove retained events. This is **not lifetime plays**. Tracks and locked/Artist-role/hidden-removed/demo hints have no invented numeric fallback. Each successful count has its own SQL statement snapshot and subsequent database calculation time; history validity/count share one statement snapshot.

API contracts: [111](./111-user-management/contracts/user-management.openapi.yaml), [112](./112-content-moderation/contracts/content-moderation.openapi.yaml), [113](./113-platform-statistics/contracts/platform-statistics.openapi.yaml). Routes are GET users, PUT users/:id/ban, PUT users/:id/unban; GET songs, PUT songs/:id with restrict/restore; GET stats. DELETE songs/:id remains forbidden after authorization. No role-write route exists.

## 2. One remaining-decision table

| Remaining requirement | Classification | Required decision / safe current disposition |
| --- | --- | --- |
| 111 FR-022 role transitions; U02 source conflict | **Required business-policy approval** | Align newer user/artist/admin transitions with old Admin exclusions; settle other-Admin and banned-target transitions. Keep role writes disabled. If approved, no self-role change/automatic Artist ownership; atomically revoke affected sessions and preserve revocation watermark. |
| 111 Admin-target unban | **Required business-policy approval** | Ban guard does not establish unban authority; keep both Admin-target actions disabled. |
| 112 terminal Admin removal, FR-007/019/027–030 | **Required business-policy approval** | Confirm terminal action distinct from reversible restriction and reason/confirmation semantics. Prefer transaction-bound terminal soft deletion, preserved history/media/ownership and no resurrection after approval. DELETE remains disabled; no Cloudinary physical deletion. |
| 113 track inventory and hidden/removed hint | **Required business-policy approval** | Decide non-deleted/all-retained/public inventory and hidden/restricted overlap/terminal membership. Four-card decision does not settle these formulas; unavailable now. |
| 113 locked, Artist-role and demo hints | **Required business-policy approval** | Define temporary password lock versus ban, eligible role-account states and authoritative demo attribution. No invented union, guessed source or false zero. |
| 113 System AI toggle/reset, FR-021 / UC-110-008 | **Required business-policy approval** | Resolve read-only conflict and define authority, persistence, reset dataset/safety/recovery before any control. No setter/reset enabled. |
| Live provider/CDN/direct URLs; app-stream behavior versus broader interruption wording | **Deployment or verification blocker** | Verify authorized real delivery, cache/URL exposure and applicable provider controls separately. Local controlled-byte stream tests prove only the app boundary. |
| Shared schema/migration ledger, data quality, function owner/default grants, production scale and manual Chrome | **Deployment or verification blocker** | Independent target preflight and review; production verification not performed. |
| Account delete, Artist auto-linking, Admin metadata/rights edits, charts/date filters, extra Vision KPIs, physical media deletion | **Out of scope for this increment** | Do not add to close unrelated scope. System-control conflict remains a decision, not silently declared out of scope. |
| Supported independent Group 110 requirements | **Required implementation — completed locally** | No additional source-approved missing behavior identified in this final narrow review; no completed UI rebuilt. |

Sources: [111 unresolved decisions](./111-user-management/research.md), [112 contract](./112-content-moderation/contracts/content-moderation.md), [113 metric dictionary](./113-platform-statistics/data-model.md), [PA4 source decisions](../../docs/requirements/use-case-model.md), [UC-110-008](../../docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md). These sources retain conflicts; this report does not resolve them by assertion.

## 3. Final test matrix and integrated evidence

| Run | Final result |
| --- | --- |
| Full backend with external HTTP blocked | **426 PASS, 0 FAIL, 27 SKIP**, 453 tests |
| Full frontend | **258 PASS, 0 FAIL** |
| Group 110 real PostgreSQL concurrency: 111 / 112 / 113 | **4 / 5 / 1 PASS**, no failures |
| Group 090 real PostgreSQL: profile / follows / lifecycle / upload migration / candidate / actual-server upload | **1 / 5 / 1 / 1 / 7 / 1 PASS**, no failures |
| Combined Group 090 foundations + 017–019 integration | **1 PASS**, no failures |
| Chromium: Users / Moderation / Statistics / integrated actual pages | **4 PASS, 0 FAIL** |
| AI consumer regressions: lyrics visibility, recommendations, playlist generator, agent streaming | **37 PASS**, external sockets blocked, blank live credentials |
| Frontend production build | **PASS**; existing large-bundle warning remains |
| Git whitespace / staging-candidate credential-pattern checks | **PASS**; no matching private-key, Google-key, service-account or embedded database-password patterns; no secret/generated-file candidates |

All **27 skipped backend tests** were executed successfully in their separate opt-in runs: 10 existing Group 110 cases, 16 Group 090 cases, one new combined integration case. They remain skipped in the default suite because the required dedicated containers are absent by design. None is claimed passed merely because it skipped. Additional optional PostgREST transport fixtures and live-provider tests are not part of these totals; they were not executed. Acceleration models/Chroma and real AI-provider calls were not exercised. AI used a temporary minimal Python environment because system Python lacked pytest; no project dependency/lockfile changed.

[Integrated Chromium test](../../src/frontend/e2e/group110.spec.js) loads the real [AuthPage](../../src/frontend/src/pages/Auth/AuthPage.jsx), [AppStore](../../src/frontend/src/context/AppStore.jsx), [AdminPage](../../src/frontend/src/pages/Admin/AdminPage.jsx) and [StudioPage](../../src/frontend/src/pages/Studio/StudioPage.jsx) via Vite, proxied to local Express production routers/controllers/repositories. It runs against **actual PostgreSQL 17**, with disposable SQL transport adapters replacing the hosted Supabase transport, not mock business results. No token/role injection or mocked HTTP responses in this integrated journey. Media bytes are synthetic; external browser networking is denied. This is not the production server/Supabase/Cloudinary deployment topology.

The integrated journey verifies Admin password login; search and pagination; synthetic Listener ban/reason/session revocation/login rejection; unban/new login/old-session rejection; moderation persistence; public catalog/search exclusion and stream 410; actual owner Studio reason privacy; restoration preserving Artist hidden state; active restoration stream 206; deleted-track restore 404; Listener/Artist denial on all three Admin APIs; SQL-backed metrics/changed timestamp/UTC+7/partial failure/retry; logout and subsequent Listener login clear Admin values/tables. Existing per-feature browser tests additionally cover mutation failure recovery and replaced-session late responses. Group 090 SQL suites verify public profile, follow concurrency, owner lifecycle, upload fencing and actual server multipart upload with controlled bytes.

Evidence logs (temporary local files): `/tmp/auratune-group110-{backend-final,frontend-final,postgres,integration-pg-final,browser-final,ai-final,build-final}.log`. Initial fixture failures were corrected in test transport/setup: preserving SQL dollar quotes, top-level DML CTE wrapping, final-server readiness rather than temporary init server, and schema USAGE after schema reset. No production test was weakened and no application behavior was rewritten to pass fixtures.

## 4. Database integration, order and preflight

Combined [fixture](../../src/backend/tests/fixtures/group110Postgres.mjs) and [integration test](../../src/backend/tests/group110-integration-postgres.test.js) apply actual migration files to one isolated network-disabled PostgreSQL environment, followed by the integrated browser journey on that same environment. Verify initial table/identity/FK shape against the target; do not replay every numbered file alphabetically: duplicate historical numeric prefixes exist.

**New shared rollout, after existing dependencies verified: strictly 017 → 018 → 019.**

* [017_admin_user_management.sql](../../src/database/migrations/017_admin_user_management.sql): users ban reason/revocation watermark, strict Admin authorization, session trigger, directory and ban/unban functions. Requires [001_auth_tables.sql](../../src/database/migrations/001_auth_tables.sql), users.id/internal session FK and unique users.user_id/canonical identity. Cross-account id/user_id collisions block migration; do not repair by guessing. Existing banned sessions are intentionally revoked.
* [018_admin_content_moderation.sql](../../src/database/migrations/018_admin_content_moderation.sql): moderation reason/event ledger and Admin/owner-read functions. Requires 017, owner-provided catalog tables, [003_artist_visibility.sql](../../src/database/migrations/003_artist_visibility.sql), [004_artist_profile_read_policy.sql](../../src/database/migrations/004_artist_profile_read_policy.sql), [005_artist_follows.sql](../../src/database/migrations/005_artist_follows.sql), [006_artist_studio_reads.sql](../../src/database/migrations/006_artist_studio_reads.sql), and [015_artist_studio_upload.sql](../../src/database/migrations/015_artist_studio_upload.sql) for private rights declarations. It wraps the existing Studio reader; do not replace the original reader later with an older migration.
* [019_admin_platform_statistics.sql](../../src/database/migrations/019_admin_platform_statistics.sql): aggregate RPC only; requires 017, 004 public view and [007_listening_history.sql](../../src/database/migrations/007_listening_history.sql). No counters/table/backfill.

The complete fixture's explicit dependency order is: 001; owner-provided artists/albums/songs/playlists/playlist_songs baseline; 007; 003 Artist visibility; 004; 005; 006; [010_listening_history_retention_pagination.sql](../../src/database/migrations/010_listening_history_retention_pagination.sql); [012_artist_studio_metadata.sql](../../src/database/migrations/012_artist_studio_metadata.sql); [013_artist_studio_lifecycle.sql](../../src/database/migrations/013_artist_studio_lifecycle.sql); [014_artist_profile_content.sql](../../src/database/migrations/014_artist_profile_content.sql); 015; 017; 018; 019. Other same-number playlist/comment/workflow migrations are outside this dependency path; existing installed features must retain their own migration ledger. Do not create synthetic catalog tables on a shared target from the fixture.

Combined checks verify six SECURITY DEFINER functions owned by the fixture migration owner with empty search_path; service-role wrapper execution; browser-role rejection of directory/mutations/private session/ledger access; six private tables' RLS; nonblank reason constraints; distinct id/user_id compatibility; a pre-existing banned legacy account's sessions revoked at migration; legacy song fields retained; no Artist ownership reassignment. Final fixture aggregates: 30 original songs retain title/audio reference/play counter; two Artist links, one playlist relationship, one follow and retained history survive actions (two history events after synthetic insertion). Existing actual concurrency suites verify ordered account/session/song operations and rollbacks. Function owner/grants/RLS on **shared deployment are not verified**.

Run the following read-only preflight as an independently authorized target-schema reviewer. Results expose schema/aggregate information only; no account/session rows or credentials. Missing columns, collisions, unexpected policies/ownership/grants, already-applied new columns/functions or unreviewed defaults block rollout until reconciled with the migration ledger. A normal service role needs schema USAGE and the backend's existing table permissions; do not grant browser roles privileged RPC execution.

```sql
BEGIN READ ONLY;
SELECT required.table_name, required.column_name,
       columns.data_type, columns.is_nullable
FROM (VALUES
 ('users','id'),('users','user_id'),('users','role'),('users','is_banned'),
 ('user_sessions','user_id'),('user_sessions','session_id'),
 ('user_sessions','created_at'),('user_sessions','is_revoked'),
 ('user_sessions','expires_at'),('user_sessions','inactive_at'),
 ('artists','artist_visibility'),('artists','user_id'),
 ('songs','song_id'),('songs','management_artist_id'),
 ('songs','artist_preference'),('songs','admin_restricted'),('songs','deleted_at'),
 ('artist_upload_operations','rights'),('listening_history','history_id'),
 ('listening_history','user_id'),('listening_history','song_id'),
 ('listening_history','played_at')
) required(table_name,column_name)
LEFT JOIN information_schema.columns columns
 ON columns.table_schema='public'
 AND columns.table_name=required.table_name
 AND columns.column_name=required.column_name;
SELECT count(*) AS cross_account_identity_collisions
FROM public.users a JOIN public.users b ON a.user_id=b.id WHERE a.id<>b.id;
SELECT conrelid::regclass AS relation,conname,contype,
       confrelid::regclass AS referenced_relation,confdeltype
FROM pg_constraint WHERE conrelid IN
 ('public.users'::regclass,'public.user_sessions'::regclass,
  'public.songs'::regclass,'public.listening_history'::regclass);
SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class
WHERE oid IN ('public.users'::regclass,'public.user_sessions'::regclass,
 'public.oauth_links'::regclass,'public.listening_history'::regclass);
SELECT schemaname,tablename,policyname,roles,cmd FROM pg_policies
WHERE schemaname='public' AND tablename IN
 ('users','user_sessions','oauth_links','listening_history','artist_upload_operations','song_moderation_events');
SELECT oid::regprocedure AS function,pg_get_userbyid(proowner) AS owner,
       prosecdef,proconfig,proacl
FROM pg_proc WHERE pronamespace='public'::regnamespace
AND (proname LIKE 'admin_%' OR proname LIKE 'artist_studio_read%');
SELECT rolname,rolsuper,rolbypassrls,
       has_schema_privilege(oid,'public','USAGE') AS public_schema_usage
FROM pg_roles WHERE rolname IN ('anon','authenticated','service_role');
SELECT defaclrole::regrole,defaclnamespace::regnamespace,defaclobjtype,defaclacl
FROM pg_default_acl;
SELECT (SELECT count(*) FROM public.users) AS accounts,
       (SELECT count(*) FROM public.artists) AS artists,
       (SELECT count(*) FROM public.songs) AS songs,
       (SELECT count(*) FROM public.playlist_songs) AS playlist_links,
       (SELECT count(*) FROM public.listening_history) AS retained_events;
COMMIT;
```

Preflight SQL syntax and post-migration shape are tested on the disposable environment only. Before applying 018/019, check current definitions of the renamed Studio reader and PostgREST exposed schema/cache. Review migration-owned function owner/default ACLs: explicit browser-role revokes in these migrations do not approve unrelated inherited role memberships. Record baseline relationship/count checks and actual migration ledger separately on the target. Baseline schema is owner supplied, not entirely bootstrapped by this repository; mismatched FK/type/column shape is a deployment blocker.

## 5. Configuration, rollout and recovery

Required names, **no values**: backend `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (or existing `SUPABASE_SERVICE_KEY` alias), `JWT_SECRET`, `NODE_ENV`, `PORT`, `CORS_ALLOWED_ORIGINS`; frontend `VITE_API_BASE_URL`. Preserve existing optional Firebase/provider settings (`GOOGLE_APPLICATION_CREDENTIALS` or configured Firebase Admin mechanism, existing `VITE_FIREBASE_*`), AI service configuration and Cloudinary provider configuration. Group 110 introduces no new live-provider secret or mandatory System setting. Never put a service-role key in `VITE_*`. Fixture `GROUP110_*`, `ADMIN_*_PG_CONTAINER`, `STUDIO_LOCAL_CONTAINER` and test-network flags are not production configuration.

1. Independently review this slice, unresolved decisions, staging list and 017–019. Take an authorized encrypted backup/checkpoint; capture read-only target baseline and ledger. Confirm existing Group 090 managed-playback deployment eligibility/configuration independently.
2. With explicit team authorization, apply only unapplied reviewed migrations in dependency order, each transaction once, during a coordinated release window. The new migrations are not general idempotent re-run scripts. Migrations add persistent fields/functions and may lock tables or revoke banned sessions; never run blindly from a glob. Resolve identifier collisions outside this release by authorized repair.
3. Refresh the PostgREST schema cache using the authorized operational mechanism after successful DDL; deploy backend before frontend. Keep all privileged RPC calls server-side. Run authorized synthetic smoke tests and compare aggregate SQL/read responses. Monitor auth errors, source unavailability, count query latency and migration locks.
4. On failure before commit, let PostgreSQL roll back that migration. On application regression, roll back application release while retaining reviewed compatible schema; disable Admin entry points if needed. Do not drop event history/new columns, replay a renaming migration or restore revoked sessions as an automatic rollback. Use independently reviewed forward-fix SQL or controlled backup recovery if schema repair is necessary; do not lose newer history/ownership/session data.

Rollout risks: target schema drift; migration owner/default grants; existing user identity collisions; SQL locks and full-source count cost at production scale; intentional legacy banned-session invalidation; historical retention/cascades versus lifetime interpretation; private rights/reason projection; provider URL/cache exposure; stale cached clients. No shared Supabase migration, real account mutation, live media mutation, production benchmark or production acceptance occurred.

## 6. Git and explicit staging inventory

Branch `110-admin-management-implementation`, HEAD `e4aa83b543e9b7db468eb67053d7b84596f922e0`, unchanged. Non-destructive `git fetch --no-tags origin` succeeded; `HEAD...origin/main` is **0 ahead / 0 behind**. No `origin/110-admin-management-implementation` reference exists, so no topic-branch upstream comparison is possible. No merge/rebase/push performed.

Final Git status: **29 modified tracked files, 64 untracked entries, zero staged changes**. All work remains unstaged. Exclude tracked unrelated root package.json and backend/scripts/bulkUploadAudio.js edits; unrelated reports/ and musicCli/prepareRecursiveAudio/recursiveAudioUpload scripts/tests remain untouched. Exclude every environment/service-account file, node_modules, frontend dist, Python caches/model stores, screenshots and logs. No generated artifacts are in the proposed **84-file** list. Pattern scanning reports only findings' filenames/types, never matched secret text; absence of a match is not a universal secret-audit guarantee. Review diffs once more before manual staging; do **not** use `git add .` or `git add -A`.

Exact Group 110 staging file list (repository-relative, one file per line; includes this report):

```text
specs/110-admin-functions/111-user-management/contracts/user-management.md
specs/110-admin-functions/111-user-management/contracts/user-management.openapi.yaml
specs/110-admin-functions/111-user-management/implementation-results.md
specs/110-admin-functions/111-user-management/tasks.md
specs/110-admin-functions/112-content-moderation/contracts/content-moderation.md
specs/110-admin-functions/112-content-moderation/contracts/content-moderation.openapi.yaml
specs/110-admin-functions/112-content-moderation/implementation-results.md
specs/110-admin-functions/112-content-moderation/tasks.md
specs/110-admin-functions/113-platform-statistics/contracts/platform-statistics.md
specs/110-admin-functions/113-platform-statistics/contracts/platform-statistics.openapi.yaml
specs/110-admin-functions/113-platform-statistics/implementation-results.md
specs/110-admin-functions/113-platform-statistics/tasks.md
specs/110-admin-functions/group-110-completion-report.md
src/backend/controllers/authController.js
src/backend/controllers/firebaseExchangeController.js
src/backend/controllers/searchController.js
src/backend/controllers/songController.js
src/backend/middleware/authMiddleware.js
src/backend/repositories/adminSongRepository.js
src/backend/repositories/adminStatsRepository.js
src/backend/repositories/adminUserRepository.js
src/backend/repositories/albumRepository.js
src/backend/repositories/artistTrackRepository.js
src/backend/repositories/playlistRepository.js
src/backend/repositories/songRepository.js
src/backend/routes/adminSongRoutes.js
src/backend/routes/adminStatsRoutes.js
src/backend/routes/adminUserRoutes.js
src/backend/routes/albumRoutes.js
src/backend/routes/homeRoutes.js
src/backend/server.js
src/backend/tests/admin-content-moderation.test.js
src/backend/tests/admin-content-postgres.test.js
src/backend/tests/admin-platform-stats.test.js
src/backend/tests/admin-stats-postgres.test.js
src/backend/tests/admin-user-login.test.js
src/backend/tests/admin-user-management.test.js
src/backend/tests/admin-user-postgres.test.js
src/backend/tests/fixtures/adminSongDatabase.mjs
src/backend/tests/fixtures/adminUserDatabase.mjs
src/backend/tests/fixtures/group110Postgres.mjs
src/backend/tests/fixtures/localOnlyNetwork.mjs
src/backend/tests/fixtures/runGroup110OptIn.mjs
src/backend/tests/group110-integration-postgres.test.js
src/backend/tests/homeCharts.test.js
src/backend/utils/authHelpers.js
src/database/migrations/017_admin_user_management.sql
src/database/migrations/018_admin_content_moderation.sql
src/database/migrations/019_admin_platform_statistics.sql
src/frontend/e2e/adminSongs.spec.js
src/frontend/e2e/adminStats.spec.js
src/frontend/e2e/adminUsers.spec.js
src/frontend/e2e/fixtures/adminSongs.html
src/frontend/e2e/fixtures/adminStats.html
src/frontend/e2e/fixtures/adminUsers.html
src/frontend/e2e/fixtures/group110.html
src/frontend/e2e/group110.spec.js
src/frontend/src/hooks/useAudioPlayer.js
src/frontend/src/hooks/useAudioPlayer.moderation.test.js
src/frontend/src/pages/Admin/AdminPage.jsx
src/frontend/src/pages/Admin/AdminSongsPanel.jsx
src/frontend/src/pages/Admin/AdminSongsPanel.test.jsx
src/frontend/src/pages/Admin/AdminStatsPanel.jsx
src/frontend/src/pages/Admin/AdminUsersPanel.jsx
src/frontend/src/pages/Admin/AdminUsersPanel.test.jsx
src/frontend/src/pages/Studio/StudioModeration.test.jsx
src/frontend/src/pages/Studio/StudioPage.jsx
src/frontend/src/services/adminSongApi.js
src/frontend/src/services/adminSongApi.test.js
src/frontend/src/services/adminSongsController.js
src/frontend/src/services/adminSongsController.test.js
src/frontend/src/services/adminStatsApi.js
src/frontend/src/services/adminStatsController.js
src/frontend/src/services/adminStatsController.test.js
src/frontend/src/services/adminUserApi.js
src/frontend/src/services/adminUserApi.test.js
src/frontend/src/services/adminUsersController.js
src/frontend/src/services/adminUsersController.test.js
src/frontend/src/services/artistTrackService.js
src/frontend/src/services/homeApi.js
src/frontend/src/services/playbackEligibility.js
src/frontend/src/services/playbackEligibility.test.js
src/frontend/src/services/searchApi.js
src/frontend/src/services/songApi.js
```

Suggested commit message: `feat(admin): integrate user management, moderation and platform statistics`

Suggested PR title: **Implement Group 110 Admin management with database authorization and fixture verification**

Suggested PR description:

> Admin actions previously relied on browser state and catalog-derived counters. This change adds database-authorized user directory/ban/unban, reversible content restriction/restoration and authoritative retained platform statistics through the existing Admin interface. It preserves Artist ownership and visibility layers, historical records and media references, and denies unavailable new playback at the app boundary.
>
> Adds reviewed migration candidates 017–019 and scoped API contracts. Role changes, Admin-target unban, terminal Admin deletion, unresolved statistic definitions/hints and System controls remain disabled/unavailable pending owner decisions; this PR does not claim full feature acceptance or provider-level protection. Shared database rollout requires independent review and authorization.
>
> Validation: backend 426 pass/27 opt-in skips, all 27 PostgreSQL cases separately pass; frontend 258 pass; Chromium 4 pass including actual Admin/Auth/Studio pages against disposable PostgreSQL; relevant AI regressions 37 pass; production build and whitespace check pass. No shared accounts/data/media changed. Unrelated upload scripts/package edits/reports excluded.

## 7. macOS startup, reproduction and manual Chrome checklist

For normal development, use an independently reviewed **local/disposable** database and locally managed environment configuration; backend does not bootstrap the owner-supplied catalog schema. Never point destructive acceptance steps at shared accounts. From the repository root, separate zsh terminals:

```sh
cd src/backend
npm run dev
```

```sh
cd src/frontend
npm run dev -- --host 127.0.0.1
```

Open the frontend Vite address shown in the terminal, then the existing Admin route using a synthetic Admin login. The local backend normally listens on port 5000. macOS needs Docker Desktop, installed Node/npm and the matching installed Playwright Chromium for automated fixture reproduction. Do not copy credentials into command history.

Reproduce disposable opt-in suites from backend: `node tests/fixtures/runGroup110OptIn.mjs` (creates/removes only dedicated network-disabled fixtures). For the combined journey, from repository root:

```sh
docker run --name auratune-group110-final-local --network none -e POSTGRES_PASSWORD=fixture-only -d postgres:17-alpine
docker exec auratune-group110-final-local pg_isready -h 127.0.0.1 -U postgres
cd src/backend
GROUP110_PG_INTEGRATION=1 node --test tests/group110-integration-postgres.test.js
cd ../frontend
GROUP110_BROWSER=1 SUPABASE_URL='' SUPABASE_SERVICE_ROLE_KEY='' SUPABASE_SERVICE_KEY='' GOOGLE_APPLICATION_CREDENTIALS='' node --test --test-concurrency=1 e2e/group110.spec.js e2e/adminUsers.spec.js e2e/adminSongs.spec.js e2e/adminStats.spec.js
docker rm -f auratune-group110-final-local
```

Wait for pg_isready to report accepting connections before the next command. The password above is deliberately synthetic and used only inside a network-disabled disposable container. Do not rerun setup on an already-initialized fixture without deliberately recreating that environment, or remove a container you did not create. All containers created in this verification pass were removed afterward. Temporary test environments/logs are not staging candidates.

Manual Chrome checks (pending manual execution, separate from automated Chromium evidence):

- [ ] Login as synthetic Admin; verify Users, Moderation, Overview and preserved catalog tab.
- [ ] Search/filter Users, navigate page2; ban Listener with reason, verify login denial/session revocation; unban/new login succeeds and old session remains denied.
- [ ] Verify self/other Admin ban is forbidden; role and Admin-target unban controls remain disabled.
- [ ] Restrict synthetic owner track; reload; independently inspect local persisted reason. Confirm fresh search/catalog/Artist/albums/playlists/recommendation paths exclude it and new playback/repeat/queue start is denied/skipped.
- [ ] Login as actual owning Artist; see permitted reason, no private Admin/rights declaration leak. Other Artist cannot see it. Restore via Admin while Artist-hidden and confirm still unavailable; deleted track restore stays rejected; no terminal Admin delete control.
- [ ] Compare Overview to independent local SQL; manually refresh after fixture change; verify UTC+7 and newer calculation times. Inject only local source failure, verify independent unavailable and retry, no false zero or stale values.
- [ ] Logout/switch to Listener/Artist; Admin tables/metrics disappear, all Admin APIs deny access. Test expired/revoked session and back navigation, no cached private data.
- [ ] Smoke Group 090 public profile, follows, Studio ownership/edit/visibility and legacy playback; test supported Range requests. Live provider/direct-URL protection remains a separate authorized verification boundary.

Final outcome: implemented Group 110 slices are locally verified and prepared for review. Outstanding policy/scope decisions, shared-schema review/rollout and production/provider/manual-browser acceptance remain explicit; nothing was committed, pushed, merged or deployed.
