# Feature 093 database proposal

**PROPOSED — not executable migration; review and schema preflight required.** No migration has been applied. Companion: [implementation](./mutation-implementation-design.md), [API](./mutation-api-proposal.md), [tests](./mutation-test-matrix.md).

## Inventory and known schema

Checked-in migration names: 001_auth_tables, 002_listening_history_index, 003_artist_visibility, 003_playlist_management, 004_artist_profile_read_policy, 005_artist_follows, 006_artist_studio_reads, 007_listening_history, 008_playlist_schema_alignment, 009_playlist_collaboration_preserve_visibility, 009_song_comments, 010_listening_history_retention_pagination, 011_saved_albums. Duplicate numeric prefixes 003/009 make a number alone insufficient for ordering. Candidate **012_artist_studio_mutations.sql**, only if re-inventory at implementation and migration-runner/team coordination confirm it is unused; do not create it now. 002 itself assumes listening_history already exists despite 007's later creation, so numeric order alone does not establish a bootstrap path.

Owner-supplied schema is context only, not a live query: users.user_id is canonical; users.id is session FK target; artists.user_id -> users.user_id, artists.artist_id bigint; albums.artist_id -> artists.artist_id; songs.song_id bigint identity, album_id FK, audio_url NOT NULL, duration integer, genre nullable text, total_plays nullable integer default 0. Whether album_id is actually nullable and whether additional audio_url checks/triggers or URI constraints exist must be verified in a disposable copy/schema evidence before DDL. Do not assert either compatible. Migration 006 adds nullable management_artist_id, non-null artist_preference default hidden, admin_restricted default false, deleted_at nullable. 004 creates public artist view; 005 adds transactional authorization. 006 revokes browser roles' songs access and grants Studio read RPC to service_role. Audit existing policies, grants, ownership and role inheritance on deployment; RLS alone does not constrain a bypass-RLS service role. Migration 007 references song_id with ON DELETE CASCADE and duration_listened; retain rows by soft delete. Historical evidence reports repository name drift `listened_duration` versus `duration_listened`; verify current schema and readers separately. Other references, triggers and uniqueness assumptions require actual preflight; do not change them by inference.

## Minimal additive logical DDL (illustrative, not deployable)

A single private operation table can carry operation identity, declarations and media metadata, avoiding speculative columns on all legacy songs. Suggested shape:

```sql
-- Illustrative only: types, FK behavior, policies and functions require review.
CREATE TABLE public.artist_upload_operations (
  operation_id uuid PRIMARY KEY,
  owner_user_id text NOT NULL REFERENCES public.users(user_id),
  artist_id bigint NOT NULL REFERENCES public.artists(artist_id),
  request_fingerprint text NOT NULL,
  state text NOT NULL CHECK (state IN ('reserved','uploading','uploaded','committed','failed','cleanup_pending','cleaned')),
  provider_object_id text NOT NULL UNIQUE,
  provider_resource_type text NOT NULL CHECK (provider_resource_type = 'video'),
  provider_delivery_type text NOT NULL CHECK (provider_delivery_type = 'authenticated'),
  rights_data jsonb NOT NULL,
  song_id bigint UNIQUE REFERENCES public.songs(song_id),
  created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
  CHECK ((state = 'committed') = (song_id IS NOT NULL))
);
CREATE INDEX artist_upload_operations_recovery_idx
  ON public.artist_upload_operations (state, updated_at)
  WHERE state IN ('reserved','uploading','uploaded','cleanup_pending');
CREATE INDEX songs_studio_owner_idx ON public.songs (management_artist_id, song_id)
  WHERE management_artist_id IS NOT NULL;
```

This is a starting sketch, not a complete operational schema: lease owner/expiry, verified byte digest and size, immutable input fingerprint, rights format/version, retry counters, last safe error category and cleanup claim/version must be specified and constrained before implementation. State transitions need atomic compare-and-set/lease fencing; the shown check prevents committed operations from being reused as cleanup rows. For deleted committed tracks, model cleanup separately (for example a private cleanup jobs table referencing operation) so committed identity and history remain immutable. Apply cleanup queue uniqueness to exact object identity; worker must lock/recheck no live reference, continuation lease, and terminal state. Validate no existing object is shared. Do not persist credentials, signed URLs or raw provider responses. Rights data must preserve declaration version and exact accepted fields with bounded input; retaining history, privacy and retention require review.

