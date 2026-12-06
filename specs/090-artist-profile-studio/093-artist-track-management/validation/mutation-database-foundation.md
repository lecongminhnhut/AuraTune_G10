# Mutation database foundation evidence

**DATABASE FOUNDATION PARTIAL; SHARED ROLLOUT BLOCKED.** [Candidate SQL](../preparation/upload-operation-candidate.sql) is test-only, not an active migration. The owner-supplied schema is modeled in a synthetic fixture; real database permissions and constraints were not independently inspected. 001–006 were not modified. Inventory has 001, 002, duplicate 003, 004–008, duplicate 009, 010 and 011; no final migration number is selected.

## Actual tests

PostgreSQL 17.12 in session-only container `auratune-093-foundation-session`, `--network none`, no mounted volumes or published ports. The existing synthetic foundation fixture and 003–006 were applied only there, then the candidate. `STUDIO_PG_CONTAINER=auratune-093-foundation-session node --test tests/studio-operation-candidate.test.js`: **4 pass, 0 fail, 0 skip**. Two separate psql processes raced same-UUID reservation; one inserted. Two separate processes raced a conditional lease acquisition; one updated. A stale-fence WHERE condition affected zero rows, an invalid state edge failed, one transaction rolled back an uploaded change, committed state rejected cleanup, and synthetic legacy albumless song data remained. Direct table SELECT was denied for fixture anon, authenticated and service_role. No explicit inheritance/BYPASSRLS or effective PUBLIC grant test was performed. Container stopped and name-filtered list was empty; no pre-existing resources removed.

These are limited mechanics tests. The candidate has no safe production reservation/lookup/finalization primitive, no cross-account authorization, no enforced worker fencing against a direct privileged UPDATE, no expiry takeover test, no duplicate finalization race, no atomic creation/ownership check for song association, no separate post-delete cleanup design, and no guarantee of safety when commit outcome is uncertain. Different fingerprint and cross-account comparisons were simple SQL filters, not tested security boundaries. Distinct intentional operation IDs with identical bytes and all candidate constraints were not exhaustively tested. The test associates a synthetic unowned legacy song to exercise an FK; it is not an authorized finalization. All remain BLOCKED pending design and implementation. No Cloudinary behavior was tested.

## Regression

All commands used isolated service environment `env -i PATH="$PATH" HOME="$HOME"`. Backend: `npm run test:artist-profile` 7/0/0, `npm run test:artist-migrations` 8/0/0, `npm run test:follow` 13/0/0, `node --test tests/studio-authorization.test.js tests/artist-track-repository.test.js` 9/0/0, `node --test tests/studio-audio-decode.test.js tests/studio-metadata-validation.test.js tests/studio-upload-validation.test.js` 11/0/0. `npm test`: **298 pass, 0 fail, 9 skip**: five follow concurrency and four candidate tests require opt-in containers. Frontend `npm test` 154/0/0 and `npm run build` PASS with chunk warning. Separate candidate run above supplies four real PostgreSQL results; baseline history is not current evidence.

## Remaining gates

Authorization must recheck canonical account/session, role and linked Artist within every final transaction and after waits, validate album ownership, and coordinate locking with Group 110 and playback. Rights schema and retention are unapproved; full audio validation remains partial. Safe controlled playback, idempotent provider interaction, loss-of-response reconciliation, cleanup leasing and recovery require design and fault testing. Inspect effective deployed grants, inheritance, RLS and service-role bypass and establish backup/recovery and independent approval before any rollout. No FR-004/010 or gated task is complete.

## Subsequent authorization prototype

[Mutation authorization evidence](./mutation-authorization.md) records a test-only authorization/reservation/lease/finalization increment and its six real-PostgreSQL tests. This does not close the prior outstanding limitations: cleanup, renewal/takeover, forced races and full role/ownership coverage remain incomplete.
