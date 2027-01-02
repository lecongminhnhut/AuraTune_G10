# PA5-22 — E2 MacBook, Cloudinary and review handoff

_Performed by: Thái Hoàng (AI-assisted), Reviewed by: Nguyễn Khánh Đăng (review on 02 Jan 2027; revised version pending), Edited by: []_

> **Historical snapshot:** the original MacBook runs below were on `cebd1a7`. See [§5](#5-review-follow-up--02-january-2027) for the reviewed implementation and latest verification. PR is now Draft.

| Field | Value |
| --- | --- |
| Date | 02 January 2027 (ICT) |
| Jira | [SCRUM-235](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-235) |
| Pull request | [#164](https://github.com/lecongminhnhut/AuraTune_G10/pull/164) |
| Assigned owner / reviewer | Thái Hoàng (24120316) / Nguyễn Khánh Đăng |
| Tested implementation | `cebd1a77876a5f50f246699d4f96bff2074c9c54` (baseline main `6dbd74b`) |
| Environment | E2: isolated Supabase CLI stack on Hoàng's MacBook, PA5-11 synthetic catalog and PA5-12 test aliases, test-only Cloudinary product environment |
| Status | **Review requested; not merge approval or complete task acceptance.** |

## 1. Evidence provenance

- [Initial remediation and red/green tests](README.md) documents three narrow fixes to managed streaming, Studio upload reconciliation and Admin moderation acknowledgements.
- **Independent CI:** [run 264](https://github.com/lecongminhnhut/AuraTune_G10/actions/runs/53236621744) on tested implementation `cebd1a7`, four jobs successful. Backend test log: 612 tests, 587 pass, 0 fail, 25 skipped; separate artist visibility migration job step 8/8 pass. The 13 new targeted tests passed in CI with installed dependencies.
- **Operator-provided outputs:** Hoàng pasted test counts, sanitized DB rows and provider-probe JSON in the working conversation. This document transcribes relevant values only. The assistant did not operate the MacBook, its database or Cloudinary account, and did not independently capture screenshots of its UI.
- **Operator confirmation:** Hoàng explicitly reported the manually guided sequences achieved their expected outcomes; intermediate HTTP/SQL traces and screenshots were not supplied for all steps. Do not describe those confirmations as raw logs, independently executed E2 tests, or proof of all 160 designed cases.

## 2. Test and service readback ledger

| Check | Observation | Evidence type / conclusion |
| --- | --- | --- |
| Targeted red/green | 6 pass, 7 fail before; 13/13 after, isolated dependencies and injected fixtures | Initial [log](targeted-regression.log); fixture scope only |
| MacBook targeted regression | `cebd1a7`, 13 tests, 13 pass, 0 fail, 0 skipped, 160.374458 ms | Operator-provided terminal transcript |
| Metadata validation | 7/7 pass in earlier MacBook checkout (not attributed to `cebd1a7`); unchanged metadata test additionally passed 7/7 in the initial isolated run | Operator transcript + initial log |
| GitHub CI | Frontend, Backend, AI service, Supabase/Firebase integration: 4/4 successful; backend 587 pass/25 skip/0 fail and migration step 8/8 | Independent GitHub Actions |
| E2 startup | 15 assertions printed `ok`, including health 200 and generated tone byte-range 206 | Operator-provided startup output, sanitized |
| Studio metadata / visibility | Owner edited title, reloaded, hid/restored and restored original title per operator report; final song 9300052 active, unrestricted, original title | Operator confirmation + final DB readback; no raw intermediate states |
| Admin restriction/restore (original fixture) | Manual sequence reported complete; final 9300001 unrestricted, original title, no moderation reason or deletion | Operator confirmation + final DB readback; no raw intermediate status |
| Follow / unfollow | Hoàng explicitly confirmed A unfollow/refollow and independent B state, as guided, expected outcomes | Operator confirmation; no independent raw follow SQL output |
| Lockout / unlock | Hoàng explicitly confirmed dedicated Lockout blocked on ban and fresh login after unlock, as guided | Operator confirmation; no independent raw session or SQL output |
| External Cloudinary capability | `configured=true, uploaded=true, unsignedDenied=true, signedRange=true, cleaned=true, unsignedStatus=401, signedStatus=206` after prior `PROVIDER_401` | Operator-provided JSON; root cause of first failure not established |
| Studio actual managed upload | Song 1, owned by artist 9100001, managed audio and linked upload operation all true | Operator-provided SQL row; this establishes persisted association and not just provider upload |
| Managed stream after restore | Operator confirmed expected result for the instructed playback checks: HEAD 200, first/last range 206 with exact 16-byte body and comparison to the generated original, no redirect, invalid range 416. The guided hidden control expects 410; no separate raw status supplied for it. | Operator confirmation, **not raw byte-range logs** |
| Admin restriction / restore on uploaded MP3 | Operator confirmed completion with expected 206 → 410 → 206 and final state active/unrestricted, reason null, deleted null; no raw final SQL/HTTP output supplied | Operator confirmation, **not captured terminal transcript** |

The E2 startup transcript reported: DB songs/playable = 62/56; application songs = 54; three managed/restricted controls = 503/410/503; valid Listener A, Listener B, Artist, Admin and Lockout roles; private playlist A/B isolation = true/false; Studio Artist/Listener A = 200/403; Admin statistics Admin/Listener A = 200/403; play totals 100/100 and zero remaining alias plays. This is baseline readiness with generated audio, not the externally uploaded file.

### Sanitized Supabase readbacks supplied verbatim as data values

After the initial Studio/Admin mutation-and-restore exercises:

```csv
song_id,title,artist_preference,admin_restricted,moderation_reason,deleted_at
9300001,Quiet Study Pulse 01,hidden,false,null,null
9300052,Rainy Window Low Overlap,active,false,null,null
```

After Studio uploaded an original synthetic 5-second MP3 to the test provider:

```csv
song_id,title,management_artist_id,artist_preference,admin_restricted,managed_audio,upload_committed,provider_linked
1,PA5-22 Cloudinary Smoke,9100001,hidden,false,true,true,true
```

9300001 is unmanaged in the PA5-11 fixture, so its stored hidden preference is expected and does not itself restrict playback. 9300052 is managed and its original active/unrestricted state was restored. Song 1 was created hidden by current migration 015, then restored for playback by the operator. Hidden-on-upload is an implementation observation, **not approval of publication-policy wording**.

Related PR conversation evidence: [MacBook regression and CI](https://github.com/lecongminhnhut/AuraTune_G10/pull/164#issuecomment-8297090734), [E2 startup](https://github.com/lecongminhnhut/AuraTune_G10/pull/164#issuecomment-8299627970), [initial DB readback](https://github.com/lecongminhnhut/AuraTune_G10/pull/164#issuecomment-8299868838), [provider probe](https://github.com/lecongminhnhut/AuraTune_G10/pull/164#issuecomment-8300248758), [managed upload readback](https://github.com/lecongminhnhut/AuraTune_G10/pull/164#issuecomment-8300330466).

## 3. Remaining review gates and scope decisions

Hoàng confirmed on 02 January that the team has **not** made additional decisions beyond PA5-08.

| Gate / decision | Status and next action |
| --- | --- |
| D08-01 / 110-004 | Open — role transitions, target Admin, artist linkage and session policy; no new role-write path assumed. |
| D08-02 / PA4-D06 | Existing reversible Admin restriction only. Physical/terminal Admin deletion not authorized; preserve independent artist preference/history/media references. |
| D08-03 / 110-006 | Open — authority, moderation scope and UI/parent/reply policy for comments; existing author deletion not full Admin moderation. |
| D08-04 / 110-007 | Open — Tracks definition and auxiliary KPI policy. Do not invent counts or treat unavailable as zero; statistics role readback is not independent KPI value verification. |
| D08-05 / 110-008 | Open — AI toggle and reset scope/allowlist/backup/recovery. No shared reset. |
| D08-06 / 090-005–008 | Local guarded upload and controlled range were operator-tested; production activation and initial hidden/public rule await reviewer/integrator assessment. Transfer-progress timing, separate foreign-owner write proof and Studio deletion case not evidenced by this operator ledger; fixture and CI coverage must not be relabelled E2 execution. |
| D08-07 / 091 and F07 / 092 | Featured/expanded list and independent count oracle need their approved scope; PA5-31 verifies case-specific assertions. |
| Shared DB | PA5-11 dated audit on 29 Dec found 7 missing migrations. The 41-migration E2 isolated stack succeeded; no new shared DB readback and no authority to run shared migrations. Đăng/Nhựt confirm rollout, rights and migration order. |
| External provider data | Direct probe cleaned its own unique object. Studio-uploaded synthetic song 1 was used for cross-feature checks; final provider object cleanup/soft-delete has **not** been evidenced. Preserve it temporarily if needed for review; only clean the exact test-owned object with approved test account, after capturing evidence. No generic bulk delete. |
| Incident reports | User originally reported additional real application problems but did not supply a separate screenshot/error trace identifying them. The three changes are reproduced fault-injection defects; do not claim other unspecified incidents resolved. |
| Review / CI | Owner confirms direct application testing, not self-review or editing of source/documents. Đăng independently reviews evidence and decisions; Nhựt coordinates approved integration into develop, Huy verifies public playback boundaries. Code-tested CI run 264 is green; recheck CI on latest docs-only head and on integrated candidate. Do not mark Jira Done or merge before acceptance. |

160-case execution stays separate in PA5-31. These targeted checks are not a pass count for all PA5-17 cases.

## 4. AI usage addendum (historical; official entries now appended)

| Field | Value |
| --- | --- |
| Date | 2027-01-02 |
| Assigned member | Thái Hoàng |
| AI tool / model | ChatGPT, GPT-6.2 |
| Original task prompt | See [initial entry](README.md#4-ai-usage-draft-entry-owner-review-pending) |
| Follow-up | Troubleshot checkout, Docker/Supabase E2, credential configuration without recording credentials, provider probe, Studio/DB/stream verification guidance; summarized operator evidence and independently checked GitHub CI. |
| Owner participation | Directly executed application checks on MacBook and supplied output/confirmations. Explicitly confirmed no direct source/document self-review yet. |
| Editing / review attribution | AI prepared bounded code/tests and documentation; no statement that Hoàng edited code/docs or Đăng approved them. |

- [x] Reproduced failure and targeted regression on verified source.
- [x] Confirmed installed-dependency CI on code head.
- [x] Operator provided E2 and provider readback, and confirmed manual integrated checks.
- [ ] Owner self-review of source/docs.
- [ ] Independent reviewer confirmation, outstanding scope decisions, full acceptance.

**Handoff:** review-ready evidence, not full acceptance. No secrets, login tokens, raw provider URLs or shared DB credentials included.


## 5. Review follow-up — 02 January 2027

Reviewed base: `7ccb693`. Nguyễn Khánh Đăng (`24120171`) reviewed at 10:14 UTC; Nhựt reviewed the HTTP defect earlier at 04:32 UTC. Both reviews are in [PR #164](https://github.com/lecongminhnhut/AuraTune_G10/pull/164). PR returned to Draft as requested. Keep SCRUM-235 In Progress, not Done.

| Review point | Disposition / evidence |
| --- | --- |
| Đăng (1): canonical song ID only checked in lookup | Shared `isCanonicalSongId` predicate for committed reserve, finalize and reconciliation lookup. Invalid reserve returns INTERNAL_ERROR before provider upload; invalid finalize enters existing reconciliation and succeeds only with a valid committed lookup, otherwise preserves error. No destructive cleanup/retry policy. Valid ID boundaries 1 and signed-bigint max preserve string precision. |
| Đăng (2): cancel rejected upstream body | Await cancellation for rejected status / Content-Range; handle cancellation rejection without exposing upstream details. Valid exact range, legacy path and cancellation behavior preserved. |
| Đăng (2) / Nhựt: late excess bytes after Content-Length already delivered | Managed exact-end path holds **one terminal byte** until correctly sized EOF; earlier bytes stream with existing backpressure. Delayed excess destroys the response before a client can receive full Content-Length. No change to legacy 200/206 behavior or client eligibility policy. Two real Express song-route tests gate upstream EOF/extra on client receipt: malformed late excess fails body consumption; exact completion yields full bytes. |
| Đăng (3): official AI log and D6 credit | Append official entries under [AI log 4](../../../../ai-log/AI_log_4.md#pa5-22-ai-initial), [E2](../../../../ai-log/AI_log_4.md#pa5-22-ai-e2), [review](../../../../ai-log/AI_log_4.md#pa5-22-ai-review); add attribution in both evidence docs. Hoàng has reported hands-on E2 execution but has not confirmed direct code/document editing or updated self-review; leave Edited by empty and final review pending. |
| Raw follow/lockout HTTP+SQL, managed range and moderation on song 1 | Still OPEN for raw operator evidence on updated checkout. Existing operator confirmations/SQL above are preserved, not promoted to raw trace. [Runbook and safe collector](review-e2-runbook.md) prepare capture on existing disposable MacBook stack. |
| Foreign owner write, Studio delete, transfer progress, test song 1 cleanup | OPEN, not yet evidenced through E2. Code/fixture coverage is not E2 execution. Runbook covers negative write/readback, UI upload progress, cancel/confirm deletion, precise test-object cleanup. Collector is syntax-checked only and not executed against actual E2. |
| Incident-specific trace | Owner confirmed on 02 Jan after review: no trace yet; leave OPEN. |
| 7 shared migrations and D08-01, D08-03–07, initial hidden rule | Owner confirmed no decisions/recheck yet; OPEN pending Đăng/Nhựt. See exact 7 migration markers in [runbook](review-e2-runbook.md#d-shared-db-migration-confirmation-đăngnhựt-authorization-required). Local stack is not shared DB evidence; no production/shared mutations. |

### Review regression verification

- Baseline `7ccb693` source + new targeted tests: **15 pass / 4 fail** (19 total), using isolated Node 24.24.0 and fail-on-use import placeholders. Final implementation: **19/19 targeted regression + 7/7 existing metadata = 26/26 PASS**, no skips. [Sanitized local summary](review-regression-summary.log).
- Installed-dependency [CI run 269](https://github.com/lecongminhnhut/AuraTune_G10/actions/runs/53290038223) on code commit `c6da506945bdf123c2c158fa755aebb4337102b8`: 4/4 jobs successful, Backend **620 tests / 595 pass / 0 fail / 25 skipped**, artist visibility migration 8/8. Both HTTP route tests and six added targeted tests appear as passing in the Backend job log. This is fixture/CI, not new raw E2 real-provider evidence. Recheck CI for latest head (strict regexp/end-of-string tests and documentation follow-up).
- No new test-provider access, deletion, shared DB mutations or individual scope approval was performed by AI. Hoàng must personally review the new code/docs and execute the raw evidence runbook before final sign-off.
