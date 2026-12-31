# PA5-10 · Demo integration decision

AuraTune · Group 10 · Milestone M1 · B1/G1 · D-32

| Item | Record |
| --- | --- |
| PA5-10 owner | Lê Công Minh Nhựt |
| PA5-10 reviewer | Thái Hoàng · Review pending |
| Planned milestone | 29 December 2026 at 10:00 Vietnam time (UTC+7) |
| Original ref check | 29 December 2026 at 14:51:11 Vietnam time (UTC+7) |
| Latest ref check | 31 December 2026 (UTC+7) · `main` at `173ecd8`, no remote `develop` |
| Decision status | Updated base awaiting confirmation by Nhựt · Assignment, acceptance, Hoàng’s review and Jira key pending |

D-32 calls for all 12 functional groups to be implemented through Spec Kit and integrated on `develop`. Nhựt assigns one integrator under the Team Contract. [Project Plan §2.4, D-32](../../proposal/project_plan.md#24-deliverables) · [Team Contract §1](../team-contract.md#1-team-roles-and-responsibilities) · Nhựt's PA5-10 plan (`ke-hoach/nhut.md#pa5-10`)

The PA5 planning paths in this record are relative to the local `docs/management/pa5/` directory.

## Ref check on 29 December 2026

```text
$ git status --short --branch
## docs/pa5-05-ai-validation...origin/docs/pa5-05-ai-validation
?? .codex/
$ git rev-parse HEAD
9a5d2e8bc1cdf3c2a6131530af3dcef3992bf9dd
$ git ls-remote --heads origin refs/heads/main refs/heads/develop
450e772f60bdf4e5a11049b5bddfd030acf1dc83	refs/heads/main
$ git log -1 --oneline origin/main
450e772 Merge pull request #138 from lecongminhnhut/docs/pa5-06-khoa-retest-inventory
$ git rev-parse origin/main
450e772f60bdf4e5a11049b5bddfd030acf1dc83
```

The remote lookup succeeded with exit code `0` and returned `refs/heads/main`. `refs/heads/develop` was absent at the time of the check.

The original proposal was to start `develop` from `450e772f60bdf4e5a11049b5bddfd030acf1dc83`. At 14:51, this commit included PA5-06 (#138) and PA5-07 (#134). The second check at 15:04:57 returned the same refs. [Original base](https://github.com/lecongminhnhut/AuraTune_G10/commit/450e772f60bdf4e5a11049b5bddfd030acf1dc83)

## First ref check on 31 December 2026

After fetching, `git ls-remote --heads origin refs/heads/main refs/heads/develop` returned only `refs/heads/main` at [`6dd50cf69abe11fc8997e07fe1e8b1168328ddb9`](https://github.com/lecongminhnhut/AuraTune_G10/commit/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9). Local `origin/main` matched. Three PRs have landed since the first check.

| Merged into main | What the baseline gains |
| --- | --- |
| [#136](https://github.com/lecongminhnhut/AuraTune_G10/pull/136) · `5532820` | The [061 save contract](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/060-playlist-management/061-playlist-crud/contracts/playlist-crud.md) and browser regression updates. |
| [#142](https://github.com/lecongminhnhut/AuraTune_G10/pull/142) · `f3d649e` | PA5-11's migration ledger, disposable baseline SQL, seed, manifest and [PGlite verifier](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/src/database/tests/pa5MigrationCatalog.test.mjs). |
| [#144](https://github.com/lecongminhnhut/AuraTune_G10/pull/144) · `6dd50cf` | [PA5-12 role mapping and account handoff](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/audit/pa5-12-khoa-demo-accounts-and-roles.md). The fixture identities cannot sign in. |

**Earlier approval.** On 31 December 2026, Lê Công Minh Nhựt approved `6dd50cf69abe11fc8997e07fe1e8b1168328ddb9` as the starting point for `develop`. It includes #136, the PA5-11 migration checks and seed, and the PA5-12 account documentation. The earlier proposal at `450e772` lacked all three. [Nhựt’s confirmation](../../ai-log/AI_log_1.md#pa5-10-baseline-confirmation)

## Follow-up after [#140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140) merged

The latest remote check on 31 December returned only `refs/heads/main` at [`173ecd8e463a99c829ae66797d0a0d6cc579a4eb`](https://github.com/lecongminhnhut/AuraTune_G10/commit/173ecd8e463a99c829ae66797d0a0d6cc579a4eb). Use this commit as the proposed base for `develop`. It includes the following changes since the earlier approval.

| Merge | What the integrator can use |
| --- | --- |
| [#145](https://github.com/lecongminhnhut/AuraTune_G10/pull/145) `8836e60`, [#146](https://github.com/lecongminhnhut/AuraTune_G10/pull/146) `332ddcb`, [#148](https://github.com/lecongminhnhut/AuraTune_G10/pull/148) `b0c659b` | PA5-13 Test Plan and local stack, plus Hoàng’s and Đăng’s case sets. Keep the recorded Wave 1 build separate from the integration base. |
| [#141](https://github.com/lecongminhnhut/AuraTune_G10/pull/141) `787164f` | PA5-05 evidence for rule-based intent and migration order. |
| [#140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140) `173ecd8` | Home, playback and queue fixes, including [#149](https://github.com/lecongminhnhut/AuraTune_G10/pull/149) merged into the #140 branch at `e621ea7`. Retest these on the integration build. |

Before creating the branch, record Nhựt’s confirmation of the new SHA, the integrator’s name and their acceptance. The earlier approval covers only `6dd50cf`.

Immediately before creation, the integrator checks both remote refs again. If `main` moves, show Nhựt the intervening changes and confirm the SHA. If `develop` exists, record both tips, their merge base and the commits unique to each side. Get Nhựt's approval for the synchronization plan before updating it. [Git workflow §1](../git-workflow.md#1-branching-strategy)

## Confirmations to record

| Item | Status | Who supplies the confirmation |
| --- | --- | --- |
| Integrator's full name and reason for selection | Pending assignment | Lê Công Minh Nhựt names exactly one teammate and records the reason for the choice. |
| Assignment and acceptance time | Pending both confirmations | Nhựt records when he assigned the work. The named teammate confirms acceptance and records the time they accepted, in UTC+7. |
| Target branch and full base SHA | Proposed `develop` from `173ecd8e463a99c829ae66797d0a0d6cc579a4eb` | Nhựt confirms the updated SHA. Nguyễn Khánh Đăng rechecks both refs for the handoff. |
| PA5-10 Jira key | Pending confirmation | Thái Hoàng provides the verified key and ticket link from PA5-04. |

Record the assignment as confirmed once the record links to both Nhựt's decision and the named teammate's acceptance. Add the source and actual time for each confirmation. The local PA5-04 responsibility crosswalk and a Hoàng-confirmed Jira link for PA5-10 were unavailable in the sources checked. Use `PA5-10` to track this record until Hoàng supplies the mapping. Hoàng's PA5-04 plan (`ke-hoach/hoang.md#pa5-04`) · PA5 decision questions and owners (`ke-hoach.md`)

## PR intake and approval

The integrator takes the approved PRs from PA5-19 through PA5-23 for `develop`, the migration and catalog handoff from PA5-11, and the test account handoff from PA5-12. For each PR, record its link, PA5 ID and confirmed Jira key, source branch, target branch, head SHA, author, independent reviewer and approval, affected modules, prerequisites, and test results with the SHA actually tested. Include relevant build, lint and type checks where configured. If an owner delivers regression evidence without a code change, record its SHA and outcome on the handoff list. [Git workflow §§3–4](../git-workflow.md#3-standard-workflow-steps) · [Constitution principles III–V and merge checks](../../../.specify/memory/constitution.md)

| Work | Owner | Planned reviewer and proposed merger if the integrator authored the PR | Affected application areas and checks | Evidence at intake |
| --- | --- | --- | --- | --- |
| PA5-19 (`ke-hoach/nhut.md#pa5-19`) | Lê Công Minh Nhựt | Nguyễn Thanh Huy | 100/120 recommendations, AI Host, Express/FastAPI, SSE and player/queue actions. Check catalog IDs, ordering, Gemini smoke and fallback. | [#152](https://github.com/lecongminhnhut/AuraTune_G10/pull/152) awaits review of the fixes and regression evidence. |
| PA5-20 (`ke-hoach/khoa.md#pa5-20`) | Mai Đăng Khoa | Nguyễn Thanh Huy | 010/060/070 auth and refresh, collaboration, playlist saves and listening history. Check two-account QA-26, save retries, history readback and the 064 flow. | PR, approval and test log pending. |
| PA5-21 (`ke-hoach/dang.md#pa5-21`) | Nguyễn Khánh Đăng | Lê Công Minh Nhựt | 030/080 search and albums. Check vector and keyword fallback, album order, saved albums and queue preservation. | PR, approval and test log pending. |
| PA5-22 (`ke-hoach/hoang.md#pa5-22`) | Thái Hoàng | Nguyễn Khánh Đăng | 090/110 Artist Studio, Admin and storage, including public visibility and playback. Check ownership, moderation readback, upload and byte ranges in the approved environment. | PR, approval and test log pending. |
| PA5-23 (`ke-hoach/huy.md#pa5-23`) | Nguyễn Thanh Huy | Mai Đăng Khoa | 020/040/050 Home, charts, player and queue. Regression coverage includes album playback, comments, save-to-playlist, session state and the 50/51 boundary. | On 29 December both PRs had changes requested. #136 is now in the approved base. #140 merged into main at 173ecd8. [#136](https://github.com/lecongminhnhut/AuraTune_G10/pull/136) · [#140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140) |

**29 December evidence.** PA5-23's fixture trial on `825f7a9ba35a178cf667cb16834ae39beadc6202` reported 215 passed, 1 failed, 3 pending decisions and 1 skipped out of 220 Chromium cases. At PR #140 commit `f8ff9b5326e2f6f0acc70a420856c91c463d1705`, Nhựt reported 54 frontend and 43 comment API tests passing with fixtures and requested fixes for preserving the queue when starting an album, confirming comment submission after a network error, and discarding stale playback checks. [Trial log](https://github.com/lecongminhnhut/AuraTune_G10/blob/f8ff9b5326e2f6f0acc70a420856c91c463d1705/docs/test/pa5/evidence/pa5-23-trial-run.md) · [#140 review](https://github.com/lecongminhnhut/AuraTune_G10/pull/140)

PR #136 reported 18 browser regression checks passed at `309c8ca7f786be302ae5d4d494b1997f57c9bc6a`, with QA-26 skipped pending two real test sessions. The review at that point asked what a retry should return after a failure before commit. [#136 checks and review](https://github.com/lecongminhnhut/AuraTune_G10/pull/136)

**31 December intake.** Under 061, a `503 PLAYLIST_NOT_SAVED` leaves the outcome unconfirmed. Keep the draft and retry the same body with the same `requestKey`. If the first write failed before commit, expect `201` with a new ID and no `deduplicated` field. If the write committed and readback failed, expect `201` with the original ID and `deduplicated: true`. Verify one playlist for that key and check song order in both cases. [Huy reported](https://github.com/lecongminhnhut/AuraTune_G10/pull/143#pullrequestreview-6562390528) a readback failure test on a trial combination of #145 and #140. Repeat it on the candidate.

| Open PRs on 31 December | Action before integration |
| --- | --- |
| [#147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147) and [#155](https://github.com/lecongminhnhut/AuraTune_G10/pull/155) | Check the revised Khoa cases and repeat the data load after #155 lands on the #147 branch. #147 has changes requested. |
| [#151](https://github.com/lecongminhnhut/AuraTune_G10/pull/151) | Huy reviews Nhựt’s seven case sets and confirms the Gemini environment before execution. |
| [#152](https://github.com/lecongminhnhut/AuraTune_G10/pull/152) | Verify recommendations, Host workflows and queue operations with the player changes from #140. |
| [#153](https://github.com/lecongminhnhut/AuraTune_G10/pull/153) | Isolate the backend watcher fix from the unapproved #147 commits before integration. |
| [#154](https://github.com/lecongminhnhut/AuraTune_G10/pull/154) · draft | Check the runner’s handling of skipped and failed tests before recording results. |
| [#150](https://github.com/lecongminhnhut/AuraTune_G10/pull/150) · `2606647` · review required | Check which QA-26 script is present before testing invitation, editing and revocation with two sessions. |

Require approval from at least one teammate other than the author. The author resolves conflicts with affected module owners, reruns affected checks and sends the updated diff for review. Coordinate shared routes, schema and hooks in Discord and preserve teammates' commits. If the integrator authored a PR, Nhựt confirms the named reviewer above as its merger if that teammate can merge and did not author the PR. If needed, Nhựt names another non-author with merge access in the PR. [Git workflow §4](../git-workflow.md#4-code-review-and-merging) · [Constitution principles III–IV](../../../.specify/memory/constitution.md#iii-feature-owners-coordinate-and-peers-review)

## Proposed dependency order for PA5-26

1. **Establish schema, catalog and accounts.** Đăng hands over the ordered PA5-11 migration ledger, fresh-install and upgrade results, seed/snapshot version, readbacks and recovery steps. Confirm the target database has the prerequisites already present in Git before enabling their consumers. Apply `014_artist_profile_content.sql` before `019_playable_catalog.sql`, then `020_public_song_credits.sql`. Apply `022_catalog_song_artist_roles.sql` before `023_artist_names_and_album_track_order.sql`, and `022_public_play_count_events.sql` before `029_song_total_plays.sql` for catalog, album and chart consumers. Apply `011_saved_albums.sql` before saved-album read/write, and `021_playlist_idempotent_saves.sql` before `030_playlist_save_with_songs.sql` and its atomic save consumers. For Studio and Admin, apply the prerequisites `015_artist_studio_upload.sql` and `017_admin_user_management.sql` before `018_admin_content_moderation.sql` per the PA5-11 ledger. Mai Đăng Khoa supplies the PA5-12 role evidence, aliases and separate profiles for Guest, Listener A/B, Artist, Admin and the lockout account before role-dependent checks. Share credentials via the team's approved private channel. PA5-11 (`ke-hoach/dang.md#pa5-11`) · [Migration ledger](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/database/pa5-11-migration-and-catalog.md) · PA5-12 (`ke-hoach/khoa.md#pa5-12`)
2. **Check the baseline.** On the approved checkout, install backend and database dependencies and run `node --test src/database/tests/pa5MigrationCatalog.test.mjs src/backend/tests/playlist-save-idempotency.test.js` with `NODE_ENV=test` on disposable PGlite. Record the SHA, results and fixture version before adding feature PRs. Stop on migration, seed or save failures and rerun after the owner fixes them. After each merge, record the merge SHA and repeat the affected provider and client checks.

   The [PA5-11 environment findings](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/database/pa5-11-migration-and-catalog.md#4-live-supabase-review-notes-decisions-required-before-shared-db-changes) reported seven missing migrations on shared Supabase. Nhựt and Hoàng must confirm the staging schema plan. The `pa5-fixture-v1` manifest still says `approved: false`. Keep the seed local. Block playback until real media passes a stream check, T085 until a separate catalog is approved, and login and QA-26 until Khoa supplies approved accounts and isolated sessions.

3. **Merge API and catalog providers.** Start with PA5-20 auth, history and playlist contracts. The `create_playlist_with_songs` RPC and its backend `POST /api/v1/playlists` handler must be ready before the PA5-23 queue-save client. Follow with PA5-22 visibility and stream changes before features that consume the public catalog. Merge PA5-21 search and album changes before the players and queue flows consuming any revised album payload or ordering.
4. **Merge AI consumers and client changes.** Merge PA5-19 after the history and catalog contracts it uses. Land any Express/FastAPI or SSE/action contract changes before the UI consuming them. Merge PA5-23 once the affected providers are ready and the integrator has verified that the base contains #136. In #140, the `GET /songs/:id/comments` backend support for `before` and `next_before` must land with or ahead of the frontend pagination client. If a PR changes shared player/queue behavior consumed by PA5-19 or PA5-21, schedule that provider change before its consumers and agree on the final order with the affected owners. PA5-26 integration plan (`ke-hoach/nhut.md#pa5-26`) · [#140 dependency and API notes](https://github.com/lecongminhnhut/AuraTune_G10/pull/140)

## Candidate checks and workflow evidence

Run all four CI-equivalent groups on the integrated `develop` candidate. Capture the full checkout SHA with `git rev-parse HEAD` in every check log. Record the command, time, environment and fixture or service mode, result, skipped or blocked cases, and log link. Tie targeted browser/build checks, PA5-12 role checks and applicable opt-ins such as QA-26 and real Gemini to the candidate SHA as well. Record the catalog/model version, migration state and actual outcome for each service check. Candidate runs are pending PA5-26. PA5-26 acceptance (`ke-hoach/nhut.md#pa5-26`) · [CI workflow at the observed base](../../../.github/workflows/ci.yml)

| Group | Condition on the candidate |
| --- | --- |
| Frontend | Node.js 24. In `src/frontend`, run `npm ci`, `npm test` with `NODE_ENV=test`, and `npm run build`. Save the build result and run the affected flows in the demo browser. |
| Backend | Node.js 24. Run `npm ci` in `src/backend` and `src/database`. Run `npm test` in `src/backend` with `NODE_ENV=test`, PostgreSQL 17 and its Docker container named for `FOLLOW_PG_CONTAINER` as in CI, then `npm run test:artist-migrations`. |
| Supabase and Firebase integration | Node.js 24, Supabase CLI 2.76.17 and Firebase Auth emulator. Install backend and database dependencies, then run `bash src/backend/tests/integration/services/run-local.sh` from the repo root. Capture the result on the disposable local stack. |
| AI service | Python 3.13. Install the CI dependencies, including CPU PyTorch, in `src/ai-service`. Run `python -m pip check`, `python -m pytest -ra tests` and `python test_agent.py` with `GEMINI_API_KEY` empty and the CI offline settings. Record an applicable live Gemini check with its own mode and log. |

`ci.yml` triggers on PRs targeting `main` and pushes to `main`. All four named jobs must pass on the current PR run before merging into `main`. Record the run URL and the actual checkout SHA reported by each job, including the PR merge commit when that is what ran. [Constitution merge checks](../../../.specify/memory/constitution.md#development-workflow-and-merge-checks) · [CI workflow](../../../.github/workflows/ci.yml)

`staging-smoke.yml` is a manual `workflow_dispatch`. Its job requires `refs/heads/main` and uses the GitHub `staging` environment to check the hosted Supabase and Firebase Auth path. Give this run its own evidence entry containing the run URL, time, `main` checkout SHA, environment and service aliases, and result. Capture the deployed backend SHA when available. Status is pending a staging run. [Staging smoke workflow](../../../.github/workflows/staging-smoke.yml)

## Handoff for PA5-26

Before integration, Nhựt records the named integrator's acceptance. Hoàng confirms the PA5-10 Jira key and records the review. Đăng and Khoa hand over the approved migration/catalog and test accounts. The PR owners and reviewers close the findings above, confirm the final order and supply SHA-specific results.

PA5-26 owns the merges and demo pin. By the planned handoff on 3 January 2027 at 12:00 UTC+7, the integrator gives Lê Công Minh Nhựt and Nguyễn Thanh Huy the full candidate SHA on `develop`, the ordered list of merged PRs and merge SHAs, and the check logs. Include the frontend build, backend and AI startup instructions, the migration and catalog versions, environment aliases, and any open or blocked checks with an owner. Nguyễn Khánh Đăng reviews the PA5-26 handoff. Huy uses the candidate and its evidence for PA5-27. PA5-26 (`ke-hoach/nhut.md#pa5-26`) · PA5-27 (`ke-hoach/huy.md#pa5-27`)

## Draft for Hoàng's review and Jira update

> Hoàng, nhờ bạn review biên bản PA5-10, kiểm tra phần phân công và gửi mã cùng link Jira theo PA5-04. Ngày 31/12/2026, `main` đã tới `173ecd8e463a99c829ae66797d0a0d6cc579a4eb`, chưa thấy `develop`. Đề xuất dùng SHA này vì đã có Test Plan, local stack và bản sửa trình phát của #140. Nhựt cần xác nhận lại SHA trước khi tạo nhánh. Nhóm vẫn chờ Nhựt phân công người tích hợp. Khi người được phân công nhận việc, nhờ bạn ghi họ tên, thời điểm giao và nhận việc, nhánh, SHA và link xác nhận vào Jira. Ở PA5-26, người tích hợp sẽ giao SHA ứng viên, danh sách PR đã gộp và log kiểm cho Nhựt và Huy.
