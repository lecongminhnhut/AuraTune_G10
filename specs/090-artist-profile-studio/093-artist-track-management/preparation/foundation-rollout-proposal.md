# Foundation rollout proposal

**PROPOSED ONLY — not authorized or executed.** Shared rollout is blocked until independent database/security and affected-feature review, team authorization, an approved maintenance/recovery plan and real disposable PostgreSQL verification. Do not run 001 on the initialized shared project. Confirm migration runner semantics and use exact filenames, not duplicate numeric prefixes.

## Prerequisite and snapshot plan

At an approved future change window, an authorized operator should independently verify target identity and environment; read-only inventory via pg_catalog/information_schema for users, artists, albums, songs, sessions, follows and history: column types/nullability/defaults/identity, constraints and FK targets, indexes, existing rows with NULL follow timestamps, existing object names/signatures, trigger definitions, view definitions and dependencies. Verify 003–006 objects are absent and account for already-applied portions; compare current counts with the owner's point-in-time preflight. Inspect all RLS policies, owners, SECURITY DEFINER settings, role memberships/inheritance, default ACLs, table/column/function/view effective grants for PUBLIC, anon, authenticated, service_role and actual client identities. Inventory all browser and backend consumers, schema caches, long-running transactions and compatibility with current application versions.

Obtain an independently verified, restorable backup and practice restore in an isolated environment; record recovery point, integrity, owner and retention. Snapshot relevant metadata, privileges and aggregate preservation baselines without copying secrets or customer data into review documents. Confirm lock duration, monitoring, deployment order, application compatibility and rollback decision authority. Ensure the separate `003_playlist_management.sql` and both 009 files are not mistakenly selected by prefix. No next migration is proposed here.

## Proposed order and expected results

1. `003_artist_visibility.sql`: existing artists remain NULL/unreviewed; new omitted values default hidden.
2. `004_artist_profile_read_policy.sql`: backend-only public view, two trigger functions and triggers; review impact of hiding existing public identities.
3. `005_artist_follows.sql`: pre-existing follow table reused, NULL timestamp preflight and NOT NULL; functions, RLS and role revokes. Abort on NULL and investigate authoritative history; never invent timestamps.
4. `006_artist_studio_reads.sql`: nullable management owner, hidden Artist preference, independent restriction and deletion marker; protected Studio RPC and browser-role song revoke.

Each file commits separately; stop on the first error and record exact state. Never rerun blindly. Application rollout must be coordinated with grants and legacy catalog consumers before the revokes. Repeat read-only checks after each file: expected columns/defaults/checks, relation and function signatures, trigger definitions, permissions and effective role access; source row counts and selected non-sensitive invariants, no ownership assignment or timestamp mutation, history references, active access flows and schema-cache refresh. Verify role/session authorization and cross-feature smoke using approved safe, non-mutating methods. Do not create test records in shared services as part of this proposal.

## Recovery

A later migration failure does not undo earlier commits. Capture exact committed state and halt writes/deployment; use an independently reviewed forward correction or restore plan. Dropping functions/columns may break deployed clients or discard subsequent data, and restoring old grants without policy/role analysis may expose data. After writes or publication decisions, a destructive rollback may lose ownership, visibility or history; do not execute generic DROP scripts. Recovery must preserve source rows and history, restore intended effective permissions and coordinate affected teams. No rollback or shared operation is authorized by this document.

## Subsequent local PostgreSQL evidence

[PostgreSQL integration verification](./postgresql-integration-verification.md) records a successful disposable PostgreSQL 17.12 migration sequence and five existing concurrency cases. This is not rollout authorization or a substitute for effective live grants, inherited privileges, cross-feature and recovery review. Session-revocation/expiry races and complete real-PostgreSQL negative rollback evidence remain open.
