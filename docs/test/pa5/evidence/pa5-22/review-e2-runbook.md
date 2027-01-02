# PA5-22 — Review follow-up: remaining real E2 evidence

_Performed by: Thái Hoàng (AI-assisted), Reviewed by: Nguyễn Khánh Đăng (pending review of this revision), Edited by: []_

This is an execution guide, **not a test result**. The operator's previous confirmations remain in [the historical ledger](operator-verification-2027-01-02.md). Keep Jira SCRUM-235 open and PR #164 Draft until acceptance. Do not paste passwords, credentials, tokens, full HAR files, signed URLs or provider object identifiers into GitHub or chat.

## A. Capture HTTP and SQL from the existing isolated MacBook stack

Use only the existing *disposable local Supabase CLI* database and dedicated/authorized test Cloudinary project. Do not use the shared project or restart with a new/empty database if the synthetic song 1 is still needed. First fetch the current branch and run the current regression tests with dependencies installed. Stop the old backend/frontend and launch from the updated checkout with the **same** stack directory and Supabase status file, if retained. See [local stack](../../local-stack/start.mjs). The user must explicitly enable Cloudinary only with dedicated test credentials; never put them in source.

```zsh
cd "$PA522_REPO"
git fetch origin fix/pa5-22-hoang-studio-admin-storage
git switch fix/pa5-22-hoang-studio-admin-storage
git pull --ff-only origin fix/pa5-22-hoang-studio-admin-storage
git rev-parse --short HEAD
node --test src/backend/tests/pa5-22-regression.test.js src/backend/tests/managed-playback.test.js src/backend/tests/studio-metadata-validation.test.js
```

If local modifications prevent switching/pulling, stop and report `git status --short`; don't discard changes. Start the backend/frontend in a separate terminal with the existing stack variables:

```zsh
cd "$PA522_REPO"
node docs/test/pa5/local-stack/start.mjs --supabase "$PA522_SUPABASE_DIR/status.json" --studio --cloudinary
```

If variables were lost, use the original exact local folders (not a guessed or new folder). Confirm the readiness logs and open the app on port 5173. Do not print the status JSON or accounts JSON.

The [collector](capture-review-e2.mjs) is **syntax-checked but not yet executed on E2**. It uses the local stack's existing accounts and PostgreSQL client, requires explicit disposable confirmation, checks fixture identity/owner and loopback URLs, logs only selected HTTP status/headers/counts and sanitized DB rows, and restores initial follow/ban/visibility/moderation state via HTTP. It does not upload, delete, run migrations or clean Cloudinary. It temporarily bans the dedicated Lockout persona (revokes its sessions); use only the fixture environment. Do not run during concurrent tests. If it reports a failure, stop and send the redacted JSON output; do not retry blindly.

In a second terminal, from the same checkout, use the saved original synthetic MP3 path (if available):

```zsh
cd "$PA522_REPO"
node docs/test/pa5/evidence/pa5-22/capture-review-e2.mjs --confirm-disposable "$PA5_STACK_DIR" "$PA522_SUPABASE_DIR/status.json" "/absolute/path/to/original-synthetic.mp3" | tee /tmp/pa5-22-review-e2.jsonl
```

Omit the final file argument if the original MP3 is unavailable. In that case the output proves lengths and statuses, **not** byte-for-byte equality with the source. Do not use a replacement file and claim equality. Expected sections:

- Listener A unfollow/follow/unfollow against artist 9100001, readback shows independent Listener B state, and restores A's initial state.
- Admin ban of disposable Lockout, SQL ban + revoked sessions, 403 USER_BANNED on fresh login, unban and new 200 login.
- Artist tries metadata write on foreign managed song 9300061 (owner 9100002), expected 404 and identical SQL before/after.
- Existing synthetic test song 1 only if identity, owner 9100001 and committed provider linkage match: artist hidden 410; active HEAD 200, first/last 206 with correct Content-Range and exactly 16 bytes, invalid 416; Admin restrict 410 then restore 206 with intermediate SQL readbacks. No redirects. Restore the initial artist preference at end.
- End record must report `passed: true` and the chosen original-byte comparison status. If any step fails, preserve the actual outcome and inspect final state. Do not mark a skipped or failed step as PASS.

## B. UI transfer-progress and owner delete

After A, while signed in on the same isolated app with Artist, open DevTools Network and use a separate uniquely titled **synthetic** MP3 upload (e.g. PA5-22 Review Transfer). Throttle network in DevTools if necessary so progress is visible. Capture:
1. selected file size/duration and rights declaration (for synthetic self-owned material);
2. visible transfer progress before server commit (record values/time and screenshot); final UI success only after response, HTTP POST status 201 or valid replay 200; resulting new song ID, initial hidden state and managed provider association;
3. reload and show persisted new track. Distinguish transfer time from server validation/commit. Never fabricate a progress value if no indicator appears; record actual defect and screenshots.

