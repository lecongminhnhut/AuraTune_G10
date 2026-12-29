# PA5-10 · Demo integration decision

AuraTune · Group 10 · Milestone M1 · B1/G1 · D-32

| Item | Record |
| --- | --- |
| PA5-10 owner | Lê Công Minh Nhựt |
| PA5-10 reviewer | Thái Hoàng · Review pending |
| Planned milestone | 29 December 2026 at 10:00 Vietnam time (UTC+7) |
| Ref check | 29 December 2026 at 14:51:11 Vietnam time (UTC+7) |
| Decision status | Proposed · Assignment, base approval and Jira key pending |

D-32 calls for all 12 functional groups to be implemented through Spec Kit and integrated on `develop`. Nhựt assigns one integrator under the Team Contract. [Project Plan §2.4, D-32](../../proposal/project_plan.md#24-deliverables) · [Team Contract §1](../team-contract.md#1-team-roles-and-responsibilities) · Nhựt's PA5-10 plan (`ke-hoach/nhut.md#pa5-10`)

The PA5 planning paths in this record are relative to the local `docs/management/pa5/` directory.

## Ref check and proposed base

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

Propose to Nhựt that `develop` start from `450e772f60bdf4e5a11049b5bddfd030acf1dc83`. Both the remote ref and the local `origin/main` tracking ref identify this exact commit on the stable branch. It includes PA5-06 via PR #138 and the PA5-07 semantic evaluator and test changes absent from the checkout. Its Git commit time is 11:09:23 UTC+7 on 29 December, and the proposal uses the 14:51 observation. Before creating the branch, the integrator rechecks origin. If `develop` appears, record both tip SHAs, their merge base and the commits unique to each side, then get Nhựt's approval for the synchronization plan. Record any revised base with Nhựt's approval. [Main commit](https://github.com/lecongminhnhut/AuraTune_G10/commit/450e772f60bdf4e5a11049b5bddfd030acf1dc83) · [Git workflow §1](../git-workflow.md#1-branching-strategy)

## Confirmations to record

| Item | Status | Who supplies the confirmation |
| --- | --- | --- |
| Integrator's full name and reason for selection | Pending assignment | Lê Công Minh Nhựt names exactly one teammate and records the reason for the choice. |
| Assignment and acceptance time | Pending both confirmations | Nhựt records when he assigned the work. The named teammate confirms acceptance and records the time they accepted, in UTC+7. |
| Target branch and full base SHA | `develop` from `450e772f60bdf4e5a11049b5bddfd030acf1dc83` proposed | Nhựt records the approved branch and full SHA. Nguyễn Khánh Đăng verifies the refs and SHA for the handoff. |
| PA5-10 Jira key | Pending confirmation | Thái Hoàng provides the verified key and ticket link from PA5-04. |

Record the assignment as confirmed once the record links to both Nhựt's decision and the named teammate's acceptance. Add the source and actual time for each confirmation, plus Nhựt's approved branch and base. The local PA5-04 responsibility crosswalk and a Hoàng-confirmed Jira link for PA5-10 were unavailable in the sources checked. Use `PA5-10` to track this record until Hoàng supplies the mapping. Hoàng's PA5-04 plan (`ke-hoach/hoang.md#pa5-04`) · PA5 decision questions and owners (`ke-hoach.md`)

## PR intake and approval

The integrator takes the approved PRs from PA5-19 through PA5-23 for `develop`, the migration and catalog handoff from PA5-11, and the test account handoff from PA5-12. For each PR, record its link, PA5 ID and confirmed Jira key, source branch, target branch, head SHA, author, independent reviewer and approval, affected modules, prerequisites, and test results with the SHA actually tested. Include relevant build, lint and type checks where configured. If an owner delivers regression evidence without a code change, record its SHA and outcome on the handoff list. [Git workflow §§3–4](../git-workflow.md#3-standard-workflow-steps) · [Constitution principles III–V and merge checks](../../../.specify/memory/constitution.md)

| Work | Owner | Planned reviewer and proposed merger if the integrator authored the PR | Affected application areas and checks | Evidence at intake |
| --- | --- | --- | --- | --- |
| PA5-19 (`ke-hoach/nhut.md#pa5-19`) | Lê Công Minh Nhựt | Nguyễn Thanh Huy | 100/120 recommendations, AI Host, Express/FastAPI, SSE and player/queue actions. Check catalog IDs, ordering, Gemini smoke and fallback. | PR, approval and test log pending. |
| PA5-20 (`ke-hoach/khoa.md#pa5-20`) | Mai Đăng Khoa | Nguyễn Thanh Huy | 010/060/070 auth and refresh, collaboration, playlist saves and listening history. Check two-account QA-26, save retries, history readback and the 064 flow. | PR, approval and test log pending. |
| PA5-21 (`ke-hoach/dang.md#pa5-21`) | Nguyễn Khánh Đăng | Lê Công Minh Nhựt | 030/080 search and albums. Check vector and keyword fallback, album order, saved albums and queue preservation. | PR, approval and test log pending. |
| PA5-22 (`ke-hoach/hoang.md#pa5-22`) | Thái Hoàng | Nguyễn Khánh Đăng | 090/110 Artist Studio, Admin and storage, including public visibility and playback. Check ownership, moderation readback, upload and byte ranges in the approved environment. | PR, approval and test log pending. |
| PA5-23 (`ke-hoach/huy.md#pa5-23`) | Nguyễn Thanh Huy | Mai Đăng Khoa | 020/040/050 Home, charts, player and queue. Regression coverage includes album playback, comments, save-to-playlist, session state and the 50/51 boundary. | PR #140 follows #136. Both were open against `main` and had changes requested. Their approval and review against `develop` are pending. [#136](https://github.com/lecongminhnhut/AuraTune_G10/pull/136) · [#140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140) |

PA5-23's fixture trial on `825f7a9ba35a178cf667cb16834ae39beadc6202` reported 215 passed, 1 failed, 3 pending decisions and 1 skipped out of 220 Chromium cases. On PR #140's head `f8ff9b5326e2f6f0acc70a420856c91c463d1705`, Nhựt reported 54 frontend and 43 comment API tests passing with fixtures and requested fixes for preserving the queue when starting an album, confirming comment submission after a network error, and discarding stale playback checks. Huy resolves the findings with Khoa, Đăng and Nhựt as applicable. [Trial log](https://github.com/lecongminhnhut/AuraTune_G10/blob/f8ff9b5326e2f6f0acc70a420856c91c463d1705/docs/test/pa5/evidence/pa5-23-trial-run.md) · [#140 review](https://github.com/lecongminhnhut/AuraTune_G10/pull/140)

PR #136 reported 18 browser regression checks passed at `309c8ca7f786be302ae5d4d494b1997f57c9bc6a`, with QA-26 skipped pending two real test sessions. Huy and Khoa address the current review finding on the expected retry result when the first playlist save fails before commit. Recheck the relevant tests after adapting #136 and #140 to `develop`. [#136 checks and review](https://github.com/lecongminhnhut/AuraTune_G10/pull/136)

Require approval from at least one teammate other than the author. The author resolves conflicts with affected module owners, reruns affected checks and sends the updated diff for review. Coordinate shared routes, schema and hooks in Discord and preserve teammates' commits. If the integrator authored a PR, Nhựt confirms the named reviewer above as its merger if that teammate can merge and did not author the PR. If needed, Nhựt names another non-author with merge access in the PR. [Git workflow §4](../git-workflow.md#4-code-review-and-merging) · [Constitution principles III–IV](../../../.specify/memory/constitution.md#iii-feature-owners-coordinate-and-peers-review)

## Dependency order for PA5-26

1. **Establish schema, catalog and accounts.** Đăng hands over the ordered PA5-11 migration ledger, fresh-install and upgrade results, seed/snapshot version, readbacks and recovery steps. Confirm the target database has the prerequisites already present in Git before enabling their consumers. Apply `014_artist_profile_content.sql` before `019_playable_catalog.sql`, then `020_public_song_credits.sql`. Apply `022_catalog_song_artist_roles.sql` before `023_artist_names_and_album_track_order.sql`, and `022_public_play_count_events.sql` before `029_song_total_plays.sql` for catalog, album and chart consumers. Apply `011_saved_albums.sql` before saved-album read/write, and `021_playlist_idempotent_saves.sql` before `030_playlist_save_with_songs.sql` and its atomic save consumers. For Studio and Admin, apply the prerequisites `015_artist_studio_upload.sql` and `017_admin_user_management.sql` before `018_admin_content_moderation.sql` per the PA5-11 ledger. Mai Đăng Khoa supplies the PA5-12 role evidence, aliases and separate profiles for Guest, Listener A/B, Artist, Admin and the lockout account before role-dependent checks. Share credentials via the team's approved private channel. PA5-11 (`ke-hoach/dang.md#pa5-11`) · [Migration ledger](https://github.com/lecongminhnhut/AuraTune_G10/blob/41d527a80e1b87046c81ae96948635e023b09166/docs/test/pa5/database/pa5-11-migration-and-catalog.md) · PA5-12 (`ke-hoach/khoa.md#pa5-12`)
2. **Merge API and catalog providers.** Start with PA5-20 auth, history and playlist contracts. The `create_playlist_with_songs` RPC and its backend `POST /api/v1/playlists` handler must be ready before the PA5-23 queue-save client. Follow with PA5-22 visibility and stream changes before features that consume the public catalog. Merge PA5-21 search and album changes before the players and queue flows consuming any revised album payload or ordering.
3. **Merge AI consumers and client changes.** Merge PA5-19 after the history and catalog contracts it uses. Land any Express/FastAPI or SSE/action contract changes before the UI consuming them. Merge PA5-23 after the affected provider changes and after #136 is approved and its prerequisite changes are integrated. In #140, the `GET /songs/:id/comments` backend support for `before` and `next_before` must land with or ahead of the frontend pagination client. If a PR changes shared player/queue behavior consumed by PA5-19 or PA5-21, schedule that provider change before its consumers and agree on the final order with the affected owners. PA5-26 integration plan (`ke-hoach/nhut.md#pa5-26`) · [#140 dependency and API notes](https://github.com/lecongminhnhut/AuraTune_G10/pull/140)

PA5-11's PR #142 was open against `main` with changes requested. Its head `41d527a80e1b87046c81ae96948635e023b09166` has evidence of five passing PGlite checks for the migration chain and `pa5-fixture-v1`. The snapshot manifest is pending approval. Đăng and Hoàng need to confirm the catalog and migration handoff, including the cases that require test media or a separate catalog. Nhựt and Hoàng need to confirm the staging schema plan for the seven migrations reported missing on shared Supabase. Record dependent checks as blocked while their schema, media or account prerequisites are unavailable. [#142 review](https://github.com/lecongminhnhut/AuraTune_G10/pull/142) · [PA5-11 environment findings](https://github.com/lecongminhnhut/AuraTune_G10/blob/41d527a80e1b87046c81ae96948635e023b09166/docs/test/pa5/database/pa5-11-migration-and-catalog.md#4-live-supabase-review-notes-decisions-required-before-shared-db-changes)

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

Before integration, Nhựt confirms the branch and base and records the named integrator's acceptance. Hoàng confirms the PA5-10 Jira key and records the review. Đăng and Khoa hand over the approved migration/catalog and test accounts. The PR owners and reviewers close the findings above, confirm the final order and supply SHA-specific results.

PA5-26 owns the merges and demo pin. By the planned handoff on 3 January 2027 at 12:00 UTC+7, the integrator gives Lê Công Minh Nhựt and Nguyễn Thanh Huy the full candidate SHA on `develop`, the ordered list of merged PRs and merge SHAs, and the check logs. Include the frontend build, backend and AI startup instructions, the migration and catalog versions, environment aliases, and any open or blocked checks with an owner. Nguyễn Khánh Đăng reviews the PA5-26 handoff. Huy uses the candidate and its evidence for PA5-27. PA5-26 (`ke-hoach/nhut.md#pa5-26`) · PA5-27 (`ke-hoach/huy.md#pa5-27`)

## Draft for Hoàng's review and Jira update

> Hoàng, nhờ bạn review biên bản PA5-10 và gửi mã Jira đã xác nhận theo PA5-04. Lượt kiểm lúc 14:51 ngày 29/12/2026 (UTC+7) thấy `main` tại `450e772f60bdf4e5a11049b5bddfd030acf1dc83` và chưa thấy `develop`. Nhờ ghi base này là đề xuất cho tới khi Nhựt xác nhận nhánh và SHA, đồng thời người được Nhựt chỉ định xác nhận nhận việc. Khi đủ bằng chứng, cập nhật Jira với họ tên, thời điểm nhận việc, nhánh, SHA gốc và liên kết xác nhận. Ở PA5-26, người tích hợp sẽ giao SHA ứng viên, danh sách PR đã gộp và log kiểm cho Nhựt và Huy.
