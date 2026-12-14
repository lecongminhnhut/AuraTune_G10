# Group 110 final increment — 2026-12-14

Feature 113 is **PARTIAL**, with a working fixture-verified authoritative Statistics journey. Unresolved business requirements are not accepted by these tests. Features 111–112 and Group 090 remain preserved. Shared rollout has not occurred.

## Delivered and metric definitions

**IMPLEMENTED AND VERIFIED:** strict current database Admin/active session authorization; aggregate-only GET; complete database counts; exact decimal-string values; per-metric availability and backend calculation timestamps; open/manual refresh; UTC+7 presentation; failed-refresh clearing; generation/session-bound responses; no polling or browser statistics mutations.

| Card | Source and exact membership | Status |
| --- | --- | --- |
| Users | `count(*)` from users; unique canonical user_id, every current role/status including banned accounts; no session/OAuth joins | IMPLEMENTED AND VERIFIED |
| Public Artists | complete artist_profile_public view; existing Group 090 publication/linked-account policy, no track join | IMPLEMENTED AND VERIFIED |
| Tracks | inventory/deletion predicate not approved; rendered unavailable | BLOCKED on business definition |
| Retained plays | distinct listening_history.history_id across all retained rows, no current eligibility join/time window/song-counter substitution; missing required identity or played_at makes whole metric unavailable | IMPLEMENTED AND VERIFIED for current FK-backed source |

Per-metric statement snapshots can differ during concurrent writes. Plays validation and counting share one SQL statement snapshot. PostgreSQL clock_timestamp after each successful count supplies provenance. The current schema has no source-invalidity or demo-attribution field; no new flags or qualification thresholds were invented. Separate event identities remain separate even if user/song/time match. Duration is not requalified here. Existing history clear/purge and physical FK cascades reduce retained totals; soft song deletion, restriction, visibility and bans do not filter retained events. This is explicitly not lifetime platform plays. Lost required identifiers make plays unavailable rather than an estimated subtotal.

Locked-account, Artist-role, hidden/removed and demo hints remain **BLOCKED** pending their accepted predicates/source alignment. They display explanatory unavailable text, no fabricated values. System AI/reset controls remain **BLOCKED** on read-only scope conflict and mutation contracts. No extra metric or System setter was added.

## API and database

`GET /api/v1/admin/stats`, no query parameters/body; standard success/message/data/error envelope. `data.metrics` has users/artists/tracks/plays. Each is `{status:'available',value:'123',calculatedAt:<database ISO timestamp>}` or `{status:'unavailable',value:null,calculatedAt:null}`. Partial independent results return 200. Whole failure returns 500 INTERNAL_ERROR with data null. 400 invalid input, 401 missing/invalid/expired/sessionless/revoked credentials, 403 wrong current role/banned account. Responses private/no-store. See [contract](./contracts/platform-statistics.md) and [OpenAPI](./contracts/platform-statistics.openapi.yaml).

[019 migration](../../../src/database/migrations/019_admin_platform_statistics.sql) creates only the backend aggregate function. Prerequisites: existing users/artists/songs/history schema, public Artist view from 004, history from 007, strict authorization from 017; existing Group 110 integration also uses 018. Migration inventory inspected before assigning 019. PUBLIC/anon/authenticated cannot execute the function; service_role may. SECURITY DEFINER uses an empty search_path and qualified relations. No new table, materialized count, retention job or data backfill. Only disposable PostgreSQL was migrated.

## Changed files in this increment

* Backend: [repository](../../../src/backend/repositories/adminStatsRepository.js), [routes/error handling](../../../src/backend/routes/adminStatsRoutes.js), [server registration](../../../src/backend/server.js).
* Database: [019](../../../src/database/migrations/019_admin_platform_statistics.sql).
* Frontend: [AdminPage](../../../src/frontend/src/pages/Admin/AdminPage.jsx), [Statistics panel](../../../src/frontend/src/pages/Admin/AdminStatsPanel.jsx), [API](../../../src/frontend/src/services/adminStatsApi.js), [controller](../../../src/frontend/src/services/adminStatsController.js). Replaced the old loaded-catalog Overview counters; Users, Moderation and catalog screens remain.
* Tests: [SQL/repository/HTTP](../../../src/backend/tests/admin-platform-stats.test.js), [real PostgreSQL](../../../src/backend/tests/admin-stats-postgres.test.js), [frontend controller/API](../../../src/frontend/src/services/adminStatsController.test.js), [Chromium](../../../src/frontend/e2e/adminStats.spec.js), [browser harness](../../../src/frontend/e2e/fixtures/adminStats.html).
* Documentation: this report, [contract](./contracts/platform-statistics.md), [OpenAPI](./contracts/platform-statistics.openapi.yaml), scoped [tasks](./tasks.md). Historical planning gates retained as review history.

