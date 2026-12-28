# PA5-06 — Retest inventory for Groups 010, 060 and 070

Prepared by: Mai Đăng Khoa | Reviewer: Thái Hoàng | Review state: Pending

**Baseline reviewed:** `ac2b717f31bf6076d2e779f4dbebe44662f523db` (2026-12-28). PA4 source: [`PA4_Section_E_evidence.md`](../PA4_Section_E_evidence.md). This inventory distinguishes historical runs from post-fix retests; it does not claim that open scenarios passed. `docs/PA/feature-status-by-member.md` is absent in this checkout (`docs/PA` only contains `PA2-2026.pdf`). Jira was not edited from this workspace.

## Findings and retest disposition

| Group / cases | Existing evidence | Retest required / current disposition | Jira handoff |
| --- | --- | --- | --- |
| 010 refresh/session (013 scenarios 1–3; PA5 cases `PA5-TC-010-002-07/08/09`) | Historical PA4 observation (Section E “Observations for other groups”; before PR #94): parallel refresh sometimes returned two 401s after reload/restart, other reloads returned 200. Current code has rotation and grace handling in `authController.js`/`authRepository.js`; that code change is not a live retest. UC-010-007/008 are active-session listing/logout-all, not refresh. | **Open, P0.** Re-run reload and simultaneous refresh with a controlled account. Capture each response, cookie rotation (redacted), session row/revocation and a follow-up authenticated read. Exercise the configured 60-second grace and stale-token reuse independently. Backend restart alone is not established as cause. | Link case result to the auth acceptance issue; file/keep a defect if valid parallel refresh loses the session. |
| 010 OAuth / lockout (`PA5-TC-010-004-*`, `010-005-*`, `010-002-05/06`) | PA4 evidence has no provider-backed OAuth or dedicated lockout run. These are the relevant planned case IDs in `pa5/ke-hoach/khoa.md`; lockout belongs to local login UC-010-002. | **Open / environment-gated.** Run provider cases only with approved credentials/callback; otherwise mark Blocked. Use a dedicated lockout identity and verify the threshold, recovery, and that a separate account is unaffected. | Record provider/config state and sanitized observations; never attach tokens, cookies, or credentials. |
| 060 AI playlist 064 (`PA5-TC-060-016-01/03/04/05/06/07/08/09`) | Historical PA4 L8 (2026-11-22) records Gemini `gemini-3.1-flash-lite`, 13 catalog tracks, regenerate/edit/private save, reload readback and no-key 503 fallback. The PA4 reconciliation identifies T029 and explicitly leaves session expiry unrun. | **Partial.** Repeat session-expiry/failure and idempotent-save paths against current code; verify provider/config, playable catalog and the 5-second target. L8 is evidence only for the cases it describes, not all 064 requirements. | Keep partial until expiry and current configured-provider runs are attached; distinguish live generation from service-down fallback. |
| 060 collaboration 065 / QA-26 (`PA5-TC-060-011/012/013/014-*`) | Historical PA4 L7 (2026-11-22) covered owner enable/disable, public visitor, unknown-email invite and permissions for one account; T026 explicitly leaves accepting/editing as collaborator, revoke, attribution and concurrent edit open. Current QA-26 source (introduced by `d328bde2c3ef80ef6ffc58760927ebd93d76b13a`) is gated on `QA_PLAYLIST_API_BASE`, `QA_PLAYLIST_TOKEN_A`, `QA_PLAYLIST_TOKEN_B`; no execution result is recorded here. | **Open, P0.** Run with two isolated users and a disposable fixture. QA-26 covers invite, member add/reorder/remove, stale-page revoke and denied write, but does not establish simultaneous competing edits or owner-side readback. Capture actual run/config; separately test stale-revision conflict and owner-only controls. | A skipped QA-26 is Not run, not Pass. Attach sanitized output and send reproducible authorization/readback bugs to PA5-20. |
| 060 playlist ordering / transaction (`PA5-TC-060-014-02/03/04/07`, related 062 cases) | Historical PA4 L4–L5 (2026-11-22) shows single-account create/add/reorder/readback. PR #117 is merge `7dab0f63a1151a0e07a9717d3c39dd289d826acf` (“persist drag reorder, dedupe repeated saves, add playlist suggestions”). This merge is a code-change reference, not evidence of two-editor conflict behavior. | **Open for concurrent retest.** Have A and B edit the same collaborative playlist from a shared starting revision. Verify stale/current writes, final API and DB/UI order after reload, plus behavior for hidden/unavailable entries. | Cite PR #117 and attach both-session readbacks; do not infer concurrency coverage from the single-account L4/L5 run. |
| 070 history 071 (`PA5-TC-070-001/002/003/004/007-*`) | Historical L1–L3 and L9–L10 are Group 040 playback/history integration observations, not acceptance of all Group 070. L9/L10 (2026-12-02) prove one qualifying record/readback across restart and clear-all confirmation/deletion/readback for one account. The 071 quickstart still marks broader rollout/scenario execution remaining. | **Partial.** Retest event idempotency/replay, one-row delete/cross-user denial, stable pagination with equal timestamps, clear cancellation, retention boundary/purge and account isolation using controlled data. | Link only the exact L-case evidence; keep the rest open until 071-specific runs exist. |
| 070 analytics 072/073 (`PA5-TC-070-005/006-*`) | Current quickstarts require controlled history/artist/genre fixtures; 073 says scenario execution remains. The PA5-05 101 API evidence is related history analysis, not proof of 072/073 UI acceptance. | **Open / partial API evidence only.** Validate 7/30/365-day windows, threshold and deletion/retention exclusions, deterministic ties, multi-genre counting, empty state, owner isolation and representative load using approved timezone. Record API and UI outcomes separately. | Keep 072/073 open until fixture, request/response and UI evidence are attached. |

## Run prerequisites and evidence format

1. Use two separate disposable listener accounts for collaboration and separate dedicated account for lockout. Do not place credentials, refresh tokens, cookies, or unredacted request headers in evidence.
2. Before a live run, record branch/commit SHA, migration state, provider/service availability, fixture identifiers, case ID, start time (UTC+7), expected result, actual result and evidence path. Mark each case **Pass**, **Fail**, **Blocked** or **Not run**; a skipped automated test is **Not run**.
3. For live DB checks, capture only test-owned rows and verify both the API/UI readback and persisted row. Use a disposable DB or clean up test data after recording.
4. Cases that fail with a reproducible product defect go to PA5-20 with steps, sanitized logs and SHA. Provider credentials, missing second account, or unavailable migration are blockers, not product passes.

## Sources checked

- `docs/test/PA4_Section_E_evidence.md` (L1–L10 and task reconciliation for 064/065)
- `src/frontend/e2e/qa-regressions.spec.js` (QA-26 skip gate and two-session flow)
- `src/backend/controllers/authController.js` and `src/backend/repositories/authRepository.js` (refresh rotation/grace/current session storage)
- `src/backend/services/playlistService.js` and `src/backend/repositories/playlistRepository.js` (revision, readback and write handling)
- `src/backend/repositories/historyRepository.js` (history read/query behavior)
- `specs/010-authentication/013-session-management/quickstart.md`
- `specs/060-playlist-management/064-ai-playlist-generation/quickstart.md`
- `specs/060-playlist-management/065-collaborative-playlists/quickstart.md`
- `specs/070-listening-history/071-listening-history/quickstart.md`
- `specs/070-listening-history/072-listening-duration-analytics/quickstart.md`
- `specs/070-listening-history/073-top-artists-and-genres/quickstart.md`
- Git history: PR #94 merge `e4aa83b543e9b7db468eb67053d7b84596f922e0` (010/session and related playlist/history changes); PR #100 merge `d0ea1eea5ec13ef7332e9116414d56a50fc67dc4` (070); PR #117 merge `7dab0f63a1151a0e07a9717d3c39dd289d826acf` (playlist ordering/save); `d328bde2c3ef80ef6ffc58760927ebd93d76b13a` introduced QA-26. PR #122's plan note records that QA-26 had been skipped for lack of two sessions; it does not supply a run result.

## Handoff to Thái Hoàng

Use the table above to update Jira with the named open/partial cases. Attach the run evidence when available, especially the two-account QA-26 run and the parallel refresh result. This handoff is ready for review; Jira synchronization and provider-backed/two-account executions remain external or environment-dependent follow-up work.