Stable `songs.audio_url` proposal: `/api/v1/songs/<id>/stream` (relative backend path) rather than provider URL; generate only after `song_id` is allocated in the same transaction. A private operation-to-song mapping resolves the authenticated object. The current resolver treats relative paths as local filenames: it MUST be changed before enabling this representation. If existing check constraints forbid a relative path, propose a narrowly scoped constraint change only after catalog audit; do not assume DDL above suffices. Confirm album_id nullable; if not, an explicitly reviewed `ALTER COLUMN album_id DROP NOT NULL` is required to support the accepted albumless behavior. Confirm that no album trigger assumes a non-null album. Never backfill management ownership.

## Transactions, grants and recovery

Use security-definer RPCs with fixed empty search_path and fully qualified names, owned by a narrowly controlled role; revoke PUBLIC/anon/authenticated execution/table access and grant only required RPC execution to service_role as in 005/006. Enable RLS on private tables and revoke direct table privileges from browser roles; enumerate existing grants/policies and ensure no broad permissive policy or role bypass permits direct access. Service-role access requires explicit predicates in every RPC. Do not grant browser clients access to provider IDs or rights data. Validate session, link, owner and album within the same transaction that commits song/operation state. Lock and recheck after waits as described in the implementation design. Authorization still depends on server verification of signed JWT, since RPC arguments alone are not trustworthy browser identity.

Delete sets deleted_at and queues eventual cleanup atomically; no FK cascade, counter reset or automatic ownership transfer. Existing unowned catalog and existing audio_url are preserved; no mass data updates. Index choice must be checked with representative EXPLAIN and write cost; avoid global genre or legacy constraints. Operation retention/idempotency expiry and account deletion/foreign-key retention must be decided before schema freeze.

Preflight in a disposable clone: prerequisites and relation/column types, album nullability, audio_url constraints/triggers, identity/sequence, key cardinality of artists.user_id, existing rights/object references, grants, RLS, dependent views, deployed 003–006 and history FKs. Rollout requires independent reviewed backups, compatibility testing and peer coordination. Rollback before writes can remove additive objects in reverse dependency order after disabling traffic. After committed uploads, do not drop operation records or old references: disable writes, retain read/proxy and reconciliation, drain operations and reconcile objects; use a forward repair or reviewed export/migration. Never erase history or blindly delete provider objects as rollback. Shared deployment requires separate authorization.

## Test-only candidate — partial, not approved

[upload-operation-candidate.sql](./upload-operation-candidate.sql) is outside the active migration directory and is **TEST-ONLY / PROPOSED / NOT FOR SHARED DEPLOYMENT**. It adds one private operation table with UUID primary key, canonical account and Artist FKs, immutable request fingerprint, nullable digest/size, unique provider identity, type/delivery checks, state, unique song FK, lease/fence/attempt fields, safe error category, timestamps and a recovery index. No rights schema, credentials or signed URLs are added. RLS is enabled and direct table access revoked from PUBLIC and named browser/service roles. No application RPC is exposed.

The trigger disallows identity changes, committed updates/deletion and invalid state edges; it only checks fence/attempt monotonicity. **It does not enforce lease ownership, expiry or fencing on every update; service-role bypass, trusted owner access, reservation conflict discrimination, authorization, cleanup safety and finalization remain unimplemented.** Failed-to-cleanup transitions do not prove a provider object is safe to delete; no worker may use this candidate for cleanup. Committed song association is constrained unique but not authorized or ownership-checked, and the test deliberately associates a synthetic legacy song solely to demonstrate schema mechanics. It is not evidence that this is a permissible production operation. Do not use this SQL as deployed migration.

The proposed lock order remains account/session, Artist, operation, album, song, subject to review with 092/110 and deadlock tests. No transaction should span provider I/O. Same UUID/fingerprint/account must be distinguished from cross-account or mismatching fingerprint by a future transaction-bound authorization primitive; `ON CONFLICT DO NOTHING` by itself does not supply safe outcomes. Separate post-delete cleanup representation, rights evidence, retention and reconciliation are not selected. Re-inventory migration filenames and actual schema before any future migration; 012 is not reserved by this candidate.

## Subsequent test-only authorization prototype

See [mutation authorization evidence](../validation/mutation-authorization.md). The candidate now includes ungranted SECURITY DEFINER actor, reservation, lease, uploaded and finalization functions for synthetic fixtures. Earlier statements about their absence describe the previous increment. They remain non-production: cleanup, renewal, race verification, rights, provider evidence, protected role ownership and deployment security are unresolved.