Use **song 1** only after A is captured and confirm it is the exact disposable upload with title `PA5-22 Cloudinary Smoke`. Use the Artist Studio delete UI: cancel confirmation first (row unchanged); confirm only on that exact record. Capture HTTP DELETE 200, raw SQL readback `deleted_at IS NOT NULL`, subsequent Studio GET list omits it, playback 410; repeated DELETE or restore attempts should be denied (404). Never delete the fixture/control rows or shared data. The newly uploaded transfer test song can be cleaned separately after its evidence is captured.

Read-only query in **local** Supabase Studio (port 54323; verify connection first):

```sql
SELECT s.song_id, s.title, s.management_artist_id, s.artist_preference,
       s.admin_restricted, s.moderation_reason, s.deleted_at,
       s.audio_url LIKE 'managed:%' AS managed_audio,
       EXISTS (SELECT 1 FROM public.artist_upload_operations o
               WHERE o.song_id=s.song_id AND o.rights IS NOT NULL) AS upload_committed
FROM public.songs s
WHERE s.song_id=1 OR s.title='PA5-22 Review Transfer'
ORDER BY s.song_id;
```

## C. Exact test Cloudinary cleanup (only after evidence)

Studio soft-delete intentionally preserves media/operation references; this is not provider-object cleanup. In the **local** database, use the following read-only selection to identify the exact test object, keeping the returned provider ID private on the MacBook:

```sql
SELECT s.song_id, s.title, s.deleted_at, o.provider_object_id
FROM public.songs s JOIN public.artist_upload_operations o ON o.song_id=s.song_id
WHERE s.song_id=1 AND s.title='PA5-22 Cloudinary Smoke'
  AND s.management_artist_id=9100001 AND s.deleted_at IS NOT NULL;
```

Proceed only if it returns exactly one row and it is the approved synthetic object in the dedicated test account. Confirm matching authenticated video object in Cloudinary Media Library, remove only that object, and verify absence by exact-ID lookup; record sanitized evidence (`song_id=1, exact_test_object_match=true, deleted=true, lookup_not_found=true`, time and cropped screenshot, no provider ID or URL). If the console cannot identify or safely isolate that object, stop and leave cleanup OPEN. Separately clean a new transfer-test record/object only with the same care. Do not remove production files, perform bulk deletions, overwrite or reset a shared database.

## D. Shared DB migration confirmation (Đăng/Nhựt authorization required)

The 29 Dec PA5-11 report lists the seven missing migrations. The following is a **read-only marker audit**; run only with the team-approved shared DB access. It does not apply migrations, write data, or prove all function bodies/grants are correct. Compare with PA5-11 and use its complete ledger for deployment decisions.

```sql
SELECT
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
          AND table_name='playlists' AND column_name='workflow_revision')
    AND to_regclass('public.playlist_creation_receipts') IS NOT NULL AS m012_playlist_workflows,
  EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
          WHERE n.nspname='public' AND p.proname='artist_studio_lifecycle') AS m013_studio_lifecycle,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
          AND table_name='songs' AND column_name='is_instrumental')
    AND to_regclass('public.song_catalog_tags') IS NOT NULL AS m013_catalog_filters,
  to_regclass('public.artist_upload_operations') IS NOT NULL AS m015_studio_upload,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
          AND table_name='users' AND column_name='ban_reason')
    AND EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
                AND table_name='users' AND column_name='sessions_revoked_at')
    AND EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
                WHERE n.nspname='public' AND p.proname='admin_session_account_guard') AS m017_admin_users,
  EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
          AND table_name='songs' AND column_name='moderation_reason')
    AND to_regclass('public.song_moderation_events') IS NOT NULL AS m018_moderation,
  EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
          WHERE n.nspname='public' AND p.proname='admin_platform_stats') AS m019_platform_statistics;
```

Report date/time, approved environment alias (no host/keys), the seven booleans and reviewer confirmation. If any marker is false, record the dependent shared cases BLOCKED; do not apply the migration yourself. Đăng/Nhựt must review rollout order, RPCs and policy. Scope decisions D08-01, D08-03–07 and hidden-on-upload remain OPEN; do not assume a decision. Original reported incident trace remains OPEN until the operator supplies a reproducible issue.

## E. Review sign-off

- [ ] Hoàng reads the updated PR files, explains changes, checks evidence and edits as needed; record actual actions (not automatically credited as editor).
- [ ] Raw operator HTTP/SQL output from A, manual screenshots and readback from B, test provider cleanup from C.
- [ ] Đăng reviews current head, CI and real E2 trace; Nhựt confirms migration/policy decisions and provider boundary; preserve remaining gaps.
- [ ] Only after acceptance change Jira status/PR readiness; PA5-31's 160 case execution remains separate.