## Executed verification

| Verification | Result |
| --- | --- |
| Final full backend, local-only networking guard | **426 PASS, 0 FAIL, 26 SKIP**, 452 tests |
| Full frontend | **258 PASS, 0 FAIL** |
| Disposable actual PostgreSQL 17 | **1 PASS, 0 FAIL**; aggregate/retention/partial failure/grants fixture test |
| Disposable Chromium, Statistics + Users + Moderation | **3 PASS, 0 FAIL** |
| Production build | **PASS**; existing large-bundle warning remains |
| Final whitespace check | **PASS** |

Statistics fixtures cover 1,501 embedded-SQL and 2,001 actual PostgreSQL events beyond pagination limits; genuine zero plays; ban/soft-delete retention; missing identifiers and missing source; exact SQL/frontend value 9007199254740993; current-session revoke/replacement; Admin/Artist/Listener/anonymous/invalid/expired/sessionless denial; safe projection and browser-role execution denial. Large numeric serialization is tested with an exact PostgreSQL bigint scalar and frontend payload, not quadrillions of physical rows. A successfully authorized completely empty user table is impossible because the acting Admin is itself a current account; no acceptance claim for that contradictory fixture. No new independent multi-connection aggregation stress benchmark was run; existing authorization concurrency foundation is reused.

Chromium used real React panel, production session client, local Express route/repository and disposable SQL. It checked initial users against independent SQL, plays before/after fixture insertion, changed backend timestamp, missing-history partial unavailable/retry, and current-role demotion denial. Prior User Management and Moderation browser journeys also passed. Frontend unit tests cover out-of-order completion, identity replacement clearing, failed-refresh clearing and exact huge values. No shared real accounts/data/media were used. No provider-level protection is claimed.

Reproduction: backend `npm test` with blank Supabase credentials and `NODE_OPTIONS=--import=./tests/fixtures/localOnlyNetwork.mjs`; frontend `npm test`, `npm run build`; frontend `node --test --test-concurrency=1 e2e/adminStats.spec.js e2e/adminSongs.spec.js e2e/adminUsers.spec.js`; dedicated network-disabled PostgreSQL container and backend `ADMIN_STATS_PG_CONTAINER=auratune-stats-113-local node --test tests/admin-stats-postgres.test.js`. Container removed afterward. Execution logs are local temporary files under `/tmp/auratune-113-*`; no credentials printed.

## Remaining Group 110 decisions and rollout

* 111: role-management policy and Admin-target unban remain disabled pending owner approval.
* 112: terminal Admin delete and global playback interruption/provider/CDN direct-object protection remain unapproved/unverified. Reversible restriction/restoration is preserved.
* 113: approve track inventory and hidden/removed overlap/deletion rules, locked-account meaning, Artist-role hint membership, demo provenance and System-control scope. Then implement only those approved definitions and extend fixtures. Four cards exist; not all four numeric totals/hints are accepted.
* Independently review 017–019 and actual deployment schema, source validity/retention semantics and permissions. Authorize shared rollout separately; deploy backend before frontend and run authorized synthetic smoke checks. Production dataset correctness/performance and shared migration rollout remain **NOT VERIFIED**.

Git: branch `110-admin-management-implementation`; HEAD unchanged `e4aa83b543e9b7db468eb67053d7b84596f922e0`. Working tree remains dirty: 29 modified tracked files, 58 untracked entries after adding this report, zero staged changes. Existing unrelated package/upload scripts/reports and all earlier feature edits retained. No stash/reset/commit/push, shared migration or live Cloudinary mutation.
