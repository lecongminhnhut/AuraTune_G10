# PA5-22 — Studio, Admin and storage: targeted remediation and handoff

_Performed by: Thái Hoàng (AI-assisted), Reviewed by: Nguyễn Khánh Đăng (review on 02 Jan 2027; revised version pending), Edited by: []_

> **Review revision, 02 January 2027:** Đăng's latest review and Nhựt's delayed-chunk HTTP counterexample are addressed in the code follow-up below. See [review status and evidence](operator-verification-2027-01-02.md#5-review-follow-up--02-january-2027), [remaining E2 runbook](review-e2-runbook.md), and [official AI usage](../../../../ai-log/AI_log_4.md#pa5-22-ai-review). PR #164 remains Draft; historical results below are not acceptance of this revision.

> **Follow-up, 02 January 2027:** This file records the initial targeted remediation checkpoint. See [MacBook E2, Cloudinary and review handoff](operator-verification-2027-01-02.md) for subsequent CI and operator-reported results, open scope decisions, AI-use update and acceptance limits. The pending statements below describe the initial checkpoint, not the latest execution state.

| Field | Value |
| --- | --- |
| Jira | [SCRUM-235 / PA5-22](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-235) |
| Date | 02 January 2027 (ICT) |
| Owner / reviewer | Thái Hoàng (24120316) / Nguyễn Khánh Đăng |
| Baseline | [main at 6dbd74bedff136011f18aea30b8fc42bd2bd431f](https://github.com/lecongminhnhut/AuraTune_G10/commit/6dbd74bedff136011f18aea30b8fc42bd2bd431f) |
| Scope | Group 090/093 and 110/112, controlled storage; **partial remediation, not acceptance** |
| Evidence | [Targeted red/green log](targeted-regression.log); backend test `src/backend/tests/pa5-22-regression.test.js` |
| Review | Pending; no user/reviewer sign-off or whole-service pass claimed |

## 1. Confirmed failure modes and changes

These are reproducible *fault-injection/contract* failures on the verified baseline, not reports of incidents in hosted Supabase or Cloudinary. The user reported additional real application issues and plans to send traces; those are not yet diagnosed.

| Bug | Area / case linkage | Reproduction and pre-fix result | Change and target evidence |
| --- | --- | --- | --- |
| PA5-22-01 | 093 managed storage; PA5-TC-090-005-01 | A mock upstream HEAD reports 5 bytes; GET Range 1–3 returns a matching 206 header but body contains 2 or 4 bytes, including excess in a second chunk. The old stream finishes successfully. | Reuse the bounded stream path, require exact upstream EOF for authenticated managed media, preserve backpressure and cancellation. Reject malformed range/body; valid single and multi-chunk ranges return exactly 3 bytes. No raw URLs or wider provider permissions. |
| PA5-22-02 | 093 upload; PA5-TC-090-005-10 | Inject a finalize failure, followed by lookup status committed with missing, noncanonical or out-of-range song ID. Old service resolves as replay success. | A reconciliation response must have a canonical positive signed-bigint song ID before returning success; otherwise preserve original failure. Valid commit and pending controls preserved. No provider-object deletion and no new retry policy. |
| PA5-22-03 | 112 Admin moderation; UC-110-005 | Mock a nonmatching/malformed DB response to restrict/restore, or an unexpected success response to terminal delete. Old repository returns truthy data as success. | Validate target ID, changed flag, state, artist preference and reason against the requested action. Duplicate restriction preserves the existing reason, including a legacy null reason; new restriction must have a reason. Restore must clear reason. Existing SQL role denial and DELETE prohibition remain; no new mutation or migration introduced. |

## 2. Verification and environment limits

- Matched the seven baseline source/dependency files to the GitHub tree blob IDs before exercising the changes.
- Node 24.24.0, targeted tests: **red 6 passed / 7 failed; green 13 passed / 0 failed**. Existing unchanged metadata validation: **7 passed / 0 failed**.
- This isolated checkout does not contain a full Git clone or installed npm dependencies. The adapter test explicitly injects Cloudinary, repository/RPC, file bytes and audio-validator fixtures. To permit imports locally, [local-test-imports.mjs](local-test-imports.mjs) supplies fail-on-use placeholders only for Cloudinary configuration and file-type; the test never calls them. This is not an npm-install, Express integration, decoder, browser, shared-Supabase, or live-provider run. The actual CI/test command below loads real installed dependencies, without the shim.
- Full regression and CI on the PR head: pending.
- No migration, live DB mutation, cloud upload/delete, production flag change, or personal credential access was performed.

From the PR checkout, with Node 24 and lockfile dependencies installed:

```sh
npm --prefix src/backend ci
npm --prefix src/database ci
node --test src/backend/tests/pa5-22-regression.test.js src/backend/tests/studio-metadata-validation.test.js
npm --prefix src/backend test
node --test src/database/tests/pa5MigrationCatalog.test.mjs
```

For an isolated repeat of the limited smoke only (not a replacement for the preceding commands):

```sh
node --import ./docs/test/pa5/evidence/pa5-22/local-test-imports.mjs --test src/backend/tests/pa5-22-regression.test.js
```

## 3. Further verification and owner decisions (open)

| Gate | Evidence to obtain | State |
| --- | --- | --- |
| Real storage | Approved dedicated test Cloudinary project, synthetic MP3, owner upload, reload, matching provider object/catalog record, first and last authenticated byte range with exact bytes (and invalid range 416 if applicable). Record only sanitized IDs and status; clean up only authorized test data. | Pending local MacBook execution |
| Studio / follow | E2 role/session separation; own metadata changes, foreign writes denied, follow/unfollow persistence, hide/unhide, deletion in isolated fixture, new Listener playback eligibility. | Pending local MacBook execution |
| Admin | Admin vs Listener/Artist access; ban/unban on disposable identity, moderation DB readback, listener visibility/restore; statistics verified against independent readback. | Pending local MacBook execution |
| Shared DB prerequisites | PA5-11's 29 Dec read-only audit found 7 missing migrations (012 playlist workflows; 013 Studio lifecycle and catalog workflow filters; 015 Studio upload; 017 Admin users; 018 moderation; 019 platform statistics). This is a dated finding, not a new reading on Jan 2. PA5-12 fixture aliases do not prove hosted authentication. Đăng/Nhựt/Hoàng coordinate approved migration rollout; never seed/reset the shared DB. | Pending current environment confirmation |
| Admin scope | D08-01 role change, D08-03 comment moderation policy, D08-04 Tracks definition, D08-05 AI/reset scope. D08-02 reversible restriction only; don't implement physical delete. | Open pending approval |
| Studio scope | D08-06 controlled media activation only on local approved database + test provider; no production guard bypass. Verify visible transfer progress, commit and eligibility, note current hidden initial state separately if product expectation differs. | Open |
| PA5-31 | Execute the reviewed 160 case set separately using pinned build and role fixture; do not convert these 13 targeted tests into 160 passes. | Separate task |

References: [PA5-08 audit](../pa5-08/PA5-08-Hoang-Audit.md), [PA5-11 ledger](../../database/pa5-11-migration-and-catalog.md), [PA5-12 personas](../../audit/pa5-12-khoa-demo-accounts-and-roles.md), [PA5-13 Test Plan](../../test-plan.md), [PA5-17 cases](../../cases/hoang.md).

**Handoff:** Đăng reviews source, test results and migration/role policy; Huy verifies cross-feature public playback; Nhựt confirms controlled Cloudinary boundary and integrates approved code into the candidate. Keep SCRUM-235 In Progress until real evidence and reviewer confirmation meet the complete task criteria.

## 4. AI usage (historical draft; superseded by official entry)

| Field | Value |
| --- | --- |
| Date | 2027-01-02 |
| Assigned member | Thái Hoàng |
| AI tool and model | ChatGPT, GPT-6.2 |
| Groups | 090 / 110 and storage |
| Purpose | Source review, regression reproduction, bounded fixes, evidence and handoff |

Official entries: [initial PA5-22 implementation](../../../../ai-log/AI_log_4.md#pa5-22-ai-initial), [E2 operator guidance](../../../../ai-log/AI_log_4.md#pa5-22-ai-e2), [review follow-up](../../../../ai-log/AI_log_4.md#pa5-22-ai-review). The original draft is retained below as a historical checkpoint.

Original user prompt:

> ở PA5-17 tôi đã được merged vào github tôi muốn bạn đến với task ngày 2/1 đó chính là sửa lỗi studio, admin, storage

AI matched source blobs to the current main, consulted PA5-08/10/11/12/13/17, reproduced seven failing assertions with isolated dependencies and implemented three narrowly scoped fixes. The user confirmed they can run on their MacBook and will supply real application error traces; those results have not been received. No claims of owner editing or reviewer approval.

- [x] Targeted fixture tests run, limitations recorded.
- [x] Project requirements, policy and test-case links reviewed.
- [x] Negative controls exercised for malformed acknowledgements and lengths.
- [ ] Full-service readback and CI verified.
- [ ] Owner self-review and reviewer confirmation.

Result: targeted regression passes; full PA5-22 acceptance pending.
