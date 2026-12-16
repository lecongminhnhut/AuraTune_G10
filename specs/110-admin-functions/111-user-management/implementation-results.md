# Feature 111 delivery evidence — 2026-12-13

## Delivered scope

The directory and non-Admin ban/unban journey is implemented and verified with synthetic accounts, disposable SQL databases and Chromium. **Full Feature 111 acceptance remains partial**: role mutation and Admin-target unban remain disabled pending business/contract review. Shared deployment is not authorized by this report.

- Server-backed Users tab extends the existing catalog overview; no mock AppStore mutation is used.
- Directory supports trimmed literal case-insensitive email/name search, AND role/ban filters, deterministic creation-time/ID order and 20-row server pages. Loading, empty, failure, retry and previous/next states are distinct.
- Ban/unban uses confirmation dialogs, a required/prefilled default reason, pending protection, confirmed feedback and authoritative reload. This follows the latest user instruction, superseding earlier no-prompt wording.
- SQL validates current database Admin role, account status, active session ownership, expiry/revocation and device. Signed sessionless credentials cannot reach privileged SQL. No memory authority or token-role fallback is used on Admin routes.
- Ban state, active reason, revocation boundary and existing-session invalidation commit together. Duplicate bans preserve their reason; unban does not revive old sessions. Legacy already-banned sessions are invalidated during migration. Delayed old-session inserts, session identity rewrites and revocation reversal are rejected.
- Password login rejects bans before session creation. Firebase and refresh expose the standard ban error while retaining Firebase's legacy compatibility code. Shared auth response identity now agrees with signed canonical identity; middleware compares session ownership to the internal account ID.
- Artist links, explicit track ownership, follows and listening history are unchanged by management operations. Transaction and browser fixtures verify this; existing Group 090 regressions pass.

## Requirement disposition

| Requirement group | Evidence / current result |
| --- | --- |
| FR-001–004, 007–010, 012–017, 021 | Implemented directory, validation, minimal projection, target guards, query/paging and safe errors; API/SQL/frontend/browser fixtures pass. |
| FR-005–006, 011, 016, 020, 023 | Implemented non-Admin ban/unban, required/default reason, separate ban/login-lock state, all-session invalidation and old-session non-revival. Confirmation follows the latest user instruction. Historical audit-ledger policy is not invented. |
| FR-018–019 | Existing boundaries preserved; no account deletion/reset/impersonation/export, Artist provisioning/linking, moderation or statistics delivery. |
| FR-022 | **Blocked pending review.** No role mutation API/control. `capabilities.change_role=false`. No unsupported other-Admin/banned-target/last-Admin policy introduced. |
| SC-001–007 | Directory/ban/security/error/peer aspects have fixture evidence; complete success-criteria acceptance is **not claimed**, given role-policy gaps, unmeasured performance/browser breadth and pending independent/shared deployment review. |

## Changed files

Modified:

- [authController.js](../../../src/backend/controllers/authController.js): password/refresh ban handling and safe logging.
- [firebaseExchangeController.js](../../../src/backend/controllers/firebaseExchangeController.js): ban error compatibility and safe race handling.
- [authMiddleware.js](../../../src/backend/middleware/authMiddleware.js): canonical-token/internal-session owner comparison.
- [authHelpers.js](../../../src/backend/utils/authHelpers.js): canonical public/signed account identity.
- [server.js](../../../src/backend/server.js): Admin users router and safe transport-error registration.
- [AdminPage.jsx](../../../src/frontend/src/pages/Admin/AdminPage.jsx): Users tab; existing overview/content preserved.
- [user-management.md](./contracts/user-management.md): implemented slice, technical choices and explicit unresolved policies.
- [tasks.md](./tasks.md): scoped engineering progress; historical external-review gates retained.

Created:

- [017_admin_user_management.sql](../../../src/database/migrations/017_admin_user_management.sql).
- [adminUserRepository.js](../../../src/backend/repositories/adminUserRepository.js), [adminUserRoutes.js](../../../src/backend/routes/adminUserRoutes.js).
- [AdminUsersPanel.jsx](../../../src/frontend/src/pages/Admin/AdminUsersPanel.jsx), [adminUserApi.js](../../../src/frontend/src/services/adminUserApi.js), [adminUsersController.js](../../../src/frontend/src/services/adminUsersController.js).
- [admin-user-management.test.js](../../../src/backend/tests/admin-user-management.test.js), [admin-user-login.test.js](../../../src/backend/tests/admin-user-login.test.js), [admin-user-postgres.test.js](../../../src/backend/tests/admin-user-postgres.test.js).
- [adminUserDatabase.mjs](../../../src/backend/tests/fixtures/adminUserDatabase.mjs), [localOnlyNetwork.mjs](../../../src/backend/tests/fixtures/localOnlyNetwork.mjs).
- [adminUserApi.test.js](../../../src/frontend/src/services/adminUserApi.test.js), [adminUsersController.test.js](../../../src/frontend/src/services/adminUsersController.test.js), [AdminUsersPanel.test.jsx](../../../src/frontend/src/pages/Admin/AdminUsersPanel.test.jsx).
- [adminUsers.spec.js](../../../src/frontend/e2e/adminUsers.spec.js), [browser harness](../../../src/frontend/e2e/fixtures/adminUsers.html).
- [OpenAPI 3.0.3](./contracts/user-management.openapi.yaml) and this report.

## Migration and deployment prerequisites

The inventory ended at 016; the new filename is **017_admin_user_management.sql**. It requires the actual auth schema from **001_auth_tables.sql**, including unique `users.id`, unique `users.user_id`, account timestamps, and sessions referencing `users.id` with creation/expiry/inactivity/revocation fields. No Group 090 table is recreated or migrated.

Canonical JWT, URL and response identity is `users.user_id`; session owner remains `users.id`. Migration preflight rejects cross-account collisions between those namespaces instead of guessing or rewriting identity. Review and repair any such source conflict separately before rollout.

The migration adds `ban_reason` and `sessions_revoked_at`, a reason constraint, session safety trigger and three privileged functions. PUBLIC/anon/authenticated execution is revoked; only the service role receives directory/mutation wrapper execution. Existing banned-account sessions are revoked in the same migration transaction. New active reasons are 1–1000 trimmed characters; prior bans without a recorded reason are not assigned fabricated history.

The migration was applied only to disposable PGlite/PostgreSQL fixtures. It has **not** been applied to shared Supabase. Migration 017 is intentionally one-time; a duplicate application fails rather than overwriting reviewed state. Review all migration/privilege changes and auth compatibility before shared rollout. Preserve revocation boundaries/sessions if a future rollback is designed; do not casually drop the safety trigger/columns or resurrect revoked credentials.

## API contract

All routes use `/api/v1`, signed bearer authentication with an active stored session, standard `success/message/data/error` envelopes, and private/no-store responses.

| Method/path | Request | Successful data |
| --- | --- | --- |
| GET `/admin/users` | Optional `q`, `role=user|artist|admin`, `is_banned=true|false`, positive integer `page`; 20 rows fixed | `users`, `page`, `page_size:20`, `has_more`, `capabilities.change_role:false` |
| PUT `/admin/users/:id/ban` | JSON `{reason?: string}`; omitted reason gets the documented community default; blank/null/unknown fields rejected | `changed`, seven-field `user` projection |
| PUT `/admin/users/:id/unban` | JSON `{}` | Same; active reason clears, revoked sessions remain revoked |

Only `user_id`, `display_name`, `email`, `role`, `created_at`, `is_banned`, `ban_reason` appear in account projections. No hashes, tokens, session IDs, device/IP or provider credentials appear. Statuses: 400 validation; 401 invalid/expired/sessionless/revoked; 403 non-Admin/banned/forbidden target; 404 missing authorized target; 500 safe storage failure. Duplicate desired states return 200 with `changed:false`.

Mutation automatic replay is disabled. Unknown outcomes clear current rows and require an explicit directory reload before a new action; there is no invented target-detail endpoint or exactly-once/reconciliation guarantee. Each list page is a fresh statement snapshot; concurrent source changes may shift rows between pages. SQL deadlock/serialization failures roll back safely and are not blindly replayed.

## Final verification

Node 26.13.0; npm 11.20.0. Existing lockfile dependencies restored with `npm ci --ignore-scripts --no-audit --no-fund` in backend/frontend because the installed environment lacked declared AJV. No package manifest or lockfile was changed by this implementation. Headless Chromium was installed in Playwright's ignored cache for the browser run.

