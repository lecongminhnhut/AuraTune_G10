# Foundation migration verification

## Disposable fixture and execution

[foundation-compatibility.test.js](../../../../src/backend/tests/foundation-compatibility.test.js) uses isolated PGlite and synthetic data. It pre-creates users with distinct canonical user_id and session-FK id, unique linked Artist, nullable album, non-null audio_url, BY DEFAULT bigint song identity, sessions and their keys, existing follow table/keys with nullable created_at, history, synthetic legacy song and Artist, browser/service roles, RLS and broad grants. It models only the supplied facts and minimal columns needed by migrations; role inheritance, policies, real privileges, other constraints, trigger owners, exact deployment version and unspecified defaults are fixture assumptions, not live-schema claims.

The four actual SQL files ran one at a time, in order, in one fixture: 003 PASS, 004 PASS, 005 PASS, 006 PASS. They were not separately run from independent baseline fixtures for every stage. The test verified legacy artist visibility NULL, legacy song management owner NULL, unchanged selected audio and total plays, preserved history row, follow PK and two FKs, session FK to users.id, and created_at NOT NULL. It did not compare every column, object OID or every record, or prove all pre-existing triggers and privileges are preserved. The Studio identity RPC returned the linked Artist using distinct account/session identifiers. Existing targeted suites cover further roles; the new fixture checks revoked, expired, banned and wrong-device denial. Guest is checked by HTTP authentication tests, not SQL identity simulation.

Negative isolated fixtures: NULL timestamp produced `Follow history contains NULL created_at; resolve authoritative original times before rollout`; missing artists produced relation-not-found; existing visibility column produced duplicate-column error; existing view produced duplicate-relation error; rerunning 006 produced duplicate-column error. Each was asserted by an error pattern and a subsequent rollback, with selected schema/data checks. These tests do not capture full PostgreSQL error text or SQLSTATE, and the missing-relation case did not inspect every possible partial object. Existing 003 test covers an injected later failure and rollback. No historical timestamp was invented. Function collision and reruns of each individual migration were not separately tested.

PGlite `SET ROLE` tests show anon cannot SELECT songs, authenticated cannot execute Studio RPC, and service_role can execute it in this fixture. `has_table_privilege` also shows authenticated cannot SELECT follows and `has_function_privilege` denies anon Studio execution. This is not full Supabase privilege or RLS verification: no inherited grants or real Supabase JWT/role mappings were modeled; function ownership and all policy paths require a real disposable PostgreSQL check. No independent multi-worker PostgreSQL concurrency run was possible: docker and psql were not found in the sandbox PATH. Five opt-in cases were skipped by the full suite.

## Commands and results

Executed with `env -i PATH="$PATH" HOME="$HOME"`, in the indicated directory. Current expanded foundation test: `node --test tests/foundation-compatibility.test.js` **7 pass, 0 fail, 0 skip**. Earlier full backend run included six foundation cases; see the final report for the full-suite rerun after the seventh was added.

| Directory | Command | Pass | Fail | Skip |
|---|---|---:|---:|---:|
| backend | npm run test:artist-profile | 7 | 0 | 0 |
| backend | npm run test:artist-migrations | 8 | 0 | 0 |
| backend | npm run test:follow | 13 | 0 | 0 |
| backend | node --test tests/studio-authorization.test.js tests/artist-track-repository.test.js | 9 | 0 | 0 |
| frontend | npm run test:artist-profile | 7 | 0 | 0 |
| frontend | npm run test:follow | 14 | 0 | 0 |
| frontend | node --import ./tests/register-loader.js --test src/services/sessionApiClient.studio.test.js src/pages/Studio/StudioPage.test.jsx src/hooks/useArtistTracks.test.js src/services/artistTrackService.test.js | 8 | 0 | 0 |
| frontend | npm test | 154 | 0 | 0 |

Frontend `npm run build` passed, with Vite's >500 kB chunk warning. Tests do not verify a live provider or shared database.

Final backend `npm test` after the seventh foundation case: **287 pass, 0 fail, 5 skip** (292 tests). The skips are the opt-in independent PostgreSQL concurrency cases. The full backend run includes the new fixture tests and does not independently re-prove those skipped cases.

## Subsequent real PostgreSQL verification

See [PostgreSQL integration verification](./postgresql-integration-verification.md): PostgreSQL 17.12 ran all four migrations against a separate synthetic fixture and all five existing concurrency tests passed. This supplements, not replaces, the earlier PGlite evidence and its limitations. Session-revocation and expiry lock races and comprehensive PostgreSQL rollback tests remain unverified.