| Verification | Final result |
| --- | --- |
| Full backend `npm test`, loopback-only network preload | **417 PASS, 0 FAIL, 20 SKIP**, 437 tests |
| Full frontend `npm test` | **242 PASS, 0 FAIL, 0 SKIP** |
| Independent PostgreSQL 17 connections | **4 PASS, 0 FAIL, 0 SKIP** |
| Chromium Users-panel/API/disposable-SQL journey | **1 PASS, 0 FAIL** |
| Frontend `npm run build` | **PASS**; existing large-bundle warning remains |

Backend total includes 12 focused Feature 111 API/login/SQL cases. Frontend total includes 8 new Feature 111 service/controller/presentation cases. Optional external database/provider/decoder checks retain their configured skips; four Feature 111 PostgreSQL checks are additionally executed in the dedicated run, so default-suite skips do not imply missing Feature 111 concurrency evidence. No skipped test is claimed passed.

Commands (run in the relevant package directory):

```sh
# Backend: prevent shared Supabase/Firebase access, and deny non-loopback HTTP/fetch.
SUPABASE_URL='' SUPABASE_SERVICE_ROLE_KEY='' SUPABASE_SERVICE_KEY='' \
GOOGLE_APPLICATION_CREDENTIALS='' FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099 \
NODE_OPTIONS='--import=./tests/fixtures/localOnlyNetwork.mjs' npm test

# Dedicated synthetic PostgreSQL container, cached postgres:17-alpine, network none.
ADMIN_USER_PG_CONTAINER=auratune-admin-111-local node --test tests/admin-user-postgres.test.js

# Frontend
npm test
npm run build
SUPABASE_URL='' SUPABASE_SERVICE_ROLE_KEY='' SUPABASE_SERVICE_KEY='' \
GOOGLE_APPLICATION_CREDENTIALS='' node --test e2e/adminUsers.spec.js
```

Independent PostgreSQL tests force a real lock wait between separate connections: duplicate/opposing actions, ban versus session insertion, rotation versus ban, actor demotion, rollback, privileged execution and retained relationships. They apply both the actual 001 migration and 017, unlike a mocked persistence test. A session-write failure test proves account/reason changes roll back; a collision fixture proves migration fails safely on ambiguous identity.

Chromium evidence executes the actual Users panel in React StrictMode through the real Express router/repository and disposable SQL: search → page two → target search → custom-reason confirmed ban → persisted reason/revocation → confirmed unban with old session still revoked → injected action failure → explicit reload → session replacement with private table removed. It is a component integration journey, not a claim of deployed login, complete Admin-shell E2E or cross-browser acceptance. The harness and accounts are test-only.

Initial verification failures were corrected: missing locked AJV dependency, two test-only PostgreSQL barrier/schema-usage setup errors, two browser fixture import/address expectations, and the browser-discovered reason-label accessibility issue. Final results above supersede those attempts. Unrelated mock upload tests also required removing a synthetic Cloudinary-account override; the final loopback-only guard prevents external access while preserving their own fixture expectations.

## Remaining decisions and blockers

1. Review role-route/target policies (other-Admin role changes, banned-target role changes and exact method/body). Role changes remain disabled; no last-Admin restriction or implicit Artist linking is invented.
2. Decide Admin-target unban; it remains disabled independently of ordinary directory/non-Admin actions.
3. Review active-reason clearing on unban, technical input bounds and final wire conventions. No full historical ban audit ledger is claimed.
4. Independently review identity collision preflight, privilege grants, legacy-ban revocation and auth compatibility; authorize shared migration/deployment separately. No shared data or provider acceptance was executed.
5. Full application/deployed-login browser acceptance, additional browsers, representative performance and independent review remain unverified. The build warning is unchanged in scope; no unrelated bundling rewrite was attempted.

## Final Git state and preserved work

Branch remains `110-admin-management-implementation`, HEAD remains `e4aa83b543e9b7db468eb67053d7b84596f922e0`. No commit, push, stash, reset or branch switch occurred. `git diff --check` passed.

The modified/created files listed above are the Feature 111 changes. All original unrelated entries remain: modified root `package.json` and `src/backend/scripts/bulkUploadAudio.js`; untracked `reports/`, `musicCli.js`, `prepareRecursiveAudio.js`, `recursiveAudioUpload.js`, `music-cli.test.js`, `recursive-audio-preparation.test.js` and `recursive-audio-upload.test.js`. They were not edited, staged or incorporated into Feature 111. Credentials and environment files were not changed. The disposable PostgreSQL fixture container is removed after verification; no shared Supabase migration or live Cloudinary mutation occurred.
