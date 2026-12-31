# PA5-17 — Functional test cases: Groups 090 and 110

_Performed by: Thái Hoàng, Reviewed by: Nguyễn Khánh Đăng, Edited by: []_

- **Task owner:** Thái Hoàng (AI-assisted test-case design for owner verification)
- **Assigned reviewer:** Nguyễn Khánh Đăng — initial review and re-review received; final per-UC approval pending
- **Date:** 30 Dec 2026 (ICT)
- **Status:** Revised following second peer review; owner self-review of preceding revision reported 30 Dec 2026; no direct human edits reported; verify the new changes before final per-UC approval. Design only, not execution.
- **Owner self-review:** Hoàng confirmed on 30 Dec 2026 that he had personally read and reviewed the preceding revision, but had not directly edited the file. Edited by therefore remains blank; this is owner-reported, not independent verification of human editing or final approval.
- **Repository path:** `docs/test/pa5/cases/hoang.md` (review branch; approval pending)
- **Task:** [PA5-17 / SCRUM-230](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-230) · due 31 Dec 2026, 18:00 ICT
- **Source baseline:** [AuraTune_G10 main @ 6dd50cf69abe](https://github.com/lecongminhnhut/AuraTune_G10/tree/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9)

## 1. Scope and traceability

Exactly 16 UC × 10 uniquely indexed cases = **160 planned cases**. The original ID, feature ID, wave, owner, reviewer and planned mode remain unchanged from the official index and the Hoang local PA5 plan. Mapped to all 88 distinct V-scenario groups in six pinned quickstarts (mapping is not execution nor a guarantee every subvariant is currently runnable). Each numbered case has its own preconditions/data, traceable quickstart/UC reference, refinement and three paired steps/expected results. Subvariants remain within the original ID; record each observation separately. No test was executed to create this document.

### Source register

- [PA5 test plan](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/test-plan.md) — review/approval gate; dates are planned, not execution records.
- [Official case index](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/case-index.csv) — authoritative identifiers, waves, responsibility and UC paths.
- [Test-case template](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/management/templates/pa5/test-case.md) — required fields and distinction between planned and actual mode.
- [PA5-08 Hoang audit, including PA4-D06 and D08-01–07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/evidence/pa5-08/PA5-08-Hoang-Audit.md) — approved expected-result boundary and open decisions; CI evidence is historical, not a case result.
- [PA5-11 Migration and catalog](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/database/pa5-11-migration-and-catalog.md) — source readiness and seed identities.
- [PA5-12 Accounts and roles](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/test/pa5/audit/pa5-12-khoa-demo-accounts-and-roles.md) — test role aliases and unverified access.
- Supplied `pa5.zip → pa5/ke-hoach/hoang.md` (local planning document) — planned scenario, mode and timing; no repository link assumed.
- [Changes](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/Changes.md) — cross-check prior source decisions; source-alignment conflicts must be resolved before execution.

| Group | Wave 1 | Wave 2 | Total |
| --- | ---: | ---: | ---: |
| 090 — Artist Profile / Studio | 40 | 40 | 80 |
| 110 — Admin Functions | 40 | 40 | 80 |
| **Total** | **80** | **80** | **160** |

| Planned mode | Count |
| --- | ---: |
| Real test service | 76 |
| Real external test service | 1 |
| Fixture | 41 |
| Fallback / controlled failure | 11 |
| Awaiting approval / implementation | 31 |
| **Total** | **160** |

Wave 1: 30 Dec 2026–02 Jan 2027; execute only after appropriate approval and data readiness. Wave 2: after 03 Jan 2027 smoke gate through 05 Jan 2027, per pinned draft plan. The 31 explicitly pending cases are the original plan category, not a certified count of all environment-blocked cases. Some other cases/subvariants have additional conditions. PA5-31 is actual execution: record results separately, not here.

## 2. Execution gates and unresolved decisions

| Decision | Affected cases | Before execution / expected-result boundary |
| --- | --- | --- |
| PA5-13 plan and PA5-17 review | All 160 | Nhựt plan approval pending; [Đăng’s initial review, 30 Dec 2026](https://github.com/lecongminhnhut/AuraTune_G10/pull/146#pullrequestreview-6556830727) recorded three requested fixes. [Đăng’s re-review, 30 Dec 2026](https://github.com/lecongminhnhut/AuraTune_G10/pull/146#pullrequestreview-6557152786) requested follow-up. The owner reported self-review of the preceding draft, not direct editing. Final per-UC approval and PA5-13 approval remain pending. Do not treat a review comment or the credit line as acceptance. |
| PA5-11 / PA5-12 shared environment | Real-service and integration cases | Validate schema, migrations, approved seed and test accounts. Audit reports not equivalent to credentials/runtime. Confirm migration dependencies (012 playlist, 013 Studio/lifecycle and catalog workflow, 015 upload, 017 Admin management, 018 moderation, 019 stats; consult PA5-11 exact file list). Never apply migrations to shared DB without authorization. |
| D08-01 role management | 110-004 (all 10); 110-003-08 exception | Approve transitions, target Admin/banned restrictions, artist association, sessions and atomicity; role-write capability required. Self-role change denied per FR-022. Admin-target unban exception separately gated. |
| D08-02 / PA4-D06 | 090-007/008, 110-005 | Admin removal = reversible independent `admin_restricted`; no terminal Admin DELETE; reason default `Vi phạm bản quyền`; duplicate retains first reason; restore clears active restriction/reason only. Artist preference, deleted state, history and media references preserved. New starts/replay forbidden when ineligible; do not invent global stop/physical purge. |
| D08-03 comment moderation | 110-006 (all 10) | Approved current Admin authority, entry point, author vs moderator actions, parent/reply policy; existing UC-040-010 deletion does not prove whole Admin capability. No global moderation list or hide/restore unless approved. |
| D08-04 statistics | 110-007-05; auxiliary hints | Four cards: Users, Artists, Plays source definitions accepted; Tracks inventory/union and auxiliary hints unresolved. Failed/truncated/conflicting sources unavailable, never inferred zero. |
| D08-05 System / reset | 110-008 (all 10) | Approved AI toggle/fallback, role and reset scope/allowlist/seed/preserve/backup/recovery; isolated disposable environment only. No shared reset or production provider mutation. |
| D08-06 Studio | 090-004–008 | Confirm non-production activation guard, storage auth, lifecycle flags, approved schema and real controlled playback. No generic upload substitution, no guard bypass. Metadata/status counters and #118 time-window definitions require independent approved oracle. |
| D08-07 091 expanded list | 090-001-03 and cross-feature cases | Verify approved featured top five distinctly; expanded all-song UI separate pending agreement, not substituted as approved selection. |
| F07 092 count | 090-002-04 and relevant follow cases | Only assert follower total changes for approved predicate; if not decided, note pending separate count assertion. |

Never use shared or personal accounts for destructive test setup. All mutation cases require a test snapshot, explicit permitted actor/target, read-back ability and authorized cleanup; if not ready, record BLOCKED with missing condition. Controlled failures and synthetic/stub assertions do not prove a real-service pass.

## 3. Test fixture dictionary (proposed unless expressly mapped to PA5-11/12)

Use separate clean browser profiles and secure test credentials supplied by the team, never put passwords/tokens in Markdown. Restore independent seed snapshots before each case; if a case uses different starting flags, its stated condition takes precedence. All symbolic IDs must be explicitly mapped to real test IDs before using a service. Do not write literal symbolic names as production IDs. A new seed or changed role/visibility is proposed **only in a disposable clone**, not an assertion that shared seed contains these records.

| Alias | Meaning |
| --- | --- |
| G | Guest, clean browser with no auth storage. |
| A / L1; B / L2 | Listener A/B: PA5-12 `pa5-listener-a`, `pa5-listener-b`; independent sessions. In designated clone assign synthetic search fields. |
| ArA, P | `pa5-artist-public`, linked public artist 9100001. |
| ArB, ArEmpty | Second linked Artist and linked Artist with empty Studio; proposed disposable aliases requiring provisioning. |
| Ad / M; Ad2 | `pa5-admin-demo` and independent disposable second Admin; M in actor context only. |
| Ban / X (actor); Lck | `pa5-banned-demo`, `pa5-lockout-demo`; X as target ID otherwise means absent sentinel, not real user. |
| H-P | Hidden artist 9100002; PA5-11 9100003 NULL visibility, 9100004 hidden/banned. Q/R = additional public artists (Q ID < R ID), must provision in clone. |
| t1<t2<t3 | Fixed server UTC instants 2026-12-27T01:00:00Z, 2026-12-28T01:00:00Z, 2026-12-29T01:00:00Z. Same-timestamp variant uses t3 for both Q and R. |
| M1/M2/M3/M4, B1 | Separate managed-track IDs: owned ArA active/Artist-hidden/Admin-restricted/soft-deleted; B1 foreign ArB. Variants explicitly change initial flags. Use two retained plays each for M1 and M3, one M2, one M4, one B1 in lifecycle/history variant; compare independently according to metric-specific approved source. Studio manageable total = 3 and effective active = 1 for this exact fixture; lifetime/period counts only against approved source, not assumed equal to global Plays. |
| AB1 | Foreign album ID owned by ArB, distinct from the B1 foreign track ID. Provision/map in an approved disposable real-service test environment; do not substitute mock/fixture responses for a real-service case. |
| C1/C2/C3 | PA5-11 candidate parent 9600001 and reply 9600002; C3 unrelated thread, disposable extension. Do not assume comment action approved. |
| Seed assets | PA5-11 albums 9200001 (51 tracks), 9200002 (mixed); official playlist 9400001; verify actual eligibility before using. |
| G2, rights, MP3 | Approved canonical genre; fixture-specific legitimate self-owned/licensed declarations; synthesized silent/tone-only test MP3 created by team. Exact 50MiB valid decoded fixture must be prepared, checked for byte length and decode before running size boundary. |

### 3.1 Deterministic 091 candidates (isolated fixture)

All F tracks public and playable, credited to P with exact IDs in increasing order F1 < F2 < F3 < F4 < F5 < F6 < F7; H hidden and has highest raw play count. Dates are release instants, not upload time.

| Track | Play count | Release date |
| --- | ---: | --- |
| F1 | 100 | 01 Dec 2026 |
| F2 | 100 | 10 Dec 2026 |
| F3 | 80 | 05 Dec 2026 |
| F4 | 80 | 05 Dec 2026 |
| F5 | 0 | 09 Dec 2026 |
| F6 | 0 | 08 Dec 2026 |
| F7 | 0 | 07 Dec 2026 |
| H (ineligible) | 999 | 20 Dec 2026 |

Expected featured sequence **F2, F1, F3, F4, F5**. Owned public album A1 title Alpha, A2 title Beta, both 10 Dec; A3 title Alpha, 01 Dec (empty public album allowed); same-date/title tie subvariant adds public A4 with ID > A1 and same date/title. Expected A1,A2,A3; with tie A1,A4,A2,A3. Include > page cap via additional sorted public albums and a hidden control. Public official PL1–PL8 contain qualifying P tracks (PL2 includes only qualifying nonfeatured F6); all distinct; set PL1/PL2 updated 10 Dec with PL1 ID < PL2, PL3–PL8 09/08/07/06/05/04 Dec respectively. Expected PL1–PL6. Private PL-private, public nonofficial PL-other and official PL-hidden containing only H are excluded. Remove eligible membership from PL2: next result PL1,PL3,PL4,PL5,PL6,PL7. Use distinct IDs rather than title uniqueness.

### 3.2 Independent Admin metric oracle (separate fixture)

- Users: count distinct extant canonical `user_id` across all roles, including banned and locked; no sessions, provider duplicates or role filter. Use exactly seven accounts for the dedicated Users case; other cases have separate snapshots.
- Artists: distinct IDs from the approved public Artist view. P/Q visible; hidden H, NULL N, banned/hidden B excluded as the view defines. Do not infer count from Artist-role accounts.
- Plays: complete retained qualifying `listening_history.history_id` with required user/song/time fields. Different IDs for repeat plays count separately; same source ID counted once. No join to current eligible tracks/accounts, no use of song play counters. Missing required IDs/source conflict/truncation makes that metric unavailable, not a reduced subtotal. Purges reduce retained count only when actually performed in authorized fixture.
- Tracks and additional hints: definition pending; no number invented. Separate metric timestamps from successful calculation in DB, display UTC+7; no auto polling or mixed generations.

## 4. Evidence and execution conventions

- Preconditions include the common gates in §2 and each case's specific data. Run real-service cases on approved test service, not merely mocks; record actual mode, exact commit, schema/seed version and environment label, UTC/ICT timestamp, browser build/viewport, actor alias and redacted request/response.
- Capture before/after independently (DB/provider/approved API) for writes; capture authoritative IDs/order and safe payloads for reads; take screenshots and attach redacted logs. Record every subvariant separately and retain all failed and blocked observations. Never change fixture to force an expected result. Pass requires every included required subvariant to meet its oracle; partial or pending prerequisite is not Pass.
- For raw media use approved app endpoint; compare length, Content-Range and actual bytes for `Range: bytes=0-15`, suffix `bytes=-16` (206), unsatisfiable range (416). No raw provider credentials/URLs. New starts after hide/restrict/delete are denied; do not assume a universal termination of already-started stream.
- **093 SC-002 — accepted timing oracle:** [093 spec SC-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/spec.md#L127) and [accepted design, 13 Nov 2026](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/preparation/accepted-design.md#L13) explicitly supersede the older combined upload/edit ceiling in [093 quickstart SC-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L95). For metadata edits, measure from user submission until both the committed backend store and the Studio catalog reflect the change (later confirmed instant): **≤ 500 ms**. For binary upload, observe transfer progress and measure the full duration from user submission through confirmed persistence (including transfer, validation, media/catalog commit and UI confirmation); **no 500 ms binary-transfer completion promise**. Record payload size/network, cold/warm, submission, progress, validation/transfer, commit and UI timestamps; never move the start after transfer, omit slow samples, or count optimistic UI as committed success. Record unmet metadata targets or missing upload progress/persistence as defects; retain binary duration as measured evidence without inventing a time threshold. The older quickstart discrepancy is preserved by the pinned baseline link above. This review revision synchronizes the [working-copy 093 quickstart](../../../../specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#success-criteria-evidence) with the already accepted timing oracle (no new requirement). Confirm the merged baseline before PA5-31; no timing execution is claimed.
- Use latest two major approved browsers and agreed viewports (at least 360 and 1280 px; team plan widths as applicable), keyboard/focus and responsive checks. Test approved route/API only; if not implemented or approved, BLOCKED. Do not invent endpoint, error code or action for unresolved scope.
- No formal actual result is recorded in this design. Record actual result, evidence, defect/retest ID and runner in PA5-31 execution artifacts; preserve case IDs. AI-related cases below specify proposed synthetic inputs and requirement-based output oracles; no external AI provider execution or performance claim.

## UC-090-001 — View public artist profile

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) · Group `090` · Feature `091` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-001-01"></a>

### PA5-TC-090-001-01 — Guest opens public artist profile

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-01` |
| Group / feature | `090` / `091` |
| Title | Guest opens public artist profile |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Guest G; public P=9100001; snapshot public name, avatar, bio and eligible section IDs. |
| Original Spec Kit / source | [091 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L54); [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62); [091 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L63) |
| Refinement / addition | Refined: compare the anonymous projection with seed identity, not just visible text. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open the public artist route from a clean browser | Profile loads without login; displayed name/image or approved fallback and bio match P. |
| 2. Inspect Featured Songs, Albums and Related Playlists and their responses | Only eligible public items appear; no account, email, moderation or private follow fields. |
| 3. Reload without cookies | Same public content, no mutation of follows, history or play counters. |

<a id="pa5-tc-090-001-02"></a>

### PA5-TC-090-001-02 — Authenticated Listener sees public profile and personal state

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-02` |
| Group / feature | `090` / `091` |
| Title | Authenticated Listener sees public profile and personal state |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Listener A follows P; Listener B does not; G baseline. |
| Original Spec Kit / source | [091 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L54); [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62); [091 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L63); [092 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L68) |
| Refinement / addition | Refined: separate 091 public projection from 092 owner state. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open P as A | Public identity and section IDs match guest; personal Following state appears only from own authenticated 092 load. |
| 2. Open same route as B | Same public content; confirmed Not following for B; no A relationship details. |
| 3. Return to A after reload | A remains Following; public response contains no injected personal state. |

<a id="pa5-tc-090-001-03"></a>

### PA5-TC-090-001-03 — Deterministic featured and album order

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-03` |
| Group / feature | `090` / `091` |
| Title | Deterministic featured and album order |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | P; managed fixtures F1–F7 and H; album/playlist data defined in §3, including equal dates and > provider page cap subvariant. |
| Original Spec Kit / source | [091 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L56); [091 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L57); [091 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L58) |
| Refinement / addition | Refined: exact oracle including tie, limit, filtering before rank and completeness. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Independently derive eligible song IDs and sort by plays DESC, release DESC, ID ASC; inject shuffled input | Expected featured [F2,F1,F3,F4,F5] (fixture definitions); H excluded despite highest count. |
| 2. Open profile and compare exact distinct featured IDs/order | At most five, zero plays eligible, F6/F7 not substituted before higher eligible entries; expanded all-song section separately recorded per D08-07. |
| 3. Compare all public album IDs sorted date DESC/title ASC/ID ASC, including empty public album and beyond page cap | Every eligible album once in correct order; mid-traversal error not falsely labeled complete. |

<a id="pa5-tc-090-001-04"></a>

### PA5-TC-090-001-04 — Start a selected eligible featured song

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-04` |
| Group / feature | `090` / `091` |
| Title | Start a selected eligible featured song |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | G or A; P with F1 playable test tone; H hidden; independent playback readback. |
| Original Spec Kit / source | [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62); [091 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L61); [093 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L69) |
| Refinement / addition | Refined: assert actual player song ID and new-start eligibility; no profile-owned player. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select F1 in featured section | Existing player handoff corresponds to F1 (not first arbitrary track). |
| 2. Start playback and observe media/player progress | Controlled stream yields authorized audio for F1, player ID matches, no raw provider credential. |
| 3. Make F1 unavailable in disposable fixture before a fresh selection | Destination rejects unavailable new start without private reason; no forced global-stop assertion for already-open audio. |

<a id="pa5-tc-090-001-05"></a>

### PA5-TC-090-001-05 — Navigate related album and official playlist

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-05` |
| Group / feature | `090` / `091` |
| Title | Navigate related album and official playlist |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | P; A1,A2,A3 and PL1–PL8, PL-private, PL-other, PL-hidden as §3. |
| Original Spec Kit / source | [091 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L57); [091 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L58); [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62) |
| Refinement / addition | Refined: verify independent playlist predicate/order including qualifying nonfeatured song. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Compare related playlists to independent official/public/qualifying membership oracle | Only distinct eligible PL IDs, at most six sorted update DESC/ID ASC; PL-private/nonofficial/hidden-only excluded; a qualifying nonfeatured track counts. |
| 2. Select A2 then back and select PL2 | Existing album and playlist routes open respective exact IDs. |
| 3. Remove last eligible track from PL2 using isolated seed, reload profile | PL2 no longer qualifies; no hidden count or placeholder. |

<a id="pa5-tc-090-001-06"></a>

### PA5-TC-090-001-06 — Optional-field and empty-section variants

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-06` |
| Group / feature | `090` / `091` |
| Title | Optional-field and empty-section variants |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Public P fixture with absent/broken avatar, whitespace bio, and all eight (songs,albums,playlists) empty/nonempty combinations. |
| Original Spec Kit / source | [091 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L54); [091 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L59) |
| Refinement / addition | Refined: exercise all eight section combinations; empty distinct from failure. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load each combination with successful identity and responses | Missing image neutral fallback; bio safely absent/explicit; header remains usable. |
| 2. Compare each section's visible IDs and status | Successful empty section shows own normal empty state, other sections remain usable; no invented substitute. |
| 3. Compare truly empty to all-ineligible source rows | Same visible empty output, no hidden count or reason; test untrusted text rendered safely. |

<a id="pa5-tc-090-001-07"></a>

### PA5-TC-090-001-07 — Hidden, deleted, disabled and unknown profiles

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-07` |
| Group / feature | `090` / `091` |
| Title | Hidden, deleted, disabled and unknown profiles |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | P-hidden=9100002, unreviewed=9100003, banned/hidden=9100004, nonexistent sentinel; deleted/disabled variant; G/A/Admin. |
| Original Spec Kit / source | [091 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L55); [091 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L63) |
| Refinement / addition | Refined: direct child reads plus raw-response equivalence, not only hidden UI. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Request profile and all four 091 GET capabilities for each nonpublic/unknown target using each role | Identical required 404 not-found code/message/data/details for unknown and nonpublic; no role bypass. |
| 2. Inspect JSON, DOM, accessible labels/logs and content counts | No identity, image, bio, reason, hidden item count or provider trace. |
| 3. Send malformed ID via approved read API | Safe validation/no private data; no write and public P still accessible. |

<a id="pa5-tc-090-001-08"></a>

### PA5-TC-090-001-08 — Responsive profile controls

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-08` |
| Group / feature | `090` / `091` |
| Title | Responsive profile controls |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | G and A; P with long safe name/bio; viewport 360×800 and 1280×800; latest approved browser. |
| Original Spec Kit / source | [091 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L54); [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62); [091 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L63) |
| Refinement / addition | New: viewport and accessibility journey derived from 091 usability/Vision, not standalone V timing. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open on 360px viewport and navigate header/sections by touch and keyboard | Text/controls usable without horizontal overflow or clipped required information; focus and labels identify control. |
| 2. Open album or song and return | Correct item route and usable profile; public identity intact. |
| 3. Repeat desktop and with malicious fixture text | Text rendered as text; no executable markup or private data. |

<a id="pa5-tc-090-001-09"></a>

### PA5-TC-090-001-09 — Share public link in separate browser

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-09` |
| Group / feature | `090` / `091` |
| Title | Share public link in separate browser |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Public P; clipboard permitted then denied; independent guest context. |
| Original Spec Kit / source | [091 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L54); [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62); [UC alternative/exception flows](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Refinement / addition | New: source-aligned public-link sharing beyond quickstart navigation. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Use supplied share/copy action | Copied reference resolves to P public route and does not include session/secret. |
| 2. Paste into fresh guest window | Same public identity and content; no login required. |
| 3. Deny clipboard permission and repeat | Explicit safe failure or approved copy alternative per UC; no false copied confirmation. |

<a id="pa5-tc-090-001-10"></a>

### PA5-TC-090-001-10 — Section failure and stale-navigation recovery

| Field | Detail |
| --- | --- |
| UC | [UC-090-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) |
| Case ID | `PA5-TC-090-001-10` |
| Group / feature | `090` / `091` |
| Title | Section failure and stale-navigation recovery |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | P,Q public; controllable responses per section, delayed P response and hidden-P fixture. |
| Original Spec Kit / source | [091 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L60); [091 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L61) |
| Refinement / addition | Refined: all seven content-failure combinations and full identity failure; no stale retakes. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject each nonempty combination of failed content sections | Successful identity/peers persist; failed sections distinct from empty; retry only failed parts and recover on same route. |
| 2. Fail identity then retry | Full temporary error distinct from 404; successful retry loads all sections. |
| 3. Navigate P→Q before P resolves; retry P child after parent hidden | Q never gains stale P result; hidden parent clears full P profile, delayed successful child cannot restore it. |

## UC-090-002 — Follow / unfollow artist

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) · Group `090` · Feature `092` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-002-01"></a>

### PA5-TC-090-002-01 — Follow public artist from personal account

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-01` |
| Group / feature | `090` / `092` |
| Title | Follow public artist from personal account |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A with no A→P relation (reset clone); P public; B unrelated. |
| Original Spec Kit / source | [092 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L57); [092 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L59); [092 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L68) |
| Refinement / addition | Refined: verify persisted pair and second authenticated session. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Sign in A, open P and wait for authoritative Not following | Personal state confirmed; public content unaffected. |
| 2. Select Follow and wait for confirmed response | Exactly one A→P persisted relation with original timestamp; Following displayed; B unchanged. |
| 3. Reload/relogin and open followed list | Following and P remain; no success before persistence. |

<a id="pa5-tc-090-002-02"></a>

### PA5-TC-090-002-02 — Unfollow public artist

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-02` |
| Group / feature | `090` / `092` |
| Title | Unfollow public artist |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A follows P and Q; B follows P; all public. |
| Original Spec Kit / source | [092 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L58); [092 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L59) |
| Refinement / addition | Refined: read back pair and keep unrelated follow unchanged. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open P as A and select Unfollow | Confirmed Not following; only A→P removed. |
| 2. Reload personal list | P absent, Q remains, B→P unchanged. |
| 3. Repeat absent unfollow through supported desired-state capability | Still zero A→P; truthful no-op, no negative counts. |

<a id="pa5-tc-090-002-03"></a>

### PA5-TC-090-002-03 — Refollow after unsubscription

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-03` |
| Group / feature | `090` / `092` |
| Title | Refollow after unsubscription |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A→P at t1, A→Q at t2; P/Q public; controlled t3>t2>t1. |
| Original Spec Kit / source | [092 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L58); [092 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L60) |
| Refinement / addition | Refined: new original follow time affects deterministic order. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Unfollow P and independently read pair | No A→P remaining. |
| 2. At t3 follow P again | One A→P relation with new t3, not original t1. |
| 3. Reload A list | P ordered before Q; no duplicate relation; B unaffected. |

<a id="pa5-tc-090-002-04"></a>

### PA5-TC-090-002-04 — Repeated follow requests

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-04` |
| Group / feature | `090` / `092` |
| Title | Repeated follow requests |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A→P already exists at t1; two same-account windows; B distinct. |
| Original Spec Kit / source | [092 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L57); [092 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L66); [092 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L69) |
| Refinement / addition | Refined: assert no duplicate or timestamp rewrite; count gate conditional. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Send two Follow desired-state requests in separate windows | One relation only; original t1 unchanged, truthful confirmed Following. |
| 2. Reload from both windows and read fixture | Consistent membership; no additional relation or event. |
| 3. If F07 count predicate has signed disposition compare delta | Compare actual first creation/removal delta +1/-1 and duplicate/no-op/rejection/rollback delta 0 only with approved predicate; otherwise record count scope unresolved, never claim count validated. |

<a id="pa5-tc-090-002-05"></a>

### PA5-TC-090-002-05 — Follow hidden or nonexistent artist

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-05` |
| Group / feature | `090` / `092` |
| Title | Follow hidden or nonexistent artist |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | A without hidden pair; hidden H-P; nonexistent X; variant A already follows hidden H-P; B control. |
| Original Spec Kit / source | [092 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L61); [092 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L63); [092 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L70); [091 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L55) |
| Refinement / addition | Refined: raw-response equivalence and existing hidden relation retention. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit Follow for H-P and X using authorized A fixture | Same safe not-found contract; no new pair or private identity/hidden reason. |
| 2. Repeat when A retained H-P pair | Rejected Follow does not delete or change original time. |
| 3. Check P public browsing and B relations | Unrelated data unchanged; hidden content remains inaccessible. |

<a id="pa5-tc-090-002-06"></a>

### PA5-TC-090-002-06 — Owner removes retained hidden follow

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-06` |
| Group / feature | `090` / `092` |
| Title | Owner removes retained hidden follow |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | A→H-P retained at t1; B→H-P; existing hidden target; restore fixture afterwards. |
| Original Spec Kit / source | [092 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L62); [092 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L63) |
| Refinement / addition | Refined: an owner DELETE capability, no invented hidden UI. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Use approved owner-scoped unfollow capability by retained target ID as A | A→H-P absent; no hidden name/image; B unchanged. |
| 2. Check unknown/deleted target and hidden target with no own pair | Safe accepted not-found/no-own-relation policy; no another owner's row exposed or removed. |
| 3. Restore H-P public and reload A/B | Only B retains original relation/time; A does not regain follow. |

<a id="pa5-tc-090-002-07"></a>

### PA5-TC-090-002-07 — Cross-account and permitted role isolation

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-07` |
| Group / feature | `090` / `092` |
| Title | Cross-account and permitted role isolation |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A/B separate sessions, linked Artist ArA, Admin M, banned X; P public. |
| Original Spec Kit / source | [092 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L59); [092 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L70) |
| Refinement / addition | Refined: guest/banned and owner-selector tampering, plus Artist/Admin own follow. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. As A follow P; as B load P/list | A Following; B independent confirmed state, no cross-owner row. |
| 2. Attempt B selector with A token or unauthenticated/banned session | Denied or safely owner-scoped per contract; B state unchanged, no private result. |
| 3. As allowed Artist and Admin, follow for own accounts only | Own relation possible with same visibility rules; no Admin bypass for hidden artist. |

<a id="pa5-tc-090-002-08"></a>

### PA5-TC-090-002-08 — Account switch during delayed follow

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-08` |
| Group / feature | `090` / `092` |
| Title | Account switch during delayed follow |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | A and B distinct; delay A load/mutation response, logout and sign in B. |
| Original Spec Kit / source | [092 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L67); [092 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L68) |
| Refinement / addition | Refined: verify persisted actor and UI/session race, not only rendering. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Start A state load/request and switch to B before response | Old personal UI cleared; pending A request never replayed with B credentials. |
| 2. Release A response and B current state response | No A toast/state/list shown as B; B only shows B confirmed result. |
| 3. Inspect sanitized request attribution and DB pair rows | If original A request committed it remains A's; no unintended B relation; repeat same-account session replacement. |

<a id="pa5-tc-090-002-09"></a>

### PA5-TC-090-002-09 — Concurrent opposing follow writes

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-09` |
| Group / feature | `090` / `092` |
| Title | Concurrent opposing follow writes |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | A two sessions; P public; independent reference pair; controlled commit barriers. |
| Original Spec Kit / source | [092 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L66); [092 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L65) |
| Refinement / addition | Refined: system processing order with barriers, not button-click order. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Force follow→unfollow processing while releasing HTTP replies reversed | Next authoritative state absent; no duplicate relation. |
| 2. Restore baseline and force unfollow→follow processing | Next authoritative state present once with successful follow time. |
| 3. Inject one denied/failed action and reload both | Last successful applicable operation wins, failed action does not alter time/state; no state from stale response. |

<a id="pa5-tc-090-002-10"></a>

### PA5-TC-090-002-10 — Follow write failure or lost response

| Field | Detail |
| --- | --- |
| UC | [UC-090-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) |
| Case ID | `PA5-TC-090-002-10` |
| Group / feature | `090` / `092` |
| Title | Follow write failure or lost response |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | A, P; pre-commit reject then lost post-commit response subvariants. |
| Original Spec Kit / source | [092 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L65); [092 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L64) |
| Refinement / addition | Refined: distinguish definite failure and committed-but-unknown result. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject pre-commit error during Follow | Explicit error, no pair/time mutation; no fake confirmed Following. |
| 2. Inject lost response after independently confirmed commit | UI treats result uncertain until authoritative read succeeds; no automatic inverse or blind replay. |
| 3. Retry state read (fail once, then recover) | While failed remains unresolved; after recovery exactly actual membership displayed, retry only if needed. |

## UC-090-003 — View followed artists

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) · Group `090` · Feature `092` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-003-01"></a>

### PA5-TC-090-003-01 — Own followed list in exact persisted order

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-01` |
| Group / feature | `090` / `092` |
| Title | Own followed list in exact persisted order |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A follows P,Q,R at t1,t3,t3; Q ID<R ID; B has distinct pair; add > provider page cap variant. |
| Original Spec Kit / source | [092 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L60); [092 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L70) |
| Refinement / addition | Refined: sort ties, completeness and read-only behavior. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Independently query A's distinct eligible relations | Oracle [Q,R,P]; hidden/deleted omitted; stable tie IDs. |
| 2. Open personal followed list as A | Exact order, correct names and links, safe image fallback; no B row/secret or duplicate. |
| 3. Reload including beyond page cap | Same complete order; no hidden totals or false completion; relationship times unchanged. |

<a id="pa5-tc-090-003-02"></a>

### PA5-TC-090-003-02 — Genuinely empty and hidden-only follows

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-02` |
| Group / feature | `090` / `092` |
| Title | Genuinely empty and hidden-only follows |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A no follows; separate clone A follows hidden H-P only. |
| Original Spec Kit / source | [092 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L64); [092 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L61) |
| Refinement / addition | Refined: distinguish normal empty from inaccessible hidden metadata. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open A list after successful empty response | Normal empty presentation; no fake errors. |
| 2. Load hidden-only variant | Same normal empty result, no hidden count/card/reason. |
| 3. Induce denied or failed retrieval as control | Different from empty; no confirmed empty on failure. |

<a id="pa5-tc-090-003-03"></a>

### PA5-TC-090-003-03 — Select a followed public artist

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-03` |
| Group / feature | `090` / `092` |
| Title | Select a followed public artist |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A follows P and Q; P public; one broken image. |
| Original Spec Kit / source | [092 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L60); [092 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L68); [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62) |
| Refinement / addition | Refined: navigation and fresh eligibility, no implicit follow changes. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open list then choose P card | Existing P public route loads correct identity; fallback if image broken. |
| 2. Return to list | Both relations and original times intact; no play or follow mutation. |
| 3. Hide P after stale list rendered and choose stale P | Current profile returns safe not-found; next successful list omits P. |

<a id="pa5-tc-090-003-04"></a>

### PA5-TC-090-003-04 — Hidden/deleted artist excluded from own list

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-04` |
| Group / feature | `090` / `092` |
| Title | Hidden/deleted artist excluded from own list |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A follows P and Q; approved isolated fixture changes Q public→hidden; deleted variant separate. |
| Original Spec Kit / source | [092 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L61); [092 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L63) |
| Refinement / addition | Refined: hidden retained time vs permanently deleted source; no inferred cleanup. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load pre-change list | P and Q visible in oracle order. |
| 2. Apply hidden fixture transition then reload | P present; Q absent, no hidden labels/count; A→Q retained with original time. |
| 3. For permanently deleted target variant reload | No deleted entry; no assumption about cascade or storage cleanup. |

<a id="pa5-tc-090-003-05"></a>

### PA5-TC-090-003-05 — Restore public visibility with retained follow

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-05` |
| Group / feature | `090` / `092` |
| Title | Restore public visibility with retained follow |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A→Q at t1, Q hidden; A also follows P at t2; B removed Q before restoration. |
| Original Spec Kit / source | [092 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L61); [092 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L62) |
| Refinement / addition | Refined: verify retained original time and non-restoration of removed relation. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Read A and B lists when Q hidden | Q absent publicly for both; A relation exists only in fixture readback. |
| 2. Restore Q public using approved fixture operation | Fresh A list contains Q with t1, sorted behind P. |
| 3. Reload B | Q absent unless B explicitly refollowed; no auto recreation. |

<a id="pa5-tc-090-003-06"></a>

### PA5-TC-090-003-06 — Another account's personal list

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-06` |
| Group / feature | `090` / `092` |
| Title | Another account's personal list |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A follows P; B follows Q only; both valid. |
| Original Spec Kit / source | [092 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L59); [092 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L60); [092 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L70) |
| Refinement / addition | Refined: account-specific full lists and direct owner selector boundary. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load A and B in separate profiles | A sees P only, B sees Q only. |
| 2. Try owner-selector tampering on A request | No unauthorized B collection or leakage, regardless of UI controls. |
| 3. After reload compare persisted pairs | Both sets unchanged; read-only operation. |

<a id="pa5-tc-090-003-07"></a>

### PA5-TC-090-003-07 — Guest or banned account accesses list

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-07` |
| Group / feature | `090` / `092` |
| Title | Guest or banned account accesses list |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | G, banned fixture actor X, expired session E; A list has P. |
| Original Spec Kit / source | [092 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L59); [092 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L64); [092 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L70) |
| Refinement / addition | Refined: denied state not empty; public profile independent. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Attempt personal list as G then expired and banned actor | Authentication/authorization failure; no personal cards/counts, not normal empty. |
| 2. Open P public profile anonymously | Public access still governed by 091, not personal-list denial. |
| 3. Sign in valid A and reload | Only A eligible list shown; no rejected request replay. |

<a id="pa5-tc-090-003-08"></a>

### PA5-TC-090-003-08 — Switch account during delayed list request

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-08` |
| Group / feature | `090` / `092` |
| Title | Switch account during delayed list request |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | A→P, B→Q; delayed A GET; distinct sessions. |
| Original Spec Kit / source | [092 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L67); [092 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L70) |
| Refinement / addition | Refined: reverse response order and verify no stale state or cache leakage. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Start list as A then sign out/in B | A private collection cleared during change; B loading not fake empty. |
| 2. Resolve B then release A late response | Only Q or B own state displayed; no A data/toast in B context. |
| 3. Inspect storage/cache and request identities | No A list accessible as B; same-account new-session variant ignores old result. |

<a id="pa5-tc-090-003-09"></a>

### PA5-TC-090-003-09 — Observe unfollow in another window

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-09` |
| Group / feature | `090` / `092` |
| Title | Observe unfollow in another window |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | A follows P,Q; two isolated sessions for A. |
| Original Spec Kit / source | [092 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L58); [092 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L60); [UC alternative/exception flows](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Refinement / addition | Refined: subsequent successful load, not realtime synchronization. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Window1 loads P,Q; window2 unfollows P | Window2 confirms one pair removed; Q intact. |
| 2. Manually reload Window1 | Only Q appears in correct order; no stale P after successful read. |
| 3. Reload again and inspect original Q timestamp | No change of Q or other accounts; no automatic realtime requirement. |

<a id="pa5-tc-090-003-10"></a>

### PA5-TC-090-003-10 — List retrieval failure and recovery

| Field | Detail |
| --- | --- |
| UC | [UC-090-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) |
| Case ID | `PA5-TC-090-003-10` |
| Group / feature | `090` / `092` |
| Title | List retrieval failure and recovery |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | A follows P; fixture can delay, reject then return authoritative list. |
| Original Spec Kit / source | [092 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L64); [092 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L65) |
| Refinement / addition | Refined: loading/failure/empty separation and authenticated retry. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Delay GET then reject | Loading followed by clear retrieval failure, not empty or old current list. |
| 2. Retry after restoring service | P shown and confirmed only after response; no extra write. |
| 3. Repeat auth expiry during retry | No private response displayed until valid own session; public profile access independent. |

## UC-090-004 — Access Artist Studio dashboard

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) · Group `090` · Feature `093` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-004-01"></a>

### PA5-TC-090-004-01 — Artist accesses own Studio and dashboard

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-01` |
| Group / feature | `090` / `093` |
| Title | Artist accesses own Studio and dashboard |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA linked to P; M1/M2/M3 managed rows and foreign B1; independent Studio oracle §3. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L61) |
| Refinement / addition | Refined: persisted ownership and correct counters, not mock cards. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Sign in ArA and open Studio | Only current linked Artist authorized; name/profile link resolves P. |
| 2. Read own catalog and required statistics | Exact authorized own rows and confirmed statuses, total/active/plays match approved source; B1 and private details absent. |
| 3. Reload or re-auth as ArA | Same own catalog, no silent page cap; no mutation from viewing. |

<a id="pa5-tc-090-004-02"></a>

### PA5-TC-090-004-02 — Artist with no managed tracks

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-02` |
| Group / feature | `090` / `093` |
| Title | Artist with no managed tracks |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArEmpty linked public profile, no manageable tracks or own play events; approved empty seed. |
| Original Spec Kit / source | [093 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L61); [093 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L75) |
| Refinement / addition | Refined: trusted zero/empty vs missing source. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Studio | Authorized identity/metrics load, no rows; normal empty/upload prompt. |
| 2. Compare source totals for zero tracks and known zero plays | Trusted zeros only for complete available sources; no foreign/unowned items. |
| 3. Use keyboard to reach available upload action and cancel | Usable action in empty Studio; no phantom track created. |

<a id="pa5-tc-090-004-03"></a>

### PA5-TC-090-004-03 — Listener and Admin denied Studio

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-03` |
| Group / feature | `090` / `093` |
| Title | Listener and Admin denied Studio |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | A valid Listener and M valid Admin; ArA has managed tracks. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: direct read/write boundary and management role separation. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Studio route as each non-Artist | No Studio catalog or metrics; appropriate denied role outcome. |
| 2. Call protected Studio read using approved API as A/M | Server denies both; no owner data, not just hidden controls. |
| 3. Verify separate Admin management and public P still independently accessible where allowed | No privilege crossover or data mutation. |

<a id="pa5-tc-090-004-04"></a>

### PA5-TC-090-004-04 — Guest denied Studio access

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-04` |
| Group / feature | `090` / `093` |
| Title | Guest denied Studio access |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Guest browser with no cookies/auth; ArA owns M1. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: unauthenticated direct call, then valid sign-in. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Navigate Studio URL as G | Authentication required; no catalog/metric projection. |
| 2. Call protected Studio read without session | Denied with safe auth response; no title/owner/private data. |
| 3. Sign in as ArA via approved test account and request anew | Only current Artist's own Studio opens, no prior guest action replay. |

<a id="pa5-tc-090-004-05"></a>

### PA5-TC-090-004-05 — Independent Artist B's Studio

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-05` |
| Group / feature | `090` / `093` |
| Title | Independent Artist B's Studio |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns M1/M2; ArB owns B1; both valid, linked to different artist IDs. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L61); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: explicit ownership boundary and owner selector checks. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Studio separately as ArA and ArB | Each sees exact own catalog and metrics only. |
| 2. From ArB try selector for ArA or M1 via supported read boundary | No foreign rows; denied or scoped to exact current owner per contract. |
| 3. Read both sources again | No changed ownership or data leak; unlinked Artist variant receives no auto-provisioned profile. |

<a id="pa5-tc-090-004-06"></a>

### PA5-TC-090-004-06 — Banned Artist cannot use Studio

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-06` |
| Group / feature | `090` / `093` |
| Title | Banned Artist cannot use Studio |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA fixture with valid session then controlled ban; disposable DB only. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: old session/current account authority checked server-side. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Studio while valid, then ban fixture actor | Next protected request uses current ban state rather than stale UI/token. |
| 2. Request Studio read and an authorized-form dry-run/denied mutation | Denied before write; private Studio data not newly returned. |
| 3. Reauthenticate only if current policy allows after restoring seed | No old banned session auto-restored; verify M1 unchanged. |

<a id="pa5-tc-090-004-07"></a>

### PA5-TC-090-004-07 — Expired Artist session

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-07` |
| Group / feature | `090` / `093` |
| Title | Expired Artist session |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA session expires while Studio request delayed; B separate valid session. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71) |
| Refinement / addition | Refined: mid-load expiry and explicit new request. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Start read then expire current session before authorized response | Protected endpoint rejects invalid current session; UI no current private result. |
| 2. Reauthenticate as ArA and request again | Only fresh authorized own catalog confirmed. |
| 3. Repeat switch to B during delayed response | ArA metrics/state never shown as B; no old request replay with B token. |

<a id="pa5-tc-090-004-08"></a>

### PA5-TC-090-004-08 — Studio statistics against independent data

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-08` |
| Group / feature | `090` / `093` |
| Title | Studio statistics against independent data |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA M1 active,M2 hidden,M3 restricted,M4 deleted; recorded catalog and known play events; approved 7/30-day window dictionary. |
| Original Spec Kit / source | [093 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L61); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73); [093 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L75) |
| Refinement / addition | Refined: total/active/plays plus #118 period cards; unknown definitions separate. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Calculate own manageable total/active/play counters using §3 oracle and approved time window boundary | Expected owned nondeleted membership and effective active count; counts not derived from other artists. |
| 2. Open dashboard and compare exact values, including zero and timestamps when relevant | Only trusted source-backed numbers; period values asserted only with approved definition (D08-06). |
| 3. Reload after controlled new valid event and inspect for cross-owner count or fake zero | Updated authorized values per approved source; missing metric separately unavailable. |

<a id="pa5-tc-090-004-09"></a>

### PA5-TC-090-004-09 — Restricted track in owner's Studio

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-09` |
| Group / feature | `090` / `093` |
| Title | Restricted track in owner's Studio |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA M3 restricted, public preference; ArB unrelated; known active reason R. |
| Original Spec Kit / source | [093 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L61); [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74); [112 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L68) |
| Refinement / addition | Refined: separate Artist preference, Admin restriction and private reason. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Read ArA Studio | M3 remains owned catalog entry, effective unavailable status and permitted active reason only. |
| 2. Try own permitted metadata view and inspect public profile/listener catalog | No new public listing/play eligibility; no private reason or Admin identity in public projection. |
| 3. Read as ArB | M3 and reason absent; unrelated rows unchanged. |

<a id="pa5-tc-090-004-10"></a>

### PA5-TC-090-004-10 — Partial Studio load failure

| Field | Detail |
| --- | --- |
| UC | [UC-090-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) |
| Case ID | `PA5-TC-090-004-10` |
| Group / feature | `090` / `093` |
| Title | Partial Studio load failure |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | ArA owned M1; controlled fixture for catalog/stats results. |
| Original Spec Kit / source | [093 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L61); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74); [093 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L75) |
| Refinement / addition | Refined: distinguish catalog failure, stats failure and stale result. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Fail stats source but return catalog | Catalog remains usable; stats unavailable, not zero or falsely fresh. |
| 2. Fail catalog while stats succeed, then both fail | No fake empty catalog; successful values only if contract permits, otherwise truthful retry state. |
| 3. Restore source and retry | Fresh read exact own data; stale/private responses after account switch ignored. |

## UC-090-005 — Upload audio track

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) · Group `090` · Feature `093` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-005-01"></a>

### PA5-TC-090-005-01 — Upload a valid original MP3

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-01` |
| Group / feature | `090` / `093` |
| Title | Upload a valid original MP3 |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ ngoài thật (Real external test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA; disposable environment, approved upload activation and own synthetic 3:45 MP3, title "PA5 upload A", valid genre and owned album, rights confirmed. |
| Original Spec Kit / source | [093 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L62); [093 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L64); [093 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L65); [093 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L69); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74); [093 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L75); [091 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L56) |
| Refinement / addition | Refined: verify durable media association, visible transfer progress and full submission-to-confirmed-persistence duration (no 500 ms binary ceiling), plus controlled playback; timing oracle: [093 spec SC-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/spec.md#L127); [accepted design, 13 Nov 2026](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/preparation/accepted-design.md#L13). |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open upload and choose the valid metadata and file | Submission is available only after validation and rights confirmation. |
| 2. Submit once, start timing at user submission, observe transfer progress, and wait for authoritative readback | Transfer progress is visible; exactly one owned record and durable matching media object are committed; Studio displays saved metadata only after confirmed persistence. Capture transfer/validation, media/catalog commit and UI confirmation timestamps; record full binary duration from submission, without a 500 ms completion threshold. |
| 3. Reload/relogin and open eligible track via controlled playback; request a valid byte range | Track persists; first/last range returns 206 with exact Content-Range/body; no raw provider URL leaks. Reload 091 eligible catalog and independently re-rank featured. Preserve the full binary duration and progress evidence from step 2 under §4; reload/relogin is a separate durability check, not the start of the timing measurement. |

<a id="pa5-tc-090-005-02"></a>

### PA5-TC-090-005-02 — Upload without an album

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-02` |
| Group / feature | `090` / `093` |
| Title | Upload without an album |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA; valid synthetic MP3 and accepted genre/title/duration; no album selection; approved rights. |
| Original Spec Kit / source | [093 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L62); [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Refined: test optional album independently. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open upload and choose no album | No album is required or silently selected. |
| 2. Submit once and inspect saved record | One new owned song with no album association is persisted. |
| 3. Reload Studio and inspect public catalog if eligible | Saved song remains without album; no album was created implicitly. |

<a id="pa5-tc-090-005-03"></a>

### PA5-TC-090-005-03 — Reject invalid title and duration

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-03` |
| Group / feature | `090` / `093` |
| Title | Reject invalid title and duration |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA; valid MP3 and other fields; title spaces only, duration 3:60 and 123:00 as separate variants. |
| Original Spec Kit / source | [093 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L62); [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63); [093 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L64) |
| Refinement / addition | Refined: isolate invalid inputs and verify no provider/database side effects. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit each invalid variant individually | Field-level error; invalid value cannot be accepted. |
| 2. Inspect record count and media-object manifest | No new committed song or durable orphan object from rejected inputs. |
| 3. Correct title and duration to 3:45 and resubmit in isolated snapshot | Valid input can proceed once without duplicate creation. |

<a id="pa5-tc-090-005-04"></a>

### PA5-TC-090-005-04 — Reject non-MP3 or forged MP3

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-04` |
| Group / feature | `090` / `093` |
| Title | Reject non-MP3 or forged MP3 |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA; valid metadata and rights; text renamed .mp3, valid non-MP3 audio and truncated invalid MP3 fixtures. |
| Original Spec Kit / source | [093 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L64); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: test real decoding, not extension alone. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select each invalid binary separately and submit via supported UI/API | Rejected by accepted media validation; no false success. |
| 2. Compare catalog, upload records and object manifest | No committed playable track or unintended durable object. |
| 3. Replace with valid short synthesized MP3 | Validation succeeds and authorized flow remains usable. |

<a id="pa5-tc-090-005-05"></a>

### PA5-TC-090-005-05 — MP3 size boundary

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-05` |
| Group / feature | `090` / `093` |
| Title | MP3 size boundary |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA; generated valid content at exactly 50 MiB (52,428,800 bytes) and above by one byte; valid metadata and approved upload fixture. |
| Original Spec Kit / source | [093 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L64); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: inclusive byte boundary using valid decodable MP3 fixture. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Upload exact-limit fixture | Size gate accepts 52,428,800 bytes; other validations apply independently. |
| 2. From clean snapshot upload 52,428,801-byte fixture | Size gate rejects above-limit input without claiming success. |
| 3. Compare persisted objects/rows and attempt range outside eligible saved media | Rejected oversized file has no track; invalid range of accepted playable object returns 416. |

<a id="pa5-tc-090-005-06"></a>

### PA5-TC-090-005-06 — Rights confirmation required

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-06` |
| Group / feature | `090` / `093` |
| Title | Rights confirmation required |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA; complete valid metadata and own synthetic MP3, rights checkbox initially unchecked. |
| Original Spec Kit / source | [093 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L65); [093 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L62) |
| Refinement / addition | Refined: confirm unchecked default and server enforcement. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open fresh upload form | Confirmation is not preselected. |
| 2. Attempt submit unchecked, including supported request bypass in fixture | Validation refuses; no song or media association is committed. |
| 3. Explicitly confirm permitted rights and submit once | Only the explicitly confirmed valid submission may complete. |

<a id="pa5-tc-090-005-07"></a>

### PA5-TC-090-005-07 — Reject incomplete rights-source declaration

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-07` |
| Group / feature | `090` / `093` |
| Title | Reject incomplete rights-source declaration |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA; synthetic media with test licensing declaration; select approved non-self-owned source requiring attribution but omit required source/attribution. |
| Original Spec Kit / source | [093 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L65); [093 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L62); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Added: separate rights-source validation from checkbox. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit with required declaration incomplete | Missing required rights details rejected by approved contract. |
| 2. Inspect persistence | No committed track from invalid declaration. |
| 3. Supply legitimate fixture source and required attribution, confirm rights | Approved complete declaration is accepted; no invented source label. |

<a id="pa5-tc-090-005-08"></a>

### PA5-TC-090-005-08 — Reject Listener or foreign ownership upload

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-08` |
| Group / feature | `090` / `093` |
| Title | Reject Listener or foreign ownership upload |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Listener L1, ArB and ArA; valid synthetic fixture MP3; try claiming ArA as owner while authenticated as ArB, plus Listener request. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: role/ownership enforcement independent of client UI. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Listener opens Studio/upload and attempts supported protected request | Access denied; no persisted row/object. |
| 2. ArB submits crafted owner override toward ArA using isolated fixture | No track is attributed to ArA; reject override or derive ArB under approved contract. |
| 3. Compare ownership and object manifests | No unauthorized write; ArA catalog untouched. |

<a id="pa5-tc-090-005-09"></a>

### PA5-TC-090-005-09 — Cancel selection and retry safely

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-09` |
| Group / feature | `090` / `093` |
| Title | Cancel selection and retry safely |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA; valid selected MP3 and metadata; clean isolated snapshot. |
| Original Spec Kit / source | [093 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L62); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72); [093 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L75) |
| Refinement / addition | Refined: form cancellation before commit and duplicate-submit guard. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select fixture then cancel before sending | No request commits or adds catalog item. |
| 2. Reopen form and choose the valid fixture, submit once; attempt rapid repeat | In-flight duplicate UI action is prevented or reconciled without duplicate logical upload. |
| 3. Reload and inspect object/record counts | Exactly one successfully committed track and matching media association; no misleading duplicate success. |

<a id="pa5-tc-090-005-10"></a>

### PA5-TC-090-005-10 — Provider timeout or uncertain commit

| Field | Detail |
| --- | --- |
| UC | [UC-090-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) |
| Case ID | `PA5-TC-090-005-10` |
| Group / feature | `090` / `093` |
| Title | Provider timeout or uncertain commit |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | Disposable provider/DB fixture; ArA, valid MP3; inject timeout or lost acknowledgement at controlled points only. |
| Original Spec Kit / source | [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: fail-before-commit and lost-response-after-commit subvariants. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject provider failure before durable commit and submit | Clear unresolved/failure result, no successful broken track; inspect state before retry. |
| 2. Restore provider; inject lost response after known committed transaction | Client does not assert unverified success or delete known committed media. |
| 3. Reconcile authoritative row/object by operation identity before any retry | Exactly known final state; no duplicate or unsafe cleanup; if no reconciliation evidence, mark BLOCKED. |

## UC-090-006 — Edit track metadata

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) · Group `090` · Feature `093` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-006-01"></a>

### PA5-TC-090-006-01 — Edit title of own track

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-01` |
| Group / feature | `090` / `093` |
| Title | Edit title of own track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns public M1; title "Old A"; valid existing metadata. |
| Original Spec Kit / source | [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63); [093 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L66); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L75) |
| Refinement / addition | Refined: verify public and Studio readback with unchanged identity; measure metadata edit against the 500 ms target from [093 spec SC-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/spec.md#L127). |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open M1 metadata, enter "New A", and save; start timing at submission | Authorized save succeeds; ID/owner unchanged. Capture submission, backend commit and Studio catalog confirmation timestamps without relying on optimistic UI. |
| 2. Record timing through confirmed store and catalog update; reload Studio and inspect record | The later of committed backend persistence and Studio catalog confirmation is within 500 ms of submission. Title is "New A"; unrelated fields/media remain unchanged. Reload confirms durability separately; report any missed target honestly. |
| 3. Open eligible public catalog independently | New title appears for same track; old title no longer returned as its current title. Retain metadata timing evidence from steps 1–2 per §4; attempted replacement audio/owner/play-count/Admin field does not alter those fields. |

<a id="pa5-tc-090-006-02"></a>

### PA5-TC-090-006-02 — Change owned album and canonical genre

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-02` |
| Group / feature | `090` / `093` |
| Title | Change owned album and canonical genre |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns M1 and albums A1/A2; valid canonical genre G2; AB1 is a real seeded album owned by ArB in the approved test environment. Map all aliases to actual test IDs before running. If AB1 or authorization is unavailable, mark the affected case blocked; do not substitute a fixture run. |
| Original Spec Kit / source | [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63); [093 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L66); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Refined: existing owned album, clear option, media immutability and verified cross-owner denial against the actual authorized test service (no mocked response). |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select A2 and G2 then save | Album association and genre update; no new album or media replacement. |
| 2. Reload, clear album using supported no-album option and save | Association clears; ID/owner/media remain unchanged. |
| 3. As ArA, inspect the real-service album selector and, if permitted by the approved test procedure, send a direct authenticated metadata update against M1 with the actual foreign album ID AB1 via the same real test service. Read back M1 independently. | AB1 is absent from the owned-album selector; the real backend rejects assignment of ArB’s album under the approved ownership contract, with no change to the cleared album association, track ID, owner or media. Do not use a mocked/fixture response as real-service proof; record BLOCKED if the approved data or write path is unavailable. |

<a id="pa5-tc-090-006-03"></a>

### PA5-TC-090-006-03 — Invalid duration

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-03` |
| Group / feature | `090` / `093` |
| Title | Invalid duration |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns M1 duration 3:45; use 3:60, 123:00, text. |
| Original Spec Kit / source | [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63); [093 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L64) |
| Refinement / addition | Refined: duration format bounds isolated. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Save each invalid duration with other values unchanged | Validation failure identifies duration; no misleading success. |
| 2. Read M1 independently | Duration and metadata remain at prior values. |
| 3. Save valid 00:59 and read back | Accepted valid format is persisted exactly as contract normalizes it. |

<a id="pa5-tc-090-006-04"></a>

### PA5-TC-090-006-04 — Metadata boundary length and enum

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-04` |
| Group / feature | `090` / `093` |
| Title | Metadata boundary length and enum |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns M1; title 200/201 Unicode code points; fixture owned album label 200 code points, overlong/foreign album candidate, unknown genre. |
| Original Spec Kit / source | [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63); [093 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L66); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: code-point length versus bytes and canonical genre. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Save 200-code-point nonblank title with owned album and canonical genre | Accepted including Unicode; no truncation causing wrong identity. |
| 2. Attempt 201-code-point title, invalid album candidate and unknown genre separately | Reject unsupported or out-of-contract values; no free-text album creation. |
| 3. Read back saved metadata and associations | Last accepted revision intact; no changes caused solely by rejected requests. |

<a id="pa5-tc-090-006-05"></a>

### PA5-TC-090-006-05 — Cancel editing before save

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-05` |
| Group / feature | `090` / `093` |
| Title | Cancel editing before save |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns M1; capture original title/genre/album. |
| Original Spec Kit / source | [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Refined: distinguish local draft and persisted metadata. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Edit fields in form without submitting | Draft changes only. |
| 2. Cancel or close edit then reopen | Original values load from authoritative record. |
| 3. Reload public catalog and inspect mutation log | Original metadata remains; no save request was committed. |

<a id="pa5-tc-090-006-06"></a>

### PA5-TC-090-006-06 — Reject foreign artist metadata edit

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-06` |
| Group / feature | `090` / `093` |
| Title | Reject foreign artist metadata edit |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns M1; ArB signed in with own Studio access. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L66); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: ownership checked on server. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open ArB Studio and locate foreign M1 via supported lookup | M1 not presented as an owned edit option. |
| 2. Attempt edit by M1 ID through supported protected path | Denied/not found per contract; no foreign metadata disclosed unnecessarily. |
| 3. Read M1 under ArA and B's own catalog | M1 unchanged and B's own records unaffected. |

<a id="pa5-tc-090-006-07"></a>

### PA5-TC-090-006-07 — Session expires or actor banned before save

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-07` |
| Group / feature | `090` / `093` |
| Title | Session expires or actor banned before save |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA opens M1 edit; isolated variants session expiry, ban/revocation. |
| Original Spec Kit / source | [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: current role/session checked at mutation time. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Enter valid changed title, then expire/revoke actor before submit | Actor is no longer eligible. |
| 2. Submit original draft using stale session | Denied/re-authentication required; no mutation committed. |
| 3. Read M1 independently as owner after valid reauth where allowed | Original metadata retained. |

<a id="pa5-tc-090-006-08"></a>

### PA5-TC-090-006-08 — Stale editor for deleted track

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-08` |
| Group / feature | `090` / `093` |
| Title | Stale editor for deleted track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA opens M1 edit; independent fixture session soft-deletes M1. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Refined: no resurrection after authoritative deletion. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Keep original editor open after successful deletion | Stale form is not proof of eligibility. |
| 2. Attempt save new title | Request fails according to deleted/not-found contract; no new track is created. |
| 3. Inspect deletion state, history and catalog | M1 remains deleted; no reappearance or modified unrelated row. |

<a id="pa5-tc-090-006-09"></a>

### PA5-TC-090-006-09 — Concurrent metadata updates

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-09` |
| Group / feature | `090` / `093` |
| Title | Concurrent metadata updates |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA two valid isolated sessions edit same M1; ArB foreign attempted write variant; distinct candidate titles. |
| Original Spec Kit / source | [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71) |
| Refinement / addition | Added: use observed commit order, not click timing. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Send two legitimate saves with controlled ordering | Each acknowledgement corresponds to actual accepted/rejected operation. |
| 2. Read final title and ordered transaction evidence | Final metadata matches permitted committed updates; no mixed invalid fields. |
| 3. Attempt overlapping ArB edit and compare owner/record identity | Foreign mutation denied; same M1 owner/identity remains. |

<a id="pa5-tc-090-006-10"></a>

### PA5-TC-090-006-10 — Save failure and ambiguous acknowledgement

| Field | Detail |
| --- | --- |
| UC | [UC-090-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) |
| Case ID | `PA5-TC-090-006-10` |
| Group / feature | `090` / `093` |
| Title | Save failure and ambiguous acknowledgement |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | Disposable DB fixture, ArA, M1 and known before snapshot. |
| Original Spec Kit / source | [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: distinguish rollback from lost response. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject rollback before commit, save unique title | Error and prior record remains; no success toast. |
| 2. Inject lost acknowledgement after known commit in separate snapshot | UI shows unresolved/error until readback; no blind retry. |
| 3. Read authoritative metadata and reconcile before retry | Correct visible state equals actual committed value; failed transaction did not modify data. |

## UC-090-007 — Hide / unhide track

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) · Group `090` · Feature `093` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-007-01"></a>

### PA5-TC-090-007-01 — Hide own public track

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-01` |
| Group / feature | `090` / `093` |
| Title | Hide own public track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA public M1 currently eligible; L1 separate session. |
| Original Spec Kit / source | [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: verify independent Artist visibility flag and discovery. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Choose hide for M1 and confirm if UI requires | Own requested visibility becomes hidden; ID/media retained. |
| 2. Reload Studio and read row | Hidden state persisted; no deletion or restriction flag invented. |
| 3. Refresh eligible public profile/search/catalog as L1 | M1 is absent from new discovery; no private metadata leak. |

<a id="pa5-tc-090-007-02"></a>

### PA5-TC-090-007-02 — Unhide an eligible artist-hidden track

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-02` |
| Group / feature | `090` / `093` |
| Title | Unhide an eligible artist-hidden track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA M2 artist-hidden, not deleted or admin-restricted; L1. |
| Original Spec Kit / source | [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L69); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: restoration conditional on eligible catalog state. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Choose show/unhide in Studio | Artist preference becomes visible only for M2. |
| 2. Reload and check eligibility independently | Saved visible preference and no unrelated flag changes. |
| 3. Refresh public catalog and start new controlled playback | M2 appears and plays if other approved eligibility checks pass. |

<a id="pa5-tc-090-007-03"></a>

### PA5-TC-090-007-03 — Hidden track in pre-existing queue

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-03` |
| Group / feature | `090` / `093` |
| Title | Hidden track in pre-existing queue |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA M1 public; L1 queue [eligible control, M1, eligible control]; independent sessions. |
| Original Spec Kit / source | [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L69); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: distinguish a fresh playback start from continuation. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Queue M1 before ArA hides it | Queue contains stale reference; hide persists. |
| 2. Start/advance to M1 after hide | New start/replay is denied or skipped; next eligible item handled normally. |
| 3. Check already-started stream variant without forcing a universal stop | Apply approved continuation policy; record unsupported continuation enforcement as blocked, not pass. |

<a id="pa5-tc-090-007-04"></a>

### PA5-TC-090-007-04 — Unhide while Admin restriction remains

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-04` |
| Group / feature | `090` / `093` |
| Title | Unhide while Admin restriction remains |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | M3 owned by ArA and artist-hidden plus admin-restricted, not deleted. |
| Original Spec Kit / source | [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: independent restriction gate from 112. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. ArA requests unhide in Studio | Artist preference can update according to 093; Admin restriction is unchanged. |
| 2. Read both flags and reason | Restriction and original reason persist; no rights elevation. |
| 3. Refresh discovery and attempt fresh playback as L1 | M3 remains unavailable despite artist preference. |

<a id="pa5-tc-090-007-05"></a>

### PA5-TC-090-007-05 — Artist preference changes while restricted

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-05` |
| Group / feature | `090` / `093` |
| Title | Artist preference changes while restricted |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | M3 admin-restricted; initial artist visibility visible; ArA and Ad. |
| Original Spec Kit / source | [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Added: verify both dimensions with later restoration. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. ArA hides M3 then reloads Studio | Artist preference becomes hidden; Admin restriction unchanged. |
| 2. Ad restores according to 112 in isolated fixture | Admin restriction removed; artist-hidden flag remains. |
| 3. Refresh public view then ArA explicitly unhides | M3 stays absent until valid unhide; public eligibility restored only when both constraints clear. |

<a id="pa5-tc-090-007-06"></a>

### PA5-TC-090-007-06 — Reject foreign hide or unhide

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-06` |
| Group / feature | `090` / `093` |
| Title | Reject foreign hide or unhide |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArB owns B1, ArA owns M1; before snapshot. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: server verifies ownership. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. ArB attempts hide M1 via protected supported path | Denied or not found; no change to M1. |
| 2. ArB attempts inverse visibility change on M1 | Denied; no new record or flag change. |
| 3. Read ArA and ArB catalogs | M1 and B1 preserve original visibility values. |

<a id="pa5-tc-090-007-07"></a>

### PA5-TC-090-007-07 — Expired or banned owner cannot change visibility

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-07` |
| Group / feature | `090` / `093` |
| Title | Expired or banned owner cannot change visibility |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA M1; open Studio; fixture revokes/ban or expires user before mutation. |
| Original Spec Kit / source | [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67) |
| Refinement / addition | Refined: current authorization on either toggle. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select hide/unhide after session invalidation | Request requires valid current actor. |
| 2. Submit stale request | Denied; no visibility, restriction, deletion or metadata changes. |
| 3. Compare pre/post row independently | Original flags unchanged for both variants. |

<a id="pa5-tc-090-007-08"></a>

### PA5-TC-090-007-08 — Deleted or missing track cannot be restored via toggle

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-08` |
| Group / feature | `090` / `093` |
| Title | Deleted or missing track cannot be restored via toggle |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA M4 soft-deleted; absent ID X unrelated. |
| Original Spec Kit / source | [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Refined: no resurrection of terminal deleted state. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Attempt show for M4 from stale editor | Denied/deleted-not-found per contract. |
| 2. Attempt hide/show for X | Not-found response; no new row created. |
| 3. Inspect M4 and history | Terminal deletion flag/history retained; no catalog appearance. |

<a id="pa5-tc-090-007-09"></a>

### PA5-TC-090-007-09 — Sequential and overlapping hide/show

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-09` |
| Group / feature | `090` / `093` |
| Title | Sequential and overlapping hide/show |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA two sessions; M1 public; separate fixture runs. |
| Original Spec Kit / source | [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72); [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Added: controlled commit ordering and duplicate action. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Send hide then show with commits held in known order | Both authorized changes processed or rejected under contract. |
| 2. Repeat with opposite order and duplicate request | Final artist visibility equals last successfully committed preference, with no duplicate track. |
| 3. Compare restriction/deletion flags and reload | Unrelated flags preserved; UI reflects authoritative final value. |

<a id="pa5-tc-090-007-10"></a>

### PA5-TC-090-007-10 — Visibility write failure or lost response

| Field | Detail |
| --- | --- |
| UC | [UC-090-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) |
| Case ID | `PA5-TC-090-007-10` |
| Group / feature | `090` / `093` |
| Title | Visibility write failure or lost response |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | ArA owns M1; disposable DB failure before commit or lost response after commit. |
| Original Spec Kit / source | [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: no false success, safe readback. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject failed commit and toggle | Error; old value remains. |
| 2. In separate run lose response after known commit | No assertion of unverified success; read authoritative flag. |
| 3. Reconcile and retry only if necessary | Displayed and stored values agree; no accidental opposite toggle or unrelated mutation. |

## UC-090-008 — Delete track from Studio

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) · Group `090` · Feature `093` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-090-008-01"></a>

### PA5-TC-090-008-01 — Confirmed deletion of owned sandbox track

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-01` |
| Group / feature | `090` / `093` |
| Title | Confirmed deletion of owned sandbox track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns disposable M1 public; baseline media, history and track ID, approved sandbox only. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: soft-delete contract and independent verification. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open delete control and review confirmation | No mutation before explicit confirmation. |
| 2. Confirm once | Authorized deletion persists terminal deleted state; no hard-delete claim. |
| 3. Reload Studio and inspect stored row | Track no longer editable/active; same identity retained according to lifecycle contract. |

<a id="pa5-tc-090-008-02"></a>

### PA5-TC-090-008-02 — Cancel delete confirmation

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-02` |
| Group / feature | `090` / `093` |
| Title | Cancel delete confirmation |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA owns M1 public; record before snapshot. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Refined: verify no destructive request on cancel. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open M1 delete confirmation | Confirmation displayed; record unchanged. |
| 2. Cancel using supported UI | No deletion commits. |
| 3. Reload Studio and public catalog | M1 remains eligible and same stored record/flags. |

<a id="pa5-tc-090-008-03"></a>

### PA5-TC-090-008-03 — Deleted track removed from public discovery

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-03` |
| Group / feature | `090` / `093` |
| Title | Deleted track removed from public discovery |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA M1 eligible in profile, catalog, search and seeded playlist; L1 independent session. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: check all approved available catalog surfaces. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Confirm authorized deletion in isolated sandbox | Terminal state committed. |
| 2. Refresh catalog/search/profile and open playlist | M1 absent from eligible discovery/playable list; retained stored playlist reference not treated as eligibility. |
| 3. Inspect retained relationship/history | No unrelated track removed; physical data retention follows approved rule. |

<a id="pa5-tc-090-008-04"></a>

### PA5-TC-090-008-04 — Fresh playback of deleted track denied

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-04` |
| Group / feature | `090` / `093` |
| Title | Fresh playback of deleted track denied |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArA M1 public and L1 has saved app playback reference and queue. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L69); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: direct app path and stale queue, not destructive media cleanup. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Delete M1 successfully as ArA | Deleted flag committed. |
| 2. L1 tries new start, replay and supported range path for new request | Unavailable; no new playable bytes/raw provider URL exposed by fresh app request. |
| 3. Advance stale queue to next eligible track | Deleted item skipped or denied; approved continuation separately observed, not assumed. |

<a id="pa5-tc-090-008-05"></a>

### PA5-TC-090-008-05 — Foreign artist cannot delete track

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-05` |
| Group / feature | `090` / `093` |
| Title | Foreign artist cannot delete track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | ArB and ArA; M1 owned by ArA; B1 owned by B. |
| Original Spec Kit / source | [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60); [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71); [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) |
| Refinement / addition | Refined: direct protected request ownership check. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. ArB opens own Studio and attempts deleting M1 by ID in sandbox | No authorized foreign delete option; request denied/not found. |
| 2. Read M1 as ArA | M1 remains present, original flags/media identity unchanged. |
| 3. Check B1 and audit evidence | No other row changed; denial attributable to actor boundary. |

<a id="pa5-tc-090-008-06"></a>

### PA5-TC-090-008-06 — Stale deletion request for already deleted track

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-06` |
| Group / feature | `090` / `093` |
| Title | Stale deletion request for already deleted track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA two sessions; M1 deleted in first session; nonexistent X. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72) |
| Refinement / addition | Refined: deleted/missing distinction without resurrection. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Use stale UI in second session to request deletion | Contract-consistent already-deleted/not-found outcome; no second destructive transition. |
| 2. Attempt X | Not found; no placeholder record created. |
| 3. Read both IDs and media manifest | M1 remains terminal; X absent; unrelated media untouched. |

<a id="pa5-tc-090-008-07"></a>

### PA5-TC-090-008-07 — Session expiry or ban before delete confirmation

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-07` |
| Group / feature | `090` / `093` |
| Title | Session expiry or ban before delete confirmation |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA opens delete dialog for M1; expire session or ban/revoke actor in fixture. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71) |
| Refinement / addition | Refined: no stale privileged mutation. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Confirm with stale token | Requires current authorized Artist; denied. |
| 2. Inspect row and linked media/history | Original state and references retained. |
| 3. After reauth for expiry variant reload Studio | Original track intact; banned variant remains denied until authorized unban. |

<a id="pa5-tc-090-008-08"></a>

### PA5-TC-090-008-08 — Duplicate and concurrent delete requests

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-08` |
| Group / feature | `090` / `093` |
| Title | Duplicate and concurrent delete requests |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | ArA two sessions and M1 disposable, controlled concurrent fixture. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) |
| Refinement / addition | Refined: safe idempotence or eventual not-found. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit duplicate confirms near-simultaneously | At most one effective deletion; subsequent response consistent with policy. |
| 2. Inspect DB transition and final row | One terminal state, no duplicate record or unexpected hard delete. |
| 3. Reload both sessions and attempt fresh access | Consistent unavailable state; zero unrelated changes. |

<a id="pa5-tc-090-008-09"></a>

### PA5-TC-090-008-09 — Deletion retains approved history and references

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-09` |
| Group / feature | `090` / `093` |
| Title | Deletion retains approved history and references |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | M1 known two retained listening-history events and linked provider object, owner/playlist links; disposable fixture. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) |
| Refinement / addition | Refined: historical plays remain, no unsupported physical purge. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Capture counts and exact record/media IDs, delete M1 | Terminal deletion recorded without invented cleanup operation. |
| 2. Compare retained history ids and linked references under approved policy | Historical events, ownership and retained associations remain as required; deleted media no longer exposed for new playback. |
| 3. Refresh Admin Plays calculation on retained history | Events remain counted while retained; verify no physical purge claim without evidence. |

<a id="pa5-tc-090-008-10"></a>

### PA5-TC-090-008-10 — Deletion failure or ambiguous response

| Field | Detail |
| --- | --- |
| UC | [UC-090-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) |
| Case ID | `PA5-TC-090-008-10` |
| Group / feature | `090` / `093` |
| Title | Deletion failure or ambiguous response |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | Disposable fixture ArA/M1; inject precommit failure then postcommit lost response in independent snapshots. |
| Original Spec Kit / source | [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68); [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70); [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72) |
| Refinement / addition | Refined: prevent false success and unsafe retry. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Confirm delete with forced rollback | Clear failure; M1 not deleted. |
| 2. Repeat with lost acknowledgement after known successful commit | No unverified success or repeat destructive operation. |
| 3. Read authoritative deletion flag before retry | If committed, show unavailable; if not committed, permit controlled retry; unknown stays blocked. |

## UC-110-001 — View and search users

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) · Group `110` · Feature `111` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-001-01"></a>

### PA5-TC-110-001-01 — Admin reads user directory with safe projection

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-01` |
| Group / feature | `110` / `111` |
| Title | Admin reads user directory with safe projection |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad current Admin; fixture users L1/L2/ArA/ArB/Ad/Ban/Lck with independently recorded rows. |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: current Admin authorization and field-level privacy. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Admin Users and load first page | Only permitted account summaries shown; each visible row corresponds to expected user ID. |
| 2. Compare role, ban state and allowed identity fields against fixture | Values match authoritative records; ban independent of role. |
| 3. Inspect response and screen | No password hashes, tokens, private session credentials or unnecessary private fields. |

<a id="pa5-tc-110-001-02"></a>

### PA5-TC-110-001-02 — Search by email or display name

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-02` |
| Group / feature | `110` / `111` |
| Title | Search by email or display name |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; L1 email alice.pa5@example.invalid, L2 display name "Alice Test", unrelated B; synthetic fixture. |
| Original Spec Kit / source | [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61) |
| Refinement / addition | Refined: trimmed, case-insensitive substring and combined filters. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Search "  ALICE  " | Matching email OR display-name substring, case-insensitive after trim. |
| 2. Apply Listener role plus active ban-state filter | Intersection of search and exact role/ban filters only. |
| 3. Compare resulting IDs to independent DB selection | Exact set and stable order; literal special characters are treated as documented, not wildcard injection; no unrelated users or false case-sensitive omissions. |

<a id="pa5-tc-110-001-03"></a>

### PA5-TC-110-001-03 — Filter users by role

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-03` |
| Group / feature | `110` / `111` |
| Title | Filter users by role |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Known mixed Listener, Artist and Admin rows, including banned Artist; Ad. |
| Original Spec Kit / source | [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72); [111 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L73); [113 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L69); [113 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L70) |
| Refinement / addition | Refined: exact role and reset behavior. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select Artist filter | All and only matching Artist rows; ban state alone does not change role. |
| 2. Change filter to Listener then Admin | Each set matches canonical role; no mixed role values. |
| 3. Clear role filter | Directory returns authorized unfiltered role set; no user state changed; independent 113 canonical Users and approved role-based hint source agree with current persisted roles, not mock rows. |

<a id="pa5-tc-110-001-04"></a>

### PA5-TC-110-001-04 — Filter by banned/active state

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-04` |
| Group / feature | `110` / `111` |
| Title | Filter by banned/active state |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; known banned and unbanned rows, including independently locked-out unbanned Lck. |
| Original Spec Kit / source | [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: independent boolean ban versus role and lockout. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select banned filter | Only is_banned true rows; lockout alone not counted as ban. |
| 2. Select active/unbanned filter | Only is_banned false rows, including independently locked account according to approved meaning. |
| 3. Combine with Artist role and compare DB | Intersection of boolean state and role; no privacy exposure. |

<a id="pa5-tc-110-001-05"></a>

### PA5-TC-110-001-05 — Empty search result

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-05` |
| Group / feature | `110` / `111` |
| Title | Empty search result |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; known directory; unique search text "PA5_NO_SUCH_USER_20261230". |
| Original Spec Kit / source | [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61); [111 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L74) |
| Refinement / addition | Refined: distinguish empty and failed loading. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Search impossible text | Successful empty state, zero matching rows, not an error. |
| 2. Clear search | Known accounts return in stable order. |
| 3. Inspect controls and request outcome | No stale matches shown for empty result; no invented user. |

<a id="pa5-tc-110-001-06"></a>

### PA5-TC-110-001-06 — Pagination stable at boundary

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-06` |
| Group / feature | `110` / `111` |
| Title | Pagination stable at boundary |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; isolated 41 matching synthetic rows; several identical creation timestamps; unique IDs. |
| Original Spec Kit / source | [111 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L62); [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61); [111 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L74) |
| Refinement / addition | Refined: 20/page, tie-breaking on same created_at. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load first page | At most 20 rows, sorted created_at DESC then user_id ASC. |
| 2. Navigate page 2 and 3 | 20, 20, 1 rows in controlled exact fixture; no repeated IDs. |
| 3. Compare aggregate ordered IDs with DB query and return page 1 | Exact complete sequence and stable order; change filter on page 3 resets page 1, release delayed old response after newer filter and verify no stale rows. Test keyboard navigation/focus and viewport usability. |

<a id="pa5-tc-110-001-07"></a>

### PA5-TC-110-001-07 — Listener denied Admin directory

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-07` |
| Group / feature | `110` / `111` |
| Title | Listener denied Admin directory |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L1 Listener; control Admin succeeds with same test environment. |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: direct protected data request as well as UI. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Admin route via navigation or direct supported URL | Denied or redirected to authorized surface. |
| 2. Attempt supported Admin directory read using Listener session | Server denies; no result rows/protected fields returned. |
| 3. Read legitimate Listener features | Account remains functional without elevated access; no data mutation. |

<a id="pa5-tc-110-001-08"></a>

### PA5-TC-110-001-08 — Expired or demoted Admin directory access

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-08` |
| Group / feature | `110` / `111` |
| Title | Expired or demoted Admin directory access |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad opens directory; fixture variants expiry, revoke/demote to Listener (fixture setup, not assumed role-management UI). |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Refined: current role checked independently of stale UI/token. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Invalidate current authority while page open | Old view not proof of current authority. |
| 2. Refresh or request next page using stale session | Denied/re-authenticate; no new protected accounts returned. |
| 3. Verify new current role/session and protected UI state | Unauthorised data not refreshed/displayed as current; account rows unchanged. |

<a id="pa5-tc-110-001-09"></a>

### PA5-TC-110-001-09 — Invalid directory filters

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-09` |
| Group / feature | `110` / `111` |
| Title | Invalid directory filters |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad; known valid result baseline; protected request supports query filters. |
| Original Spec Kit / source | [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61); [111 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L62); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Added: invalid enum, malformed boolean and page parameters. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Send unknown role and malformed ban value as separate requests | Controlled validation response according to current contract; no silent privilege bypass. |
| 2. Try invalid page/limit boundaries | Reject or normalize only documented values; 20-row maximum remains enforced. |
| 3. Request valid filters again | Correct original results; no persisted changes. |

<a id="pa5-tc-110-001-10"></a>

### PA5-TC-110-001-10 — Directory source failure and retry

| Field | Detail |
| --- | --- |
| UC | [UC-110-001](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) |
| Case ID | `PA5-TC-110-001-10` |
| Group / feature | `110` / `111` |
| Title | Directory source failure and retry |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | Ad; disposable DB read-failure fixture; known matching users. |
| Original Spec Kit / source | [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71); [111 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L74) |
| Refinement / addition | Refined: no false empty result or partial authority leak. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject directory query failure and load | Error/retry state, not successful zero count. |
| 2. Restore query source and retry | Known users load once with correct fields/order. |
| 3. Compare users before/after | No mutation; no stack traces or sensitive connection strings exposed. |

## UC-110-002 — Ban user account

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) · Group `110` · Feature `111` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-002-01"></a>

### PA5-TC-110-002-01 — Ban Listener with custom reason

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-01` |
| Group / feature | `110` / `111` |
| Title | Ban Listener with custom reason |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; disposable active L1; L2 unaffected; custom reason "Repeated policy violation - PA5". |
| Original Spec Kit / source | [111 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L63); [111 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L64); [111 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L66); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72); [113 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L69) |
| Refinement / addition | Refined: persist trimmed custom reason and ban flag. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open ban confirmation, enter reason, submit | Authorized non-Admin target ban succeeds; persisted reason is accepted custom value. |
| 2. Reload as independent Admin and read target state | L1 is banned with correct reason; target role unchanged. |
| 3. Check L2 and L1 protected access | L2 unchanged; L1 blocked under approved ban policy. In separately approved Artist-target variant, ban does not itself hide public catalog or delete follows; canonical Users total unchanged. |

<a id="pa5-tc-110-002-02"></a>

### PA5-TC-110-002-02 — Ban reason omitted versus invalid whitespace

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-02` |
| Group / feature | `110` / `111` |
| Title | Ban reason omitted versus invalid whitespace |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad; clean snapshots for disposable active L1; custom valid, omitted, whitespace-only reason variants. |
| Original Spec Kit / source | [111 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L63); [111 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L64) |
| Refinement / addition | Refined: default only on omission; reject explicit blank. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit omitted reason via supported contract | Persist exact default "Vi phạm tiêu chuẩn cộng đồng". |
| 2. From clean snapshot submit explicit whitespace-only reason | Validation rejects; L1 remains unbanned. |
| 3. Submit valid nonblank custom reason and reload | Accepted trimmed reason preserved; no hidden fallback replaces custom reason. |

<a id="pa5-tc-110-002-03"></a>

### PA5-TC-110-002-03 — Banned account denied login

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-03` |
| Group / feature | `110` / `111` |
| Title | Banned account denied login |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L1 disposable account with valid configured auth paths; Ad bans L1; L2 valid control. |
| Original Spec Kit / source | [111 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L66); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: password and Firebase exchange, independent lockout. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Attempt correct password login for banned L1 where supported | Denied without issuing valid application session. |
| 2. Attempt Firebase token exchange for same banned canonical user if enabled | Denied; existing provider identity does not bypass application ban. |
| 3. Authenticate unbanned L2 | Works normally; no token value stored in evidence. |

<a id="pa5-tc-110-002-04"></a>

### PA5-TC-110-002-04 — Ban revokes existing sessions

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-04` |
| Group / feature | `110` / `111` |
| Title | Ban revokes existing sessions |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L1 authenticated in two approved sessions with pre-ban access/refresh credentials; Ad. |
| Original Spec Kit / source | [111 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L66); [111 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L67); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69) |
| Refinement / addition | Refined: multiple-session revocation and refresh check. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Verify both sessions can perform allowed protected operation before ban | Baseline confirmed without recording credential bytes. |
| 2. Ad bans L1; attempt protected operation and refresh from both prior sessions | All prior sessions revoked/denied, no new valid access token. |
| 3. Read session revocation state and account status via authorized fixture | Ban persisted, old sessions invalid and no protected mutation accepted. |

<a id="pa5-tc-110-002-05"></a>

### PA5-TC-110-002-05 — Duplicate ban preserves existing reason

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-05` |
| Group / feature | `110` / `111` |
| Title | Duplicate ban preserves existing reason |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; L1 already banned with reason R1; no active valid sessions. |
| Original Spec Kit / source | [111 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L63); [111 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L70) |
| Refinement / addition | Refined: idempotence with different second reason. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit duplicate ban with reason R2 | Contract-consistent already-banned result; no overwrite of original active reason. |
| 2. Reload independently | L1 remains banned; original R1 retained. |
| 3. Compare state/session transitions | No unintended reactivation, duplicate logical transition or other user update. |

<a id="pa5-tc-110-002-06"></a>

### PA5-TC-110-002-06 — Non-Admin cannot ban user

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-06` |
| Group / feature | `110` / `111` |
| Title | Non-Admin cannot ban user |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L2 Listener and ArA Artist; L1 current active; before snapshot. |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L64); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: direct protected request plus UI. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Attempt to access Admin ban controls in each non-Admin session | No authorized control provided. |
| 2. Attempt protected ban against L1 | Denied by server for both roles. |
| 3. Inspect L1 and sessions via Ad | Ban flag/reason and valid sessions unchanged. |

<a id="pa5-tc-110-002-07"></a>

### PA5-TC-110-002-07 — Expired Admin session before confirming ban

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-07` |
| Group / feature | `110` / `111` |
| Title | Expired Admin session before confirming ban |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad opens ban form for active L1; fixture expires or revokes session before submit. |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Refined: current authorization at commit time. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Enter valid reason, invalidate actor authority | Dialog may be stale; actor no longer eligible. |
| 2. Submit confirmation with stale session | Denied; no ban or session revoke occurs. |
| 3. Read L1 and verify previously valid L1 session | Target remains active; session unchanged. |

<a id="pa5-tc-110-002-08"></a>

### PA5-TC-110-002-08 — Admin cannot ban self or another Admin

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-08` |
| Group / feature | `110` / `111` |
| Title | Admin cannot ban self or another Admin |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad and Ad2 current Admin fixture, both active; L1 control. |
| Original Spec Kit / source | [111 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L64); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: target guard independent of UI. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Try Ad self-ban via supported path | Forbidden; Ad remains active. |
| 2. Try Ad banning Ad2 | Forbidden; Ad2 remains active. |
| 3. Inspect both account states and sessions | No role/ban/reason mutations or revocation from denied actions. |

<a id="pa5-tc-110-002-09"></a>

### PA5-TC-110-002-09 — Ban missing target

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-09` |
| Group / feature | `110` / `111` |
| Title | Ban missing target |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad; L1 removed from disposable snapshot after UI load, never-existing X. |
| Original Spec Kit / source | [111 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L64); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Refined: stale listing and nonexistent ID. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit ban from stale L1 entry | Not-found/contract error; no target created. |
| 2. Submit supported request to X | Not-found; no success report. |
| 3. Inspect other users and session rows | No account or session changed due to missing IDs. |

<a id="pa5-tc-110-002-10"></a>

### PA5-TC-110-002-10 — Ban transaction rollback

| Field | Detail |
| --- | --- |
| UC | [UC-110-002](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) |
| Case ID | `PA5-TC-110-002-10` |
| Group / feature | `110` / `111` |
| Title | Ban transaction rollback |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | Disposable DB fixture; Ad, active L1 with valid session, before snapshot. |
| Original Spec Kit / source | [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L70); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Refined: verify ban and session revocation consistency. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject transaction failure during ban/revocation before commit | Clear failure; no optimistic success presented as committed. |
| 2. Read account and revocation state independently | Original ban flag/reason/session state preserved by rollback. |
| 3. Remove fault and retry if state verified unchanged | Single authorized ban and revocation succeed; uncertain result must first reconcile. |

## UC-110-003 — Unban user account

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) · Group `110` · Feature `111` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-003-01"></a>

### PA5-TC-110-003-01 — Unban disposable Listener

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-01` |
| Group / feature | `110` / `111` |
| Title | Unban disposable Listener |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; L1 banned with prior reason R1; no independent lockout. |
| Original Spec Kit / source | [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65); [111 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L67) |
| Refinement / addition | Refined: authoritative ban flag and unchanged role. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Select L1 and confirm unban | Ban removed under approved contract; role/identity unchanged. |
| 2. Reload as separate Admin | L1 shown unbanned; reason follows approved active/historical semantics without claiming unapproved erasure. |
| 3. Inspect L2 and other fields | Only intended L1 ban-related state changed. |

<a id="pa5-tc-110-003-02"></a>

### PA5-TC-110-003-02 — New login following unban

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-02` |
| Group / feature | `110` / `111` |
| Title | New login following unban |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; L1 banned, valid auth; separate Lck banned plus independent lockout. |
| Original Spec Kit / source | [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65); [111 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L66); [111 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L67) |
| Refinement / addition | Refined: current role and independent lockout variant. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Ad unbans L1 and authenticate with valid credentials | Fresh session issued if all other auth conditions satisfied. |
| 2. Check authorized Listener features and denied Admin directory | Current Listener permissions, no role elevation. |
| 3. Unban Lck in separate fixture and attempt login | Independent lockout still applies; unban alone does not clear lockout. |

<a id="pa5-tc-110-003-03"></a>

### PA5-TC-110-003-03 — Revoked sessions never revived by unban

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-03` |
| Group / feature | `110` / `111` |
| Title | Revoked sessions never revived by unban |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L1 pre-ban credentials retained securely in fixture; Ad already banned and revoked sessions. |
| Original Spec Kit / source | [111 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L66); [111 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L67); [111 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L70) |
| Refinement / addition | Refined: old access and refresh from multiple sessions. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Ad unbans L1 | Ban flag clears; prior session revocations retained. |
| 2. Try old access and refresh credentials | Denied; no token resurrection. |
| 3. Perform fresh legitimate authentication | New session valid with current role; old sessions remain invalid. |

<a id="pa5-tc-110-003-04"></a>

### PA5-TC-110-003-04 — Unban already-active account

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-04` |
| Group / feature | `110` / `111` |
| Title | Unban already-active account |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; L1 already active, existing valid session and independent fields. |
| Original Spec Kit / source | [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65); [111 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L70) |
| Refinement / addition | Refined: no duplicate or unintended authentication reset. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit duplicate/already-unbanned request | Idempotent outcome consistent with contract. |
| 2. Reload account and session state | L1 remains unbanned; no extra session or role mutation. |
| 3. Repeat from second Admin session | Same stable result; no other account affected. In separate clean fixture force opposing ban/unban commits in both orders and compare final flag/session revocations to successful transaction order. |

<a id="pa5-tc-110-003-05"></a>

### PA5-TC-110-003-05 — Unban only selected target

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-05` |
| Group / feature | `110` / `111` |
| Title | Unban only selected target |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; L1 and L2 both banned, distinct prior reasons; snapshot IDs. |
| Original Spec Kit / source | [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: isolation between banned accounts. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Filter banned users and select L2 | Correct target ID and summary selected. |
| 2. Confirm L2 unban, reload directory | L2 unbanned; L1 still banned with prior reason. |
| 3. Try fresh login for L1 and L2 under fixture conditions | L1 denied; L2 eligible if no independent auth block. |

<a id="pa5-tc-110-003-06"></a>

### PA5-TC-110-003-06 — Listener cannot unban account

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-06` |
| Group / feature | `110` / `111` |
| Title | Listener cannot unban account |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L2 Listener, L1 banned, no valid L1 sessions. |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65) |
| Refinement / addition | Refined: server role boundary. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Attempt opening Admin unban controls | Denied or not available. |
| 2. Attempt protected unban request for L1 | Denied; no success result. |
| 3. Ad independently reads L1 | Still banned; prior revocations unchanged. |

<a id="pa5-tc-110-003-07"></a>

### PA5-TC-110-003-07 — Expired or demoted Admin cannot unban

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-07` |
| Group / feature | `110` / `111` |
| Title | Expired or demoted Admin cannot unban |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad opens L1 unban, isolated expiry or role-demotion fixture. |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Refined: commit-time authorization after stale dialog. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Invalidate session or privilege before confirmation | Current actor no longer authorized. |
| 2. Confirm with original credentials | Denied; no target change or session issue. |
| 3. Read L1 and auth revocations | Still banned; old sessions remain revoked. |

<a id="pa5-tc-110-003-08"></a>

### PA5-TC-110-003-08 — Target Admin unban policy gate

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-08` |
| Group / feature | `110` / `111` |
| Title | Target Admin unban policy gate |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. Explicit Admin-target rule is required; BLOCKED if absent. |
| Test data | Artificial banned Ad2 fixture only; Ad current; obtain explicit approved target-Admin rule before run. |
| Original Spec Kit / source | [111 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L64); [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Added: exceptional fixture only; outcome not invented. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Locate documented target-Admin unban permission and record approved expected outcome | If not approved, mark BLOCKED without mutation. |
| 2. Apply exactly approved action on disposable Ad2 | Allow or deny according to documented rule, not assumption. |
| 3. Read target state and all actor/target sessions | Matches approved result; no other Admin authority changed. |

<a id="pa5-tc-110-003-09"></a>

### PA5-TC-110-003-09 — Unban missing or removed account

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-09` |
| Group / feature | `110` / `111` |
| Title | Unban missing or removed account |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad; banned L1 snapshot removed before request; nonexistent X. |
| Original Spec Kit / source | [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Refined: stale list before submit. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Submit stale L1 unban | Not-found/contract rejection, no success state. |
| 2. Try X via supported path | Not found; no new row. |
| 3. Check unrelated banned accounts | No ban/reason/session changes. |

<a id="pa5-tc-110-003-10"></a>

### PA5-TC-110-003-10 — Unban failure or lost response

| Field | Detail |
| --- | --- |
| UC | [UC-110-003](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) |
| Case ID | `PA5-TC-110-003-10` |
| Group / feature | `110` / `111` |
| Title | Unban failure or lost response |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fallback or controlled failure |
| Condition | Disposable failure fixture; approved fault injection and independent readback; setup/data below. |
| Test data | Disposable DB fixture; Ad; banned L1. |
| Original Spec Kit / source | [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Refined: rollback then reconcile ambiguous result. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Inject failure before unban commit, confirm | Error; L1 remains banned. |
| 2. Inject postcommit lost response in separate case | Uncertain state clearly represented until readback. |
| 3. Read ban status and revoked sessions before retry | Display actual state; old revoked credentials never revived; retry only if required. |

## UC-110-004 — Manage user roles

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) · Group `110` · Feature `111` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-004-01"></a>

### PA5-TC-110-004-01 — Conditional Listener to Artist promotion

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-01` |
| Group / feature | `110` / `111` |
| Title | Conditional Listener to Artist promotion |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad; disposable L1; approved transition matrix and role-write capability required. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69) |
| Refinement / addition | Refined: D08-01 gated approved transition and Studio access. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record approved Listener-to-Artist rule, required link/provisioning and expected session handling | Absent approval or implementation, stop BLOCKED. |
| 2. If explicitly allowed, perform approved change | Only L1 role/link changes as approved; identity and ban state preserved. |
| 3. Reauthenticate per policy and test Studio access | New permissions match committed role and required artist association; old session handled per policy. |

<a id="pa5-tc-110-004-02"></a>

### PA5-TC-110-004-02 — Conditional Artist to Listener demotion

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-02` |
| Group / feature | `110` / `111` |
| Title | Conditional Artist to Listener demotion |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad; disposable ArA with owned M1; approval required for existing catalog/ownership disposition. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69) |
| Refinement / addition | Refined: gated transition and no ownership loss assumption. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record approved transition, existing data disposition and session rules | If any required rule absent, stop BLOCKED. |
| 2. Execute approved demotion only if allowed | Role changes to Listener under contract; catalog treatment matches approved disposition. |
| 3. Read account, track identity and current permissions | Studio write denied for Listener; no unintended data loss. |

<a id="pa5-tc-110-004-03"></a>

### PA5-TC-110-004-03 — Conditional grant of Admin role

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-03` |
| Group / feature | `110` / `111` |
| Title | Conditional grant of Admin role |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Disposable Ad and L2; documented granting authority and confirmation policy required. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: high-privilege escalation only in isolated fixture and approved matrix. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Check written policy for granting Admin to L2 and approval conditions | If missing or not authorized, no grant; mark BLOCKED if undefined. |
| 2. If authorized, submit approved role transition and verify role readback | Exactly target role changes under approved safeguards; no shared account touched. |
| 3. Authenticate per approved rule and test current Admin permission boundary | Only explicitly permitted Admin access; restore fixture snapshot afterward. |

<a id="pa5-tc-110-004-04"></a>

### PA5-TC-110-004-04 — Self-role change forbidden check

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-04` |
| Group / feature | `110` / `111` |
| Title | Self-role change forbidden check |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad; disposable fixture; role-management capability required. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69) |
| Refinement / addition | Refined: FR-022 self-change restriction; overall write path gated. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Confirm approved self-role restriction and supported route | If feature unavailable, BLOCKED; do not fabricate endpoint. |
| 2. Attempt self change using current Ad session | Denied under FR-022; no role change or loss of protection. |
| 3. Inspect current actor and session state | Ad remains same role; denied request does not mutate another account. |

<a id="pa5-tc-110-004-05"></a>

### PA5-TC-110-004-05 — Invalid role enum

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-05` |
| Group / feature | `110` / `111` |
| Title | Invalid role enum |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad, L1; approved role write API, before snapshot; candidate "unknown-role". |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Added: input validation under approved API. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify allowed enum values from approved contract | If unavailable, mark BLOCKED. |
| 2. Submit invalid role via supported path | Validation error; no unknown role persisted. |
| 3. Read L1 and existing sessions | Prior role, identity and session state unchanged. |

<a id="pa5-tc-110-004-06"></a>

### PA5-TC-110-004-06 — Banned target role management

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-06` |
| Group / feature | `110` / `111` |
| Title | Banned target role management |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad, banned disposable L1, explicit approved matrix for banned target. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: no decision invented for banned targets. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record policy allowing or prohibiting changes to banned targets | Undefined policy means BLOCKED. |
| 2. Apply documented test transition only when implemented and permitted to test | Outcome matches policy; no unintended unban or session resurrection. |
| 3. Read role, ban and revocation flags | All fields consistent with approved outcome; L1 remains banned unless separate approved unban performed. |

<a id="pa5-tc-110-004-07"></a>

### PA5-TC-110-004-07 — Listener role-write denial

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-07` |
| Group / feature | `110` / `111` |
| Title | Listener role-write denial |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | L1 Listener, L2 target; approved role management path in isolated fixture. |
| Original Spec Kit / source | [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60); [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) |
| Refinement / addition | Refined: gated server enforcement. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Confirm implementation path and current actor role | If no implemented capability, mark BLOCKED. |
| 2. Attempt role change via UI/direct approved route | Denied for Listener; no elevated permission or success. |
| 3. Inspect L2 and actor role independently | Both roles and sessions unchanged; no sensitive user projection leaked. |

<a id="pa5-tc-110-004-08"></a>

### PA5-TC-110-004-08 — Session handling after role change

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-08` |
| Group / feature | `110` / `111` |
| Title | Session handling after role change |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad, disposable ArA/L1 with two prior valid sessions; approved transition and old-session policy. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L70) |
| Refinement / addition | Refined: session revocation semantics explicitly gate oracle. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record allowed transition and expected access/refresh behavior | If missing, stop BLOCKED. |
| 2. Execute approved change and test old access/refresh separately | Responses match approved current-role/revocation policy; no stale excessive privilege. |
| 3. Create fresh session and compare permission surface | New session uses current role; recorded prior sessions handled as approved. |

<a id="pa5-tc-110-004-09"></a>

### PA5-TC-110-004-09 — Missing target role change

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-09` |
| Group / feature | `110` / `111` |
| Title | Missing target role change |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad; nonexistent X; implemented role-write contract and approved enum. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Added: not-found without upsert. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify approved interface and target ID absence | If not implemented, BLOCKED. |
| 2. Request approved valid role for X | Not found; no new identity or role accepted. |
| 3. Inspect fixture users and auth records | No unexpected user or session created and unrelated roles unchanged. |

<a id="pa5-tc-110-004-10"></a>

### PA5-TC-110-004-10 — Role write transaction rollback

| Field | Detail |
| --- | --- |
| UC | [UC-110-004](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) |
| Case ID | `PA5-TC-110-004-10` |
| Group / feature | `110` / `111` |
| Title | Role write transaction rollback |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Approved role-change flow in disposable DB; valid target L1 snapshot. |
| Original Spec Kit / source | [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68); [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69); [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) |
| Refinement / addition | Added: role/link/session consistency under controlled fault. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Inject failure before role transaction commit and request approved transition | Failure without claimed success; no partial permission elevation. |
| 2. Read role, association, and session state | Matches before snapshot where atomic rollback required by approved design. |
| 3. Remove fault, reconcile, retry only when permitted | One consistent committed outcome or BLOCKED if atomicity policy absent. |

## UC-110-005 — Moderate platform tracks

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) · Group `110` · Feature `112` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-005-01"></a>

### PA5-TC-110-005-01 — Find track and owner in Admin moderation list

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-01` |
| Group / feature | `110` / `112` |
| Title | Find track and owner in Admin moderation list |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; M1 public ArA, B1 ArB, distinctive synthetic titles and known rights metadata. |
| Original Spec Kit / source | [112 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L60); [112 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L61); [112 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L62); [112 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L63); [112 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L75); [112 V17](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L76) |
| Refinement / addition | Refined: verify identity, projection, read-only rights and responsive controls. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Admin Tracks and search M1 title/owner with approved filters | Correct owned track IDs and relevant moderation state; no unrelated matches. |
| 2. Inspect rights and owner projection | Existing permitted rights metadata is read-only; no raw media credentials or owner reassignment. |
| 3. Repeat at supported mobile/desktop view and reset filters | Controls usable; list returns correct stable set without mutation. In 41-row fixture verify 20/20/1 pages, upload DESC/ID ASC, filter reset page 1, no stale response; 112 exposes no account/stats/comment/system mutation. |

<a id="pa5-tc-110-005-02"></a>

### PA5-TC-110-005-02 — Restrict public track with reason and confirmation

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-02` |
| Group / feature | `110` / `112` |
| Title | Restrict public track with reason and confirmation |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad and Ad2, public M1; capture reason and visibility flags; isolated snapshots. |
| Original Spec Kit / source | [112 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L64); [112 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L65); [112 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L66) |
| Refinement / addition | Refined: PA4-D06 reversible removal; custom/default/blank variants. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Choose moderation removal/restrict; cancel once then confirm with "PA5 policy test" reason | Cancel leaves state unchanged; confirm sets admin_restricted and accepted custom reason, not terminal deletion. |
| 2. Reload as Ad2 and inspect M1 | Same restriction and reason persisted; Artist visibility, history and identity unchanged. |
| 3. Repeat from clean fixture with omitted reason and explicit blank separately | Omitted defaults to "Vi phạm bản quyền"; explicit invalid blank rejected per contract. |

<a id="pa5-tc-110-005-03"></a>

### PA5-TC-110-005-03 — Restricted track absent from new discovery/playback

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-03` |
| Group / feature | `110` / `112` |
| Title | Restricted track absent from new discovery/playback |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad restricts public M1; L1 held direct app reference and known playlist entry. |
| Original Spec Kit / source | [112 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L66); [112 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L69); [112 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L70); [112 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L71) |
| Refinement / addition | Refined: approved eligibility gate on all supported discovery routes. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Refresh public search/catalog/artist profile as L1 | M1 excluded from newly eligible results. |
| 2. Attempt new playback/replay using supported app reference | Unavailable; no new stream entitlement or raw provider URLs exposed. |
| 3. Inspect stored playlist/history references and control B1 | Retained associations/history intact; unaffected track stays playable. |

<a id="pa5-tc-110-005-04"></a>

### PA5-TC-110-005-04 — Queue skips restricted track

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-04` |
| Group / feature | `110` / `112` |
| Title | Queue skips restricted track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L1 queue [B1, M1, M2 eligible control]; Ad; M1 initially public. |
| Original Spec Kit / source | [112 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L69); [112 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L70) |
| Refinement / addition | Refined: distinguish fresh queue start and existing playback. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Ad restricts M1 after queue built | Restriction committed; stale queue entry may still exist. |
| 2. Advance to M1 from B1 | M1 denied/skipped for new start; next eligible item plays. |
| 3. Observe already-started M1 variant separately | Apply only approved continuation semantics; inspect fresh direct app URL, repeat/shuffle/previous starts and known provider reference with controlled Range where approved; no unsupported universal stop claim. |

<a id="pa5-tc-110-005-05"></a>

### PA5-TC-110-005-05 — Restore track with Artist visibility eligible

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-05` |
| Group / feature | `110` / `112` |
| Title | Restore track with Artist visibility eligible |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | M3 restricted solely by Admin; Artist-visible, nondeleted, known retained plays and references; Ad. |
| Original Spec Kit / source | [112 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L65); [112 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L66); [112 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L69); [112 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L70); [112 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L71) |
| Refinement / addition | Refined: restore clears active restriction, retains history. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Confirm approved restore | Active admin_restricted and active reason cleared; track identity unchanged. |
| 2. Reload independent Admin and public catalog | Restored track visible when all other eligibility rules satisfy. |
| 3. Start fresh controlled playback and compare historical event IDs | Playback allowed; preexisting history/playlist/media references unchanged. |

<a id="pa5-tc-110-005-06"></a>

### PA5-TC-110-005-06 — Restore Admin restriction while Artist-hidden

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-06` |
| Group / feature | `110` / `112` |
| Title | Restore Admin restriction while Artist-hidden |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | M3 restricted and Artist-hidden; Ad; ArA independently signed in. |
| Original Spec Kit / source | [112 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L65); [112 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L68); [112 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L69) |
| Refinement / addition | Refined: no bypass of independent Artist visibility. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Ad restores M3 | Admin restriction and active reason cleared; Artist-hidden unchanged. |
| 2. Reload Studio and public discovery | Hidden preference remains; public M3 absent. |
| 3. Attempt new playback then ArA unhides under approved policy | Fresh playback denied while hidden; eligibility only returns after both constraints clear. |

<a id="pa5-tc-110-005-07"></a>

### PA5-TC-110-005-07 — Duplicate restriction keeps original reason

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-07` |
| Group / feature | `110` / `112` |
| Title | Duplicate restriction keeps original reason |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | M1 restricted with reason R1; Ad/Ad2; alternate R2 and same reason retries. |
| Original Spec Kit / source | [112 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L64); [112 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L65); [112 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L72) |
| Refinement / addition | Refined: idempotent repeat cannot replace prior reason. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Repeat restriction with R1 and then R2 | Contract-consistent already-restricted response; active reason stays R1. |
| 2. Reload independently | One active restriction on M1; no terminal deletion. |
| 3. Read identity, history and media references | No duplicate status record or unrelated mutation; restore after fixture verification. |

<a id="pa5-tc-110-005-08"></a>

### PA5-TC-110-005-08 — Non-Admin cannot moderate track

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-08` |
| Group / feature | `110` / `112` |
| Title | Non-Admin cannot moderate track |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L1 and ArA owner; M1 public; ArB foreign; known row. |
| Original Spec Kit / source | [112 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L60); [112 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L68); [112 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L74) |
| Refinement / addition | Refined: both Listener and Artist actor including owner. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Try Admin moderation screen with non-Admin roles | No authorized moderation access or private reason disclosed. |
| 2. Attempt supported direct restrict/restore calls with L1 and ArA | Denied even for Artist owner; owner Studio visibility is distinct. |
| 3. Read moderation and visibility flags | Prior values retained; no identity or media changes. |

<a id="pa5-tc-110-005-09"></a>

### PA5-TC-110-005-09 — Missing track, terminal DELETE denial and failure rollback

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-09` |
| Group / feature | `110` / `112` |
| Title | Missing track, terminal DELETE denial and failure rollback |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad; M1, deleted M4, absent X; separate disposable failure snapshots. |
| Original Spec Kit / source | [112 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L66); [112 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L67); [112 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L73); [112 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L74) |
| Refinement / addition | Refined: D06 supersedes older V08 terminal deletion; actor/session and failure variants. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Request moderation on X or stale/deleted M4; attempt authorized Admin terminal DELETE on M1 where endpoint exists | Not-found/invalid-lifecycle as applicable; terminal DELETE forbidden (403/FORBIDDEN); no enabled hard-delete UI. |
| 2. Inject precommit failure for restriction and expire/demote actor in separate variants | Failure/denial respectively; no fabricated success or unauthorized mutation. |
| 3. Read flags, history and media manifest before retry | Last committed state unchanged by failure; record any ambiguity for reconciliation. |

<a id="pa5-tc-110-005-10"></a>

### PA5-TC-110-005-10 — Ordered restrict/restore concurrency

| Field | Detail |
| --- | --- |
| UC | [UC-110-005](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) |
| Case ID | `PA5-TC-110-005-10` |
| Group / feature | `110` / `112` |
| Title | Ordered restrict/restore concurrency |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad and Ad2 current, M1 public; disposable fixture supports scheduling and failure injection. |
| Original Spec Kit / source | [112 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L65); [112 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L72); [112 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L73); [112 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L74) |
| Refinement / addition | Refined: controlled commit order and rollback, not UI timing. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Arrange authorized restrict then restore commits with distinct confirmations | Final restriction cleared; recorded commit order authoritative. |
| 2. Repeat with reverse order and valid reason plus a separate failed transaction | Final state equals last successful authorized transition; failure retains prior committed state. |
| 3. Reload both views and inspect artist preference/history | Consistent state and original independent fields/references; no terminal delete. |

## UC-110-006 — Moderate platform comments

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) · Group `110` · Feature `FR-110-006` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-006-01"></a>

### PA5-TC-110-006-01 — Find comment using approved moderation entry

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-01` |
| Group / feature | `110` / `FR-110-006` |
| Title | Find comment using approved moderation entry |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad, parent C1 and reply C2 on disposable M1 with known authors; approved comment moderation entry and actor policy required. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [112 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L75); [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Refined: D08-03 gate, no invented global list. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Identify signed-off entry point, allowed actions and projection | If no approval/implementation, mark BLOCKED; do not assume global dashboard. |
| 2. Open approved entry and locate C1 by approved mechanism | Correct comment, track/thread and author reference under permitted projection. |
| 3. Compare IDs with fixture and unrelated thread | No other comment selected; no unapproved private data exposed. |

<a id="pa5-tc-110-006-02"></a>

### PA5-TC-110-006-02 — Authorized comment deletion

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-02` |
| Group / feature | `110` / `FR-110-006` |
| Title | Authorized comment deletion |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad, C1 and C2 fixture; written role/ownership and parent-reply deletion policy required. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Refined: approved action limited to deletion baseline; Admin authority gated. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record approved Admin action and thread deletion rule | If undefined or no supported path, BLOCKED. |
| 2. Perform approved deletion on chosen comment with required confirmation | Authoritative deleted/not-visible state matches approved parent/reply rule. |
| 3. Reload authorized view and read fixture data | Only permitted target and dependent replies affected; no unrelated track/thread mutation. |

<a id="pa5-tc-110-006-03"></a>

### PA5-TC-110-006-03 — Listener sees authoritative moderated thread

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-03` |
| Group / feature | `110` / `FR-110-006` |
| Title | Listener sees authoritative moderated thread |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | L1 has previous view of C1/C2; Ad approved moderation path; known unaffected C3. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Refined: public readback after approved deletion. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Perform approved action on C1 in isolated fixture | Committed outcome recorded; if approval/path missing, BLOCKED. |
| 2. Refresh thread as L1 in new session | Removed content no longer public per approved deletion/thread semantics. |
| 3. Compare count and unaffected C3 | Only expected visible thread changes; no private moderator data leaked. |

<a id="pa5-tc-110-006-04"></a>

### PA5-TC-110-006-04 — Conditional hide or restore scope

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-04` |
| Group / feature | `110` / `FR-110-006` |
| Title | Conditional hide or restore scope |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Disposable C1; approval required for any non-delete moderation action. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [112 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L75) |
| Refinement / addition | Added: explicitly distinguish future optional controls from deletion. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Check signed-off action set for hide or restore | If delete-only or unapproved, record BLOCKED/out of approved scope for this case; do not invent control. |
| 2. Only if action explicitly approved and implemented, perform allowed state change | State follows its approved semantics, no use of assumed statuses. |
| 3. Reload public and authorized views | Visibility and retained data match approved action; unrelated comments unchanged. |

<a id="pa5-tc-110-006-05"></a>

### PA5-TC-110-006-05 — Author deletes own comment versus Admin action

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-05` |
| Group / feature | `110` / `FR-110-006` |
| Title | Author deletes own comment versus Admin action |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | L1 authored C1, L2 authored C2 reply, Ad; approved D08-03 comparison required. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Refined: separate existing author rule from unresolved Admin authority. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Use supported author-owned delete for L1 on C1 in isolated fixture | Matches UC-040-010 author and parent/reply rule. |
| 2. From clean snapshot compare approved Admin moderation action | If Admin authority not approved, Admin comparison remains BLOCKED; do not claim the author path proves it. |
| 3. Inspect actor identity, affected thread and unrelated C3 | Only authorized deletion semantics observed, recorded separately. |

<a id="pa5-tc-110-006-06"></a>

### PA5-TC-110-006-06 — Other Listener cannot moderate another user's comment

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-06` |
| Group / feature | `110` / `FR-110-006` |
| Title | Other Listener cannot moderate another user's comment |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | L2 attempts mutation of L1-owned C1; approved comment actor policy and supported path. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Refined: author versus moderator boundary after approval. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Confirm target ownership and implemented path | If Admin scope/authority undecided, case BLOCKED; existing owner path may be recorded separately. |
| 2. Attempt deletion/moderation as unrelated L2 | Denied according to owner/Admin rules; no content changed. |
| 3. Reload C1 and replies independently | Original content/thread remains; no moderator privilege granted. |

<a id="pa5-tc-110-006-07"></a>

### PA5-TC-110-006-07 — Expired or demoted Admin comment action

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-07` |
| Group / feature | `110` / `FR-110-006` |
| Title | Expired or demoted Admin comment action |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad opens approved action on C1; isolated session expiry/revoke/demotion variants. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Added: stale authority cannot commit. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify approved Admin authority and supported path | If not approved/implemented, BLOCKED. |
| 2. Invalidate authority before confirming and submit old request | Denied/re-authenticate; no newly accepted moderation change. |
| 3. Inspect C1/C2 and other comments | All unaffected by unauthorized request. |

<a id="pa5-tc-110-006-08"></a>

### PA5-TC-110-006-08 — Overlapping approved comment actions

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-08` |
| Group / feature | `110` / `FR-110-006` |
| Title | Overlapping approved comment actions |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | C1, C2 and C3; approved deletion/action and concurrency rules; two authorized fixture actors. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Added: controlled concurrency and dependent thread semantics. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record approved actor/action/thread policy and initial IDs | Missing approval means BLOCKED. |
| 2. Submit two permitted requests with controlled commit ordering | Acknowledgements reflect actual allowed commits; no double logical deletion or unauthorized action. |
| 3. Read final thread and dependent replies | Matches committed results under approved rules; unrelated C3 intact. |

<a id="pa5-tc-110-006-09"></a>

### PA5-TC-110-006-09 — Moderation of missing comment

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-09` |
| Group / feature | `110` / `FR-110-006` |
| Title | Moderation of missing comment |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad, deleted or absent C1 and unrelated C3; approved interface required. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Added: stale target protection. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Confirm approved action and target absence | If path missing, BLOCKED. |
| 2. Submit request for stale/absent C1 | Contract-consistent missing/deleted outcome; no successful modification of different ID. |
| 3. Inspect thread and C3 | No new comment and no unrelated mutation. |

<a id="pa5-tc-110-006-10"></a>

### PA5-TC-110-006-10 — Comment mutation failure and readback

| Field | Detail |
| --- | --- |
| UC | [UC-110-006](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) |
| Case ID | `PA5-TC-110-006-10` |
| Group / feature | `110` / `FR-110-006` |
| Title | Comment mutation failure and readback |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Disposable C1/C2 snapshot, approved comment moderation flow and fault injection. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [UC-040-010 (author/thread deletion)](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) |
| Refinement / addition | Added: controlled rollback and reconciliation. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify approved atomic/thread policy and inject precommit failure | Missing policy/path means BLOCKED; otherwise operation fails without false success. |
| 2. Read C1/C2 and unrelated rows | Prior state retained according to approved rollback boundaries. |
| 3. For lost acknowledgement, reconcile actual state before retry | Never assert unverified success or perform a different action to compensate. |

## UC-110-007 — View platform statistics

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) · Group `110` · Feature `113` · Wave 1 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-007-01"></a>

### PA5-TC-110-007-01 — Users card counts canonical accounts

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-01` |
| Group / feature | `110` / `113` |
| Title | Users card counts canonical accounts |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; isolated seven extant users, including Admin, banned and locked users; duplicate session rows and one removed synthetic identity. |
| Original Spec Kit / source | [113 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L67); [113 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L68); [113 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L69); [113 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L78); [113 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L79) |
| Refinement / addition | Refined: all extant distinct canonical user IDs, not sessions or roles subset. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load dashboard KPIs | Users card is available with correct numeric result from account source. |
| 2. Independently count distinct extant user_id under approved source | Expected 7 in exact fixture, regardless of duplicate sessions or ban; removed ID excluded. |
| 3. Compare card, permitted response fields and timestamp | Value equals independent count; repeat beyond provider page cap and with duplicate join rows; no estimate/overflow/truncation accepted; no private account lists or session data exposed. |

<a id="pa5-tc-110-007-02"></a>

### PA5-TC-110-007-02 — Artists card counts public artist view

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-02` |
| Group / feature | `110` / `113` |
| Title | Artists card counts public artist view |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; P public, Q public, hidden H, NULL visibility N, hidden+banned B; exact approved public-view dataset. |
| Original Spec Kit / source | [113 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L68); [113 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L70); [113 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L78) |
| Refinement / addition | Refined: distinct public eligible artist records, not Artist-role user count. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load Artists KPI | Numeric value is shown only if source succeeds. |
| 2. Count distinct artist IDs in approved public artist view independently | Exact view result (2 when only P/Q qualify); hidden/NULL/other ineligible rows excluded as view defines. |
| 3. Compare source value and card | Matches view, not raw role count or follower total; no private artists listed. |

<a id="pa5-tc-110-007-03"></a>

### PA5-TC-110-007-03 — Plays card counts retained history events

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-03` |
| Group / feature | `110` / `113` |
| Title | Plays card counts retained history events |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; 5 valid distinct retained events with user/song/time, 2 duplicate join rows in comparison, one event on banned user/deleted/restricted track; separate malformed source variant missing required ID/time. |
| Original Spec Kit / source | [113 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L68); [113 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L72); [113 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L73); [113 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L79) |
| Refinement / addition | Refined: retained history_id definition and no current-entity join. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load Plays KPI | Numeric result only on successful source. |
| 2. Calculate count of distinct retained history IDs meeting required fields, without current song/user eligibility joins | Expected 5 for exact valid fixture; identical source identities not double-counted, different history IDs with same user/song/time still count. |
| 3. Compare card and record retention definition | Matches retained count, not lifetime song play_count or eligible tracks; in separate malformed-source conflict variant the metric is unavailable, not a reduced subtotal. |

<a id="pa5-tc-110-007-04"></a>

### PA5-TC-110-007-04 — Valid zero versus unavailable source

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-04` |
| Group / feature | `110` / `113` |
| Title | Valid zero versus unavailable source |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Disposable empty approved metric fixture, plus isolated query failure variant; Ad. |
| Original Spec Kit / source | [113 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L71); [113 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L74); [113 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L75) |
| Refinement / addition | Refined: observable zero only from successful complete source. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load metric with complete successful empty result | Valid number 0 shown with appropriate timestamp. |
| 2. Inject failure for same source, refresh | Unavailable/error state, not 0 and not stale number labeled fresh. |
| 3. Restore source and reload | Valid zero returns; unrelated metrics and failure status not conflated. |

<a id="pa5-tc-110-007-05"></a>

### PA5-TC-110-007-05 — Tracks metric awaiting definition

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-05` |
| Group / feature | `110` / `113` |
| Title | Tracks metric awaiting definition |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Ad; mixed active/hidden/restricted/deleted/legacy tracks; no approved Tracks source yet. |
| Original Spec Kit / source | [113 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L68); [113 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L71) |
| Refinement / addition | Refined: D08-04 no fabricated track count. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Check signed-off count scope, definition, source and timestamp contract | Absent approval or implementation, mark BLOCKED; numeric total not asserted. |
| 2. Inspect dashboard while unavailable | Tracks must not present guessed number or misleading zero; record actual unavailable state separately. |
| 3. After approval only, compute independent expected total and compare | Numeric value matches approved eligible scope; no implicit reuse of Artist-visible or raw rows. |

<a id="pa5-tc-110-007-06"></a>

### PA5-TC-110-007-06 — Manual refresh after known mutation

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-06` |
| Group / feature | `110` / `113` |
| Title | Manual refresh after known mutation |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; initial valid count snapshot; disposable add one valid retained event and one canonical account by approved fixture/setup. |
| Original Spec Kit / source | [113 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L72); [113 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L73); [113 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L76); [113 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L79); [113 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L80) |
| Refinement / addition | Refined: independent source readback and timestamp, no polling assumption. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load dashboard and record metric values/time | Baseline matches independent sources. |
| 2. Commit known changes, manually refresh | Users and Plays each increase by one in exact fixture; unchanged metrics remain same. |
| 3. Compare per-metric DB-computed timestamp and counts | Fresh timestamps match source; delay old response until new completes, ensure old cannot overwrite; instrument no automatic poll and read-only GET (no counter/history mutation). |

<a id="pa5-tc-110-007-07"></a>

### PA5-TC-110-007-07 — Partial dashboard source failure

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-07` |
| Group / feature | `110` / `113` |
| Title | Partial dashboard source failure |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad; independent known Users, Artists, Plays sources; inject one failed source, Tracks intentionally unavailable. |
| Original Spec Kit / source | [113 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L74); [113 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L75); [113 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L78) |
| Refinement / addition | Refined: no partial subtotal/false zero for failed metric. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load overview with one metric source failure | That metric clearly unavailable; no stale value marked current or partial subtotal. |
| 2. Check unaffected cards and timestamps | Successful independent metrics retain true values with their own computation times. |
| 3. Restore failed source and manually reload | Recovered metric matches complete source; no stack traces, secret fields or changed account data. |

<a id="pa5-tc-110-007-08"></a>

### PA5-TC-110-007-08 — Non-Admin denied platform statistics

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-08` |
| Group / feature | `110` / `113` |
| Title | Non-Admin denied platform statistics |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | L1 Listener, ArA Artist, guest; Ad control. |
| Original Spec Kit / source | [113 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L67); [113 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L78); [113 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L80) |
| Refinement / addition | Refined: direct request authorization and safe projection. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Open Admin stats route using each non-Admin/guest actor | Denied/redirected according to auth policy. |
| 2. Attempt supported statistics data request | No protected metric values or private projection returned. |
| 3. Use Ad control and compare DB before/after | Ad can read authorized values; non-Admin requests cause no mutation. |

<a id="pa5-tc-110-007-09"></a>

### PA5-TC-110-007-09 — Admin session changes during dashboard read

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-09` |
| Group / feature | `110` / `113` |
| Title | Admin session changes during dashboard read |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Fixture |
| Condition | Disposable fixture; approved seed, actor and restore procedure; setup/data below. |
| Test data | Ad starts delayed metrics request in fixture; expire/revoke or demote authority before protected response. |
| Original Spec Kit / source | [113 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L67); [113 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L77); [113 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L78) |
| Refinement / addition | Refined: current role/expiry and response race. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load dashboard with delayed source, invalidate actor | Current authority no longer valid. |
| 2. Release response and attempt refresh/next request | Protected data not newly exposed to invalid actor; current authorization enforced per approved race handling. |
| 3. Reauthenticate with permitted current role only | Fresh view reflects current privileges; if race contract not implemented record defect, not pass. |

<a id="pa5-tc-110-007-10"></a>

### PA5-TC-110-007-10 — Metric timestamps and historical retention

| Field | Detail |
| --- | --- |
| UC | [UC-110-007](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) |
| Case ID | `PA5-TC-110-007-10` |
| Group / feature | `110` / `113` |
| Title | Metric timestamps and historical retention |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 1 / Dịch vụ thật (Real test service) |
| Condition | Approved test environment, current authorized accounts, validated seed/provider, independent readback and applicable §2 gates. |
| Test data | Ad; retained history events H1/H2, known computation UTC time; H2 linked to soft-deleted track; isolated approved purge fixture. |
| Original Spec Kit / source | [113 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L72); [113 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L73); [113 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L76); [113 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L79); [113 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L82) |
| Refinement / addition | Refined: DB UTC rendered UTC+7, retained events versus lifetime counter. |
| Design status | Design only — Not run; execution gates apply |

| Step | Expected result |
| --- | --- |
| 1. Load successful metric; compare per-metric computed time with DB clock and UTC+7 presentation | Time corresponds to DB calculation, not browser load time; accessible responsive card label. |
| 2. Ban/restrict/soft-delete linked entity without purging H2, then refresh | Retained Plays unchanged; no lifetime counter substitution. |
| 3. Purge H2 only in disposable approved fixture and refresh | Plays decreases by one; successful timestamp updates; other metrics according to independent sources. |

## UC-110-008 — Manage system and demo reset

[UC specification](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) · Group `110` · Feature `FR-110-008` · Wave 2 · Assigned reviewer: Nguyễn Khánh Đăng (pending)

<a id="pa5-tc-110-008-01"></a>

### PA5-TC-110-008-01 — Approved System section and available controls

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-01` |
| Group / feature | `110` / `FR-110-008` |
| Title | Approved System section and available controls |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Disposable current Ad; approved System requirement, allowed actors, controls and separate sandbox. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L80); [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Refined: D08-05 gate; separate statistics read-only scope. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Check documented AI availability and reset permission/scope and implemented entry | If absent, BLOCKED; no invented buttons or mutation route. |
| 2. Open only approved System interface | Displays actual permitted controls/current state; stats dashboard remains read-only. |
| 3. Compare controls with signed-off specification | No unapproved global settings or destructive action exposed. |

<a id="pa5-tc-110-008-02"></a>

### PA5-TC-110-008-02 — Toggle AI availability with readback

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-02` |
| Group / feature | `110` / `FR-110-008` |
| Title | Toggle AI availability with readback |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Disposable sandbox, Ad; approved toggle and persistent-state definition, initial enabled state. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Refined: isolated approved setting, no shared provider mutation. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record approved actor/scope and initial authoritative flag | If missing or no path, BLOCKED. |
| 2. Use approved toggle to disabled and reload in separate authorized session | Saved state matches approved setting persistence, not just UI label. |
| 3. Restore original flag by approved action | Sandbox returns to baseline; no shared service change or credentials exposed. |

<a id="pa5-tc-110-008-03"></a>

### PA5-TC-110-008-03 — Disabled AI fallback behavior

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-03` |
| Group / feature | `110` / `FR-110-008` |
| Title | Disabled AI fallback behavior |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Approved isolated AI toggle and documented fallback for selected eligible AI feature; benign synthetic query. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81); Vision AI feature requirements; approved feature oracle required |
| Refinement / addition | Refined: feature-specific oracle, no external provider or fabricated AI response. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Record approved disabled-state and fallback output requirements | If undefined or not implemented, BLOCKED. |
| 2. Disable AI in sandbox, issue synthetic request via approved feature | Unavailable message and documented fallback observed; no provider-dependent fabricated success. |
| 3. Check unaffected non-AI functions and restore baseline | Regular app functions remain available; setting restored under approved operation. |

| AI assessment field (conditional) | Detail |
| --- | --- |
| AI input | In sandbox, synthetic query “Find test track PA5 F1” using fixture catalog; record availability flag and approved feature/stub mode. No secrets or real user inputs. |
| Output oracle | Before run, record approved fallback or availability contract. Disabled: explicit correct unavailable/fallback state, no fabricated recommendations; enabled: permitted fixture ID if deterministic approved feature requires it, or approved response contract. No arbitrary accuracy threshold; BLOCKED if oracle absent. |

<a id="pa5-tc-110-008-04"></a>

### PA5-TC-110-008-04 — Re-enable AI after disabled state

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-04` |
| Group / feature | `110` / `FR-110-008` |
| Title | Re-enable AI after disabled state |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Sandbox approved AI control; disabled initial state, synthetic query; approved deterministic stub or explicitly supported service. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81); Vision AI feature requirements; approved feature oracle required |
| Refinement / addition | Refined: current flag and approved behavior only. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify approved feature and provider/stub scope | If unavailable, BLOCKED; never claim actual AI execution from stub. |
| 2. Enable via permitted Ad action and reload | Authoritative state enabled; clients read new setting per approved refresh policy. |
| 3. Run approved synthetic check and compare output oracle | Response meets documented availability/fallback behavior; mark stub mode explicitly; no hidden external call. |

| AI assessment field (conditional) | Detail |
| --- | --- |
| AI input | In sandbox, synthetic query “Find test track PA5 F1” using fixture catalog; record availability flag and approved feature/stub mode. No secrets or real user inputs. |
| Output oracle | Before run, record approved fallback or availability contract. Disabled: explicit correct unavailable/fallback state, no fabricated recommendations; enabled: permitted fixture ID if deterministic approved feature requires it, or approved response contract. No arbitrary accuracy threshold; BLOCKED if oracle absent. |

<a id="pa5-tc-110-008-05"></a>

### PA5-TC-110-008-05 — Guest and Listener denied System mutation

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-05` |
| Group / feature | `110` / `FR-110-008` |
| Title | Guest and Listener denied System mutation |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Guest/L1, isolated sandbox initial settings and demo manifest, approved interfaces. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L80); [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Refined: current actor boundary on approved control path. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify implemented System path and authorized actor policy | Absent approval/path means BLOCKED. |
| 2. Attempt supported setting/reset access and mutation as non-Admin actors | Denied; no protected action or privileged details. |
| 3. Compare settings and demo manifest | No changed settings or records, no reset side effect. |

<a id="pa5-tc-110-008-06"></a>

### PA5-TC-110-008-06 — Expired Admin before System confirmation

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-06` |
| Group / feature | `110` / `FR-110-008` |
| Title | Expired Admin before System confirmation |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Disposable Ad sandbox, approved AI setting/reset confirmation, before manifest. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Refined: no stale authority for destructive actions. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Open approved action, then expire/revoke actor before confirmation | Current actor no longer authorized. |
| 2. Submit stale confirmation | Denied; no mutation/reset accepted. |
| 3. Read setting and complete approved data manifest | Baseline remains; if path absent mark BLOCKED rather than simulating a pass. |

<a id="pa5-tc-110-008-07"></a>

### PA5-TC-110-008-07 — Cancel demo reset before execution

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-07` |
| Group / feature | `110` / `FR-110-008` |
| Title | Cancel demo reset before execution |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Approved disposable reset sandbox, documented seed and full pre-reset manifest; Ad. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Refined: explicitly sandbox-only and no destructive request on cancel. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify reset scope and open approved confirmation | Without signed-off scope/procedure, BLOCKED; no data changes simply on open. |
| 2. Cancel confirmation before submit | No reset commits or background job starts. |
| 3. Compare approved manifest and preserved sentinel rows | All unchanged, including settings and data outside reset allowlist. |

<a id="pa5-tc-110-008-08"></a>

### PA5-TC-110-008-08 — Authorized reset against exact approved seed

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-08` |
| Group / feature | `110` / `FR-110-008` |
| Title | Authorized reset against exact approved seed |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Dedicated disposable environment with verified backup/snapshot; signed-off seed version, allowlist, preserve set, reset procedure and Ad authorization. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Refined: irreversible actions only under explicit disposable isolation and approved allowlist. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify environment identity, backup recoverability and approval before enabling reset | Any missing requirement means BLOCKED; do not trigger reset. |
| 2. Execute approved reset once on disposable data | Only allowlisted data reset to approved seed; no shared/provider production data touched. |
| 3. Compare canonical IDs/counts/relations and preserve sentinel rows to seed and baseline | Exact approved reset state; preserved rows/settings intact; restore disposable snapshot as agreed. |

<a id="pa5-tc-110-008-09"></a>

### PA5-TC-110-008-09 — Reset readback and audit policy

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-09` |
| Group / feature | `110` / `FR-110-008` |
| Title | Reset readback and audit policy |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Approved sandbox reset completed in separate controlled run; before/seed/after manifests and approved logging policy. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Refined: verify only approved logs and data retention, no invented audit fields. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Verify reset outcome and documented logging/readback fields | If required policy or successful run absent, BLOCKED. |
| 2. Reload authorized System view and inspect approved reset evidence | Observed state matches committed seed; logs, if mandated, match approved actor/action/outcome without secrets. |
| 3. Compare outside-scope sentinel rows and other sandbox areas | No changes outside allowlist; no audit completeness assertion absent required evidence. |

<a id="pa5-tc-110-008-10"></a>

### PA5-TC-110-008-10 — System mutation/reset fault and safe recovery

| Field | Detail |
| --- | --- |
| UC | [UC-110-008](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/docs/requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) |
| Case ID | `PA5-TC-110-008-10` |
| Group / feature | `110` / `FR-110-008` |
| Title | System mutation/reset fault and safe recovery |
| Owner / planned runner | Thái Hoàng |
| Wave / planned mode | 2 / Awaiting approval / implementation |
| Condition | Stop before action if approval or implementation absent; isolated sandbox only for any mutation. |
| Test data | Disposable sandbox with verified snapshot, approved reset/AI policy and fault-injection/recovery procedure. |
| Original Spec Kit / source | No dedicated Spec Kit V for this UC; requirement/conditional peer scope; [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) |
| Refinement / addition | Added: controlled failure and recovery plan without blind retry. |
| Design status | Design blocked — pending approval/implementation; Not run |

| Step | Expected result |
| --- | --- |
| 1. Confirm approved rollback or recovery boundaries before action | Missing policy/implementation means BLOCKED; do not reset. |
| 2. Inject precommit failure or lost acknowledgement on permitted action | Error/uncertain state, not success; no unapproved fallback destructive operation. |
| 3. Compare authoritative state to snapshot and recover using approved procedure | Document actual rollback/partial committed state and verified recovery; retry only after reconciliation. |

## Appendix A — Spec Kit scenario crosswalk

All 88 original V groups are mapped below. Each row records the retained scenario intent (**Keep**), the number of mapped cases with explicit **Refined** (R) design notes, and the number with **Added/New** (A) notes. R/A tags identify the mapped IDs in that row; a case may map to multiple original V groups, so counts are per row, not distinct totals. Keep means retaining the source intent, not claiming an unmodified or executed original case. Superseded or conditional requirements are qualified in the row and §2. Individual references identify the precise quickstart rows at the baseline SHA; the synchronized 093 timing wording is identified in §4.

| Feature / original scenario | Mapped case IDs (R / A) | Keep / Refine / Add |
| --- | --- | --- |
| [091 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L54) | [PA5-TC-090-001-01](#pa5-tc-090-001-01) (R), [PA5-TC-090-001-02](#pa5-tc-090-001-02) (R), [PA5-TC-090-001-06](#pa5-tc-090-001-06) (R), [PA5-TC-090-001-08](#pa5-tc-090-001-08) (A), [PA5-TC-090-001-09](#pa5-tc-090-001-09) (A) | Keep: Public identity intent; Refine: 3; Add: 2 |
| [091 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L55) | [PA5-TC-090-001-07](#pa5-tc-090-001-07) (R), [PA5-TC-090-002-05](#pa5-tc-090-002-05) (R) | Keep: Parent privacy intent; Refine: 2; Add: 0 |
| [091 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L56) | [PA5-TC-090-001-03](#pa5-tc-090-001-03) (R), [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R) | Keep: Featured selection intent; Refine: 2; Add: 0 |
| [091 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L57) | [PA5-TC-090-001-03](#pa5-tc-090-001-03) (R), [PA5-TC-090-001-05](#pa5-tc-090-001-05) (R) | Keep: Complete albums intent; Refine: 2; Add: 0 |
| [091 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L58) | [PA5-TC-090-001-03](#pa5-tc-090-001-03) (R), [PA5-TC-090-001-05](#pa5-tc-090-001-05) (R) | Keep: Related playlists intent; Refine: 2; Add: 0 |
| [091 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L59) | [PA5-TC-090-001-06](#pa5-tc-090-001-06) (R) | Keep: Empty combinations intent; Refine: 1; Add: 0 |
| [091 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L60) | [PA5-TC-090-001-10](#pa5-tc-090-001-10) (R) | Keep: Failure/recovery intent; Refine: 1; Add: 0 |
| [091 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L61) | [PA5-TC-090-001-04](#pa5-tc-090-001-04) (R), [PA5-TC-090-001-10](#pa5-tc-090-001-10) (R) | Keep: Race/revocation intent; Refine: 2; Add: 0 |
| [091 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L62) | [PA5-TC-090-001-01](#pa5-tc-090-001-01) (R), [PA5-TC-090-001-02](#pa5-tc-090-001-02) (R), [PA5-TC-090-001-04](#pa5-tc-090-001-04) (R), [PA5-TC-090-001-05](#pa5-tc-090-001-05) (R), [PA5-TC-090-001-08](#pa5-tc-090-001-08) (A), [PA5-TC-090-001-09](#pa5-tc-090-001-09) (A), [PA5-TC-090-003-03](#pa5-tc-090-003-03) (R) | Keep: Navigation/scope intent; Refine: 5; Add: 2 |
| [091 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/091-artist-profile/quickstart.md#L63) | [PA5-TC-090-001-01](#pa5-tc-090-001-01) (R), [PA5-TC-090-001-02](#pa5-tc-090-001-02) (R), [PA5-TC-090-001-07](#pa5-tc-090-001-07) (R), [PA5-TC-090-001-08](#pa5-tc-090-001-08) (A) | Keep: Access/inference intent; Refine: 3; Add: 1 |
| [092 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L57) | [PA5-TC-090-002-01](#pa5-tc-090-002-01) (R), [PA5-TC-090-002-04](#pa5-tc-090-002-04) (R) | Keep: Primary follow intent; Refine: 2; Add: 0 |
| [092 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L58) | [PA5-TC-090-002-02](#pa5-tc-090-002-02) (R), [PA5-TC-090-002-03](#pa5-tc-090-002-03) (R), [PA5-TC-090-003-09](#pa5-tc-090-003-09) (R) | Keep: Unfollow/refollow intent; Refine: 3; Add: 0 |
| [092 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L59) | [PA5-TC-090-002-01](#pa5-tc-090-002-01) (R), [PA5-TC-090-002-02](#pa5-tc-090-002-02) (R), [PA5-TC-090-002-07](#pa5-tc-090-002-07) (R), [PA5-TC-090-003-06](#pa5-tc-090-003-06) (R), [PA5-TC-090-003-07](#pa5-tc-090-003-07) (R) | Keep: Role and owner isolation intent; Refine: 5; Add: 0 |
| [092 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L60) | [PA5-TC-090-002-03](#pa5-tc-090-002-03) (R), [PA5-TC-090-003-01](#pa5-tc-090-003-01) (R), [PA5-TC-090-003-03](#pa5-tc-090-003-03) (R), [PA5-TC-090-003-06](#pa5-tc-090-003-06) (R), [PA5-TC-090-003-09](#pa5-tc-090-003-09) (R) | Keep: Own ordered list intent; Refine: 5; Add: 0 |
| [092 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L61) | [PA5-TC-090-002-05](#pa5-tc-090-002-05) (R), [PA5-TC-090-003-02](#pa5-tc-090-003-02) (R), [PA5-TC-090-003-04](#pa5-tc-090-003-04) (R), [PA5-TC-090-003-05](#pa5-tc-090-003-05) (R) | Keep: Hidden retention intent; Refine: 4; Add: 0 |
| [092 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L62) | [PA5-TC-090-002-06](#pa5-tc-090-002-06) (R), [PA5-TC-090-003-05](#pa5-tc-090-003-05) (R) | Keep: Hidden-owner removal intent; Refine: 2; Add: 0 |
| [092 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L63) | [PA5-TC-090-002-05](#pa5-tc-090-002-05) (R), [PA5-TC-090-002-06](#pa5-tc-090-002-06) (R), [PA5-TC-090-003-04](#pa5-tc-090-003-04) (R) | Keep: Unknown/deleted intent; Refine: 3; Add: 0 |
| [092 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L64) | [PA5-TC-090-002-10](#pa5-tc-090-002-10) (R), [PA5-TC-090-003-02](#pa5-tc-090-003-02) (R), [PA5-TC-090-003-07](#pa5-tc-090-003-07) (R), [PA5-TC-090-003-10](#pa5-tc-090-003-10) (R) | Keep: Empty versus error intent; Refine: 4; Add: 0 |
| [092 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L65) | [PA5-TC-090-002-09](#pa5-tc-090-002-09) (R), [PA5-TC-090-002-10](#pa5-tc-090-002-10) (R), [PA5-TC-090-003-10](#pa5-tc-090-003-10) (R) | Keep: Rejection/uncertainty intent; Refine: 3; Add: 0 |
| [092 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L66) | [PA5-TC-090-002-04](#pa5-tc-090-002-04) (R), [PA5-TC-090-002-09](#pa5-tc-090-002-09) (R) | Keep: Processing order intent; Refine: 2; Add: 0 |
| [092 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L67) | [PA5-TC-090-002-08](#pa5-tc-090-002-08) (R), [PA5-TC-090-003-08](#pa5-tc-090-003-08) (R) | Keep: Account/refresh races intent; Refine: 2; Add: 0 |
| [092 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L68) | [PA5-TC-090-001-02](#pa5-tc-090-001-02) (R), [PA5-TC-090-002-01](#pa5-tc-090-002-01) (R), [PA5-TC-090-002-08](#pa5-tc-090-002-08) (R), [PA5-TC-090-003-03](#pa5-tc-090-003-03) (R) | Keep: 091 composition intent; Refine: 4; Add: 0 |
| [092 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L69) | [PA5-TC-090-002-04](#pa5-tc-090-002-04) (R) | Keep: Count consistency gate intent (Conditional: accepted follower-count predicate still required); Refine: 1; Add: 0 |
| [092 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/092-follow-artist/quickstart.md#L70) | [PA5-TC-090-002-05](#pa5-tc-090-002-05) (R), [PA5-TC-090-002-07](#pa5-tc-090-002-07) (R), [PA5-TC-090-003-01](#pa5-tc-090-003-01) (R), [PA5-TC-090-003-06](#pa5-tc-090-003-06) (R), [PA5-TC-090-003-07](#pa5-tc-090-003-07) (R), [PA5-TC-090-003-08](#pa5-tc-090-003-08) (R) | Keep: Validation/security intent; Refine: 6; Add: 0 |
| [093 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L60) | [PA5-TC-090-004-01](#pa5-tc-090-004-01) (R), [PA5-TC-090-004-03](#pa5-tc-090-004-03) (R), [PA5-TC-090-004-04](#pa5-tc-090-004-04) (R), [PA5-TC-090-004-05](#pa5-tc-090-004-05) (R), [PA5-TC-090-004-06](#pa5-tc-090-004-06) (R), [PA5-TC-090-004-07](#pa5-tc-090-004-07) (R), [PA5-TC-090-005-08](#pa5-tc-090-005-08) (R), [PA5-TC-090-006-06](#pa5-tc-090-006-06) (R), [PA5-TC-090-007-06](#pa5-tc-090-007-06) (R), [PA5-TC-090-008-05](#pa5-tc-090-008-05) (R) | Keep: Studio access/ownership intent; Refine: 10; Add: 0 |
| [093 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L61) | [PA5-TC-090-004-01](#pa5-tc-090-004-01) (R), [PA5-TC-090-004-02](#pa5-tc-090-004-02) (R), [PA5-TC-090-004-05](#pa5-tc-090-004-05) (R), [PA5-TC-090-004-08](#pa5-tc-090-004-08) (R), [PA5-TC-090-004-09](#pa5-tc-090-004-09) (R), [PA5-TC-090-004-10](#pa5-tc-090-004-10) (R) | Keep: Complete catalog/statistics intent; Refine: 6; Add: 0 |
| [093 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L62) | [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-005-02](#pa5-tc-090-005-02) (R), [PA5-TC-090-005-03](#pa5-tc-090-005-03) (R), [PA5-TC-090-005-06](#pa5-tc-090-005-06) (R), [PA5-TC-090-005-07](#pa5-tc-090-005-07) (A), [PA5-TC-090-005-09](#pa5-tc-090-005-09) (R) | Keep: Real upload/publication intent; Refine: 5; Add: 1 |
| [093 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L63) | [PA5-TC-090-005-02](#pa5-tc-090-005-02) (R), [PA5-TC-090-005-03](#pa5-tc-090-005-03) (R), [PA5-TC-090-006-01](#pa5-tc-090-006-01) (R), [PA5-TC-090-006-02](#pa5-tc-090-006-02) (R), [PA5-TC-090-006-03](#pa5-tc-090-006-03) (R), [PA5-TC-090-006-04](#pa5-tc-090-006-04) (R), [PA5-TC-090-006-05](#pa5-tc-090-006-05) (R) | Keep: Metadata/duration intent; Refine: 7; Add: 0 |
| [093 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L64) | [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-005-03](#pa5-tc-090-005-03) (R), [PA5-TC-090-005-04](#pa5-tc-090-005-04) (R), [PA5-TC-090-005-05](#pa5-tc-090-005-05) (R), [PA5-TC-090-006-03](#pa5-tc-090-006-03) (R) | Keep: Binary policy intent; Refine: 5; Add: 0 |
| [093 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L65) | [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-005-06](#pa5-tc-090-005-06) (R), [PA5-TC-090-005-07](#pa5-tc-090-005-07) (A) | Keep: Rights intent; Refine: 2; Add: 1 |
| [093 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L66) | [PA5-TC-090-006-01](#pa5-tc-090-006-01) (R), [PA5-TC-090-006-02](#pa5-tc-090-006-02) (R), [PA5-TC-090-006-04](#pa5-tc-090-006-04) (R), [PA5-TC-090-006-06](#pa5-tc-090-006-06) (R) | Keep: No replacement/escalation intent; Refine: 4; Add: 0 |
| [093 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L67) | [PA5-TC-090-004-09](#pa5-tc-090-004-09) (R), [PA5-TC-090-007-01](#pa5-tc-090-007-01) (R), [PA5-TC-090-007-02](#pa5-tc-090-007-02) (R), [PA5-TC-090-007-03](#pa5-tc-090-007-03) (R), [PA5-TC-090-007-04](#pa5-tc-090-007-04) (R), [PA5-TC-090-007-05](#pa5-tc-090-007-05) (A), [PA5-TC-090-007-06](#pa5-tc-090-007-06) (R), [PA5-TC-090-007-07](#pa5-tc-090-007-07) (R), [PA5-TC-090-007-08](#pa5-tc-090-007-08) (R), [PA5-TC-090-007-09](#pa5-tc-090-007-09) (A) | Keep: Hide/restore intent; Refine: 8; Add: 2 |
| [093 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L68) | [PA5-TC-090-006-08](#pa5-tc-090-006-08) (R), [PA5-TC-090-007-08](#pa5-tc-090-007-08) (R), [PA5-TC-090-008-01](#pa5-tc-090-008-01) (R), [PA5-TC-090-008-02](#pa5-tc-090-008-02) (R), [PA5-TC-090-008-03](#pa5-tc-090-008-03) (R), [PA5-TC-090-008-04](#pa5-tc-090-008-04) (R), [PA5-TC-090-008-05](#pa5-tc-090-008-05) (R), [PA5-TC-090-008-06](#pa5-tc-090-008-06) (R), [PA5-TC-090-008-07](#pa5-tc-090-008-07) (R), [PA5-TC-090-008-08](#pa5-tc-090-008-08) (R), [PA5-TC-090-008-09](#pa5-tc-090-008-09) (R), [PA5-TC-090-008-10](#pa5-tc-090-008-10) (R) | Keep: Delete confirmation/lifecycle intent; Refine: 12; Add: 0 |
| [093 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L69) | [PA5-TC-090-001-04](#pa5-tc-090-001-04) (R), [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-007-02](#pa5-tc-090-007-02) (R), [PA5-TC-090-007-03](#pa5-tc-090-007-03) (R), [PA5-TC-090-008-04](#pa5-tc-090-008-04) (R) | Keep: Streaming/access intent; Refine: 5; Add: 0 |
| [093 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L70) | [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-005-02](#pa5-tc-090-005-02) (R), [PA5-TC-090-005-09](#pa5-tc-090-005-09) (R), [PA5-TC-090-005-10](#pa5-tc-090-005-10) (R), [PA5-TC-090-006-01](#pa5-tc-090-006-01) (R), [PA5-TC-090-006-02](#pa5-tc-090-006-02) (R), [PA5-TC-090-006-05](#pa5-tc-090-006-05) (R), [PA5-TC-090-006-08](#pa5-tc-090-006-08) (R), [PA5-TC-090-006-09](#pa5-tc-090-006-09) (A), [PA5-TC-090-006-10](#pa5-tc-090-006-10) (R), [PA5-TC-090-007-01](#pa5-tc-090-007-01) (R), [PA5-TC-090-007-05](#pa5-tc-090-007-05) (A), [PA5-TC-090-007-08](#pa5-tc-090-007-08) (R), [PA5-TC-090-007-09](#pa5-tc-090-007-09) (A), [PA5-TC-090-007-10](#pa5-tc-090-007-10) (R), [PA5-TC-090-008-01](#pa5-tc-090-008-01) (R), [PA5-TC-090-008-02](#pa5-tc-090-008-02) (R), [PA5-TC-090-008-06](#pa5-tc-090-008-06) (R), [PA5-TC-090-008-08](#pa5-tc-090-008-08) (R), [PA5-TC-090-008-09](#pa5-tc-090-008-09) (R), [PA5-TC-090-008-10](#pa5-tc-090-008-10) (R) | Keep: Upload consistency/retry intent; Refine: 18; Add: 3 |
| [093 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L71) | [PA5-TC-090-004-06](#pa5-tc-090-004-06) (R), [PA5-TC-090-004-07](#pa5-tc-090-004-07) (R), [PA5-TC-090-005-08](#pa5-tc-090-005-08) (R), [PA5-TC-090-006-06](#pa5-tc-090-006-06) (R), [PA5-TC-090-006-07](#pa5-tc-090-006-07) (R), [PA5-TC-090-006-08](#pa5-tc-090-006-08) (R), [PA5-TC-090-006-09](#pa5-tc-090-006-09) (A), [PA5-TC-090-007-06](#pa5-tc-090-007-06) (R), [PA5-TC-090-007-07](#pa5-tc-090-007-07) (R), [PA5-TC-090-008-05](#pa5-tc-090-008-05) (R), [PA5-TC-090-008-07](#pa5-tc-090-008-07) (R) | Keep: Auth/account/departure intent; Refine: 10; Add: 1 |
| [093 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L72) | [PA5-TC-090-005-09](#pa5-tc-090-005-09) (R), [PA5-TC-090-005-10](#pa5-tc-090-005-10) (R), [PA5-TC-090-006-09](#pa5-tc-090-006-09) (A), [PA5-TC-090-006-10](#pa5-tc-090-006-10) (R), [PA5-TC-090-007-09](#pa5-tc-090-007-09) (A), [PA5-TC-090-007-10](#pa5-tc-090-007-10) (R), [PA5-TC-090-008-06](#pa5-tc-090-008-06) (R), [PA5-TC-090-008-08](#pa5-tc-090-008-08) (R), [PA5-TC-090-008-10](#pa5-tc-090-008-10) (R) | Keep: Concurrency/moderation intent; Refine: 7; Add: 2 |
| [093 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L73) | [PA5-TC-090-004-08](#pa5-tc-090-004-08) (R), [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-007-01](#pa5-tc-090-007-01) (R), [PA5-TC-090-007-02](#pa5-tc-090-007-02) (R), [PA5-TC-090-007-03](#pa5-tc-090-007-03) (R), [PA5-TC-090-007-04](#pa5-tc-090-007-04) (R), [PA5-TC-090-007-05](#pa5-tc-090-007-05) (A), [PA5-TC-090-008-01](#pa5-tc-090-008-01) (R), [PA5-TC-090-008-03](#pa5-tc-090-008-03) (R), [PA5-TC-090-008-04](#pa5-tc-090-008-04) (R), [PA5-TC-090-008-09](#pa5-tc-090-008-09) (R) | Keep: Cross-feature consistency intent; Refine: 10; Add: 1 |
| [093 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L74) | [PA5-TC-090-004-03](#pa5-tc-090-004-03) (R), [PA5-TC-090-004-04](#pa5-tc-090-004-04) (R), [PA5-TC-090-004-05](#pa5-tc-090-004-05) (R), [PA5-TC-090-004-06](#pa5-tc-090-004-06) (R), [PA5-TC-090-004-09](#pa5-tc-090-004-09) (R), [PA5-TC-090-004-10](#pa5-tc-090-004-10) (R), [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-005-04](#pa5-tc-090-005-04) (R), [PA5-TC-090-005-05](#pa5-tc-090-005-05) (R), [PA5-TC-090-005-07](#pa5-tc-090-005-07) (A), [PA5-TC-090-005-08](#pa5-tc-090-005-08) (R), [PA5-TC-090-005-10](#pa5-tc-090-005-10) (R), [PA5-TC-090-006-04](#pa5-tc-090-006-04) (R), [PA5-TC-090-006-06](#pa5-tc-090-006-06) (R), [PA5-TC-090-006-07](#pa5-tc-090-006-07) (R), [PA5-TC-090-006-10](#pa5-tc-090-006-10) (R), [PA5-TC-090-007-06](#pa5-tc-090-007-06) (R), [PA5-TC-090-007-10](#pa5-tc-090-007-10) (R), [PA5-TC-090-008-05](#pa5-tc-090-008-05) (R) | Keep: Security/error contract intent; Refine: 18; Add: 1 |
| [093 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/090-artist-profile-studio/093-artist-track-management/quickstart.md#L75) | [PA5-TC-090-004-02](#pa5-tc-090-004-02) (R), [PA5-TC-090-004-08](#pa5-tc-090-004-08) (R), [PA5-TC-090-004-10](#pa5-tc-090-004-10) (R), [PA5-TC-090-005-01](#pa5-tc-090-005-01) (R), [PA5-TC-090-005-09](#pa5-tc-090-005-09) (R), [PA5-TC-090-006-01](#pa5-tc-090-006-01) (R) | Keep: Timing/accessibility intent (Keep accessibility/timing intent; replace older binary 500 ms assertion with accepted split); Refine: 6; Add: 0 |
| [111 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L60) | [PA5-TC-110-001-01](#pa5-tc-110-001-01) (R), [PA5-TC-110-001-07](#pa5-tc-110-001-07) (R), [PA5-TC-110-001-08](#pa5-tc-110-001-08) (R), [PA5-TC-110-002-06](#pa5-tc-110-002-06) (R), [PA5-TC-110-002-07](#pa5-tc-110-002-07) (R), [PA5-TC-110-003-06](#pa5-tc-110-003-06) (R), [PA5-TC-110-003-07](#pa5-tc-110-003-07) (R), [PA5-TC-110-004-07](#pa5-tc-110-004-07) (R) | Keep: Admin directory intent; Refine: 8; Add: 0 |
| [111 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L61) | [PA5-TC-110-001-01](#pa5-tc-110-001-01) (R), [PA5-TC-110-001-02](#pa5-tc-110-001-02) (R), [PA5-TC-110-001-03](#pa5-tc-110-001-03) (R), [PA5-TC-110-001-04](#pa5-tc-110-001-04) (R), [PA5-TC-110-001-05](#pa5-tc-110-001-05) (R), [PA5-TC-110-001-06](#pa5-tc-110-001-06) (R), [PA5-TC-110-001-09](#pa5-tc-110-001-09) (A) | Keep: Exact filters intent; Refine: 6; Add: 1 |
| [111 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L62) | [PA5-TC-110-001-06](#pa5-tc-110-001-06) (R), [PA5-TC-110-001-09](#pa5-tc-110-001-09) (A) | Keep: Order/page/races intent; Refine: 1; Add: 1 |
| [111 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L63) | [PA5-TC-110-002-01](#pa5-tc-110-002-01) (R), [PA5-TC-110-002-02](#pa5-tc-110-002-02) (R), [PA5-TC-110-002-05](#pa5-tc-110-002-05) (R) | Keep: Custom/default ban intent; Refine: 3; Add: 0 |
| [111 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L64) | [PA5-TC-110-002-01](#pa5-tc-110-002-01) (R), [PA5-TC-110-002-02](#pa5-tc-110-002-02) (R), [PA5-TC-110-002-06](#pa5-tc-110-002-06) (R), [PA5-TC-110-002-08](#pa5-tc-110-002-08) (R), [PA5-TC-110-002-09](#pa5-tc-110-002-09) (R), [PA5-TC-110-003-08](#pa5-tc-110-003-08) (A) | Keep: Target protection intent; Refine: 5; Add: 1 |
| [111 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L65) | [PA5-TC-110-003-01](#pa5-tc-110-003-01) (R), [PA5-TC-110-003-02](#pa5-tc-110-003-02) (R), [PA5-TC-110-003-04](#pa5-tc-110-003-04) (R), [PA5-TC-110-003-05](#pa5-tc-110-003-05) (R), [PA5-TC-110-003-06](#pa5-tc-110-003-06) (R), [PA5-TC-110-003-08](#pa5-tc-110-003-08) (A), [PA5-TC-110-003-09](#pa5-tc-110-003-09) (R), [PA5-TC-110-003-10](#pa5-tc-110-003-10) (R) | Keep: Unban/duplicates intent; Refine: 7; Add: 1 |
| [111 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L66) | [PA5-TC-110-002-01](#pa5-tc-110-002-01) (R), [PA5-TC-110-002-03](#pa5-tc-110-002-03) (R), [PA5-TC-110-002-04](#pa5-tc-110-002-04) (R), [PA5-TC-110-003-02](#pa5-tc-110-003-02) (R), [PA5-TC-110-003-03](#pa5-tc-110-003-03) (R) | Keep: All login paths intent; Refine: 5; Add: 0 |
| [111 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L67) | [PA5-TC-110-002-04](#pa5-tc-110-002-04) (R), [PA5-TC-110-003-01](#pa5-tc-110-003-01) (R), [PA5-TC-110-003-02](#pa5-tc-110-003-02) (R), [PA5-TC-110-003-03](#pa5-tc-110-003-03) (R) | Keep: Old-session revival intent; Refine: 4; Add: 0 |
| [111 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L68) | [PA5-TC-110-004-01](#pa5-tc-110-004-01) (R), [PA5-TC-110-004-02](#pa5-tc-110-004-02) (R), [PA5-TC-110-004-03](#pa5-tc-110-004-03) (R), [PA5-TC-110-004-04](#pa5-tc-110-004-04) (R), [PA5-TC-110-004-05](#pa5-tc-110-004-05) (A), [PA5-TC-110-004-06](#pa5-tc-110-004-06) (R), [PA5-TC-110-004-07](#pa5-tc-110-004-07) (R), [PA5-TC-110-004-08](#pa5-tc-110-004-08) (R), [PA5-TC-110-004-09](#pa5-tc-110-004-09) (A), [PA5-TC-110-004-10](#pa5-tc-110-004-10) (A) | Keep: Role changes intent (Conditional: approved role-transition matrix and implementation required); Refine: 7; Add: 3 |
| [111 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L69) | [PA5-TC-110-001-08](#pa5-tc-110-001-08) (R), [PA5-TC-110-002-04](#pa5-tc-110-002-04) (R), [PA5-TC-110-002-07](#pa5-tc-110-002-07) (R), [PA5-TC-110-002-10](#pa5-tc-110-002-10) (R), [PA5-TC-110-003-07](#pa5-tc-110-003-07) (R), [PA5-TC-110-003-10](#pa5-tc-110-003-10) (R), [PA5-TC-110-004-01](#pa5-tc-110-004-01) (R), [PA5-TC-110-004-02](#pa5-tc-110-004-02) (R), [PA5-TC-110-004-03](#pa5-tc-110-004-03) (R), [PA5-TC-110-004-04](#pa5-tc-110-004-04) (R), [PA5-TC-110-004-08](#pa5-tc-110-004-08) (R), [PA5-TC-110-004-10](#pa5-tc-110-004-10) (A) | Keep: Actor/session races intent; Refine: 11; Add: 1 |
| [111 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L70) | [PA5-TC-110-002-05](#pa5-tc-110-002-05) (R), [PA5-TC-110-002-10](#pa5-tc-110-002-10) (R), [PA5-TC-110-003-03](#pa5-tc-110-003-03) (R), [PA5-TC-110-003-04](#pa5-tc-110-003-04) (R), [PA5-TC-110-004-08](#pa5-tc-110-004-08) (R) | Keep: Concurrent mutations intent; Refine: 5; Add: 0 |
| [111 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L71) | [PA5-TC-110-001-08](#pa5-tc-110-001-08) (R), [PA5-TC-110-001-09](#pa5-tc-110-001-09) (A), [PA5-TC-110-001-10](#pa5-tc-110-001-10) (R), [PA5-TC-110-002-07](#pa5-tc-110-002-07) (R), [PA5-TC-110-002-09](#pa5-tc-110-002-09) (R), [PA5-TC-110-002-10](#pa5-tc-110-002-10) (R), [PA5-TC-110-003-07](#pa5-tc-110-003-07) (R), [PA5-TC-110-003-09](#pa5-tc-110-003-09) (R), [PA5-TC-110-003-10](#pa5-tc-110-003-10) (R), [PA5-TC-110-004-05](#pa5-tc-110-004-05) (A), [PA5-TC-110-004-09](#pa5-tc-110-004-09) (A), [PA5-TC-110-004-10](#pa5-tc-110-004-10) (A) | Keep: Failure/uncertainty intent; Refine: 8; Add: 4 |
| [111 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L72) | [PA5-TC-110-001-01](#pa5-tc-110-001-01) (R), [PA5-TC-110-001-03](#pa5-tc-110-001-03) (R), [PA5-TC-110-001-04](#pa5-tc-110-001-04) (R), [PA5-TC-110-001-07](#pa5-tc-110-001-07) (R), [PA5-TC-110-002-01](#pa5-tc-110-002-01) (R), [PA5-TC-110-002-03](#pa5-tc-110-002-03) (R), [PA5-TC-110-002-06](#pa5-tc-110-002-06) (R), [PA5-TC-110-002-08](#pa5-tc-110-002-08) (R), [PA5-TC-110-003-05](#pa5-tc-110-003-05) (R), [PA5-TC-110-003-08](#pa5-tc-110-003-08) (A), [PA5-TC-110-004-03](#pa5-tc-110-004-03) (R), [PA5-TC-110-004-06](#pa5-tc-110-004-06) (R), [PA5-TC-110-004-07](#pa5-tc-110-004-07) (R) | Keep: Boundary/privacy intent; Refine: 12; Add: 1 |
| [111 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L73) | [PA5-TC-110-001-03](#pa5-tc-110-001-03) (R) | Keep: Authoritative peer source intent; Refine: 1; Add: 0 |
| [111 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/111-user-management/quickstart.md#L74) | [PA5-TC-110-001-05](#pa5-tc-110-001-05) (R), [PA5-TC-110-001-06](#pa5-tc-110-001-06) (R), [PA5-TC-110-001-10](#pa5-tc-110-001-10) (R) | Keep: Browser/accessibility/query evidence intent; Refine: 3; Add: 0 |
| [112 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L60) | [PA5-TC-110-005-01](#pa5-tc-110-005-01) (R), [PA5-TC-110-005-08](#pa5-tc-110-005-08) (R) | Keep: Current Admin boundary intent; Refine: 2; Add: 0 |
| [112 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L61) | [PA5-TC-110-005-01](#pa5-tc-110-005-01) (R) | Keep: Review projections intent; Refine: 1; Add: 0 |
| [112 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L62) | [PA5-TC-110-005-01](#pa5-tc-110-005-01) (R) | Keep: Rights read-only intent; Refine: 1; Add: 0 |
| [112 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L63) | [PA5-TC-110-005-01](#pa5-tc-110-005-01) (R) | Keep: Exact list semantics intent; Refine: 1; Add: 0 |
| [112 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L64) | [PA5-TC-110-005-02](#pa5-tc-110-005-02) (R), [PA5-TC-110-005-07](#pa5-tc-110-005-07) (R) | Keep: Restrict and reason intent; Refine: 2; Add: 0 |
| [112 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L65) | [PA5-TC-110-005-02](#pa5-tc-110-005-02) (R), [PA5-TC-110-005-05](#pa5-tc-110-005-05) (R), [PA5-TC-110-005-06](#pa5-tc-110-005-06) (R), [PA5-TC-110-005-07](#pa5-tc-110-005-07) (R), [PA5-TC-110-005-10](#pa5-tc-110-005-10) (R) | Keep: Duplicates and restore intent; Refine: 5; Add: 0 |
| [112 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L66) | [PA5-TC-110-005-02](#pa5-tc-110-005-02) (R), [PA5-TC-110-005-03](#pa5-tc-110-005-03) (R), [PA5-TC-110-005-05](#pa5-tc-110-005-05) (R), [PA5-TC-110-005-09](#pa5-tc-110-005-09) (R) | Keep: Source-aligned direct removal intent; Refine: 4; Add: 0 |
| [112 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L67) | [PA5-TC-110-005-09](#pa5-tc-110-005-09) (R) | Keep: Terminal delete intent (Refine superseded positive terminal delete to forbidden Admin DELETE under PA4-D06); Refine: 1; Add: 0 |
| [112 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L68) | [PA5-TC-090-004-09](#pa5-tc-090-004-09) (R), [PA5-TC-110-005-06](#pa5-tc-110-005-06) (R), [PA5-TC-110-005-08](#pa5-tc-110-005-08) (R) | Keep: Owner restricted Studio intent; Refine: 3; Add: 0 |
| [112 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L69) | [PA5-TC-110-005-03](#pa5-tc-110-005-03) (R), [PA5-TC-110-005-04](#pa5-tc-110-005-04) (R), [PA5-TC-110-005-05](#pa5-tc-110-005-05) (R), [PA5-TC-110-005-06](#pa5-tc-110-005-06) (R) | Keep: Public catalog exclusion intent; Refine: 4; Add: 0 |
| [112 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L70) | [PA5-TC-110-005-03](#pa5-tc-110-005-03) (R), [PA5-TC-110-005-04](#pa5-tc-110-005-04) (R), [PA5-TC-110-005-05](#pa5-tc-110-005-05) (R) | Keep: Playback/queue/direct access intent; Refine: 3; Add: 0 |
| [112 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L71) | [PA5-TC-110-005-03](#pa5-tc-110-005-03) (R), [PA5-TC-110-005-05](#pa5-tc-110-005-05) (R) | Keep: Historical/audit continuity intent; Refine: 2; Add: 0 |
| [112 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L72) | [PA5-TC-110-005-07](#pa5-tc-110-005-07) (R), [PA5-TC-110-005-10](#pa5-tc-110-005-10) (R) | Keep: Successful system order intent; Refine: 2; Add: 0 |
| [112 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L73) | [PA5-TC-110-005-09](#pa5-tc-110-005-09) (R), [PA5-TC-110-005-10](#pa5-tc-110-005-10) (R) | Keep: Failure/uncertainty intent; Refine: 2; Add: 0 |
| [112 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L74) | [PA5-TC-110-005-08](#pa5-tc-110-005-08) (R), [PA5-TC-110-005-09](#pa5-tc-110-005-09) (R), [PA5-TC-110-005-10](#pa5-tc-110-005-10) (R) | Keep: Actor/role/session races intent; Refine: 3; Add: 0 |
| [112 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L75) | [PA5-TC-110-005-01](#pa5-tc-110-005-01) (R), [PA5-TC-110-006-01](#pa5-tc-110-006-01) (R), [PA5-TC-110-006-04](#pa5-tc-110-006-04) (A) | Keep: Scope and cross-feature boundaries intent (Keep scope exclusion; separate conditional comment moderation/System cases do not imply implementation); Refine: 2; Add: 1 |
| [112 V17](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/112-content-moderation/quickstart.md#L76) | [PA5-TC-110-005-01](#pa5-tc-110-005-01) (R) | Keep: Browser/accessibility/query evidence intent; Refine: 1; Add: 0 |
| [113 V01](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L67) | [PA5-TC-110-007-01](#pa5-tc-110-007-01) (R), [PA5-TC-110-007-08](#pa5-tc-110-007-08) (R), [PA5-TC-110-007-09](#pa5-tc-110-007-09) (R) | Keep: Backend current Admin boundary intent; Refine: 3; Add: 0 |
| [113 V02](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L68) | [PA5-TC-110-007-01](#pa5-tc-110-007-01) (R), [PA5-TC-110-007-02](#pa5-tc-110-007-02) (R), [PA5-TC-110-007-03](#pa5-tc-110-007-03) (R), [PA5-TC-110-007-05](#pa5-tc-110-007-05) (R) | Keep: Accepted overview scope intent; Refine: 4; Add: 0 |
| [113 V03](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L69) | [PA5-TC-110-001-03](#pa5-tc-110-001-03) (R), [PA5-TC-110-002-01](#pa5-tc-110-002-01) (R), [PA5-TC-110-007-01](#pa5-tc-110-007-01) (R) | Keep: Current account count intent; Refine: 3; Add: 0 |
| [113 V04](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L70) | [PA5-TC-110-001-03](#pa5-tc-110-001-03) (R), [PA5-TC-110-007-02](#pa5-tc-110-007-02) (R) | Keep: Artist and account hints intent; Refine: 2; Add: 0 |
| [113 V05](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L71) | [PA5-TC-110-007-04](#pa5-tc-110-007-04) (R), [PA5-TC-110-007-05](#pa5-tc-110-007-05) (R) | Keep: Catalog inventory and hidden/removed hint intent (Conditional: Tracks inventory formula and hint scope not approved); Refine: 2; Add: 0 |
| [113 V06](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L72) | [PA5-TC-110-007-03](#pa5-tc-110-007-03) (R), [PA5-TC-110-007-06](#pa5-tc-110-007-06) (R), [PA5-TC-110-007-10](#pa5-tc-110-007-10) (R) | Keep: Valid play authority/duplicates intent; Refine: 3; Add: 0 |
| [113 V07](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L73) | [PA5-TC-110-007-03](#pa5-tc-110-007-03) (R), [PA5-TC-110-007-06](#pa5-tc-110-007-06) (R), [PA5-TC-110-007-10](#pa5-tc-110-007-10) (R) | Keep: Historical lifecycle intent; Refine: 3; Add: 0 |
| [113 V08](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L74) | [PA5-TC-110-007-04](#pa5-tc-110-007-04) (R), [PA5-TC-110-007-07](#pa5-tc-110-007-07) (R) | Keep: Zero/empty/unavailable intent; Refine: 2; Add: 0 |
| [113 V09](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L75) | [PA5-TC-110-007-04](#pa5-tc-110-007-04) (R), [PA5-TC-110-007-07](#pa5-tc-110-007-07) (R) | Keep: Partial and failed refresh intent; Refine: 2; Add: 0 |
| [113 V10](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L76) | [PA5-TC-110-007-06](#pa5-tc-110-007-06) (R), [PA5-TC-110-007-10](#pa5-tc-110-007-10) (R) | Keep: Freshness/timestamps/ordering intent; Refine: 2; Add: 0 |
| [113 V11](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L77) | [PA5-TC-110-007-09](#pa5-tc-110-007-09) (R) | Keep: Session/account races intent; Refine: 1; Add: 0 |
| [113 V12](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L78) | [PA5-TC-110-007-01](#pa5-tc-110-007-01) (R), [PA5-TC-110-007-02](#pa5-tc-110-007-02) (R), [PA5-TC-110-007-07](#pa5-tc-110-007-07) (R), [PA5-TC-110-007-08](#pa5-tc-110-007-08) (R), [PA5-TC-110-007-09](#pa5-tc-110-007-09) (R) | Keep: Privacy/security projection intent; Refine: 5; Add: 0 |
| [113 V13](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L79) | [PA5-TC-110-007-01](#pa5-tc-110-007-01) (R), [PA5-TC-110-007-03](#pa5-tc-110-007-03) (R), [PA5-TC-110-007-06](#pa5-tc-110-007-06) (R), [PA5-TC-110-007-10](#pa5-tc-110-007-10) (R) | Keep: Completeness/performance/precision intent; Refine: 4; Add: 0 |
| [113 V14](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L80) | [PA5-TC-110-007-06](#pa5-tc-110-007-06) (R), [PA5-TC-110-007-08](#pa5-tc-110-007-08) (R), [PA5-TC-110-008-01](#pa5-tc-110-008-01) (R), [PA5-TC-110-008-05](#pa5-tc-110-008-05) (R) | Keep: Read-only and cross-feature scope intent; Refine: 4; Add: 0 |
| [113 V15](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L81) | [PA5-TC-110-008-01](#pa5-tc-110-008-01) (R), [PA5-TC-110-008-02](#pa5-tc-110-008-02) (R), [PA5-TC-110-008-03](#pa5-tc-110-008-03) (R), [PA5-TC-110-008-04](#pa5-tc-110-008-04) (R), [PA5-TC-110-008-05](#pa5-tc-110-008-05) (R), [PA5-TC-110-008-06](#pa5-tc-110-008-06) (R), [PA5-TC-110-008-07](#pa5-tc-110-008-07) (R), [PA5-TC-110-008-08](#pa5-tc-110-008-08) (R), [PA5-TC-110-008-09](#pa5-tc-110-008-09) (R), [PA5-TC-110-008-10](#pa5-tc-110-008-10) (A) | Keep: Conditional System acceptance intent (Conditional: approved AI/reset scope and disposable sandbox required); Refine: 9; Add: 1 |
| [113 V16](https://github.com/lecongminhnhut/AuraTune_G10/blob/6dd50cf69abe11fc8997e07fe1e8b1168328ddb9/specs/110-admin-functions/113-platform-statistics/quickstart.md#L82) | [PA5-TC-110-007-10](#pa5-tc-110-007-10) (R) | Keep: Responsive/accessibility and peer integration intent; Refine: 1; Add: 0 |

## Appendix B — Design review and readiness record

Initial review: [Đăng’s initial review, 30 Dec 2026](https://github.com/lecongminhnhut/AuraTune_G10/pull/146#pullrequestreview-6556830727) confirmed structural coverage and requested three changes before merge: the PA5-17 AI log, the accepted 093 SC-002 timing split, and D6 attribution/whitespace. The initial fixes were submitted in commits `1663285` and `b1c8734`. [Đăng’s re-review, 30 Dec 2026](https://github.com/lecongminhnhut/AuraTune_G10/pull/146#pullrequestreview-6557152786) identified the mode wording of PA5-TC-090-006-02, outdated quickstart, AI model/version attribution, AI-log links, Appendix A dispositions and open closure gates. This follow-up addresses the document changes while preserving the open approvals. AI log: [design/delivery](../../../ai-log/AI_log_4.md#pa5-17-ai-design-delivery), [first review revision](../../../ai-log/AI_log_4.md#pa5-17-ai-review-revision), and [second review revision](../../../ai-log/AI_log_4.md#pa5-17-ai-re-review-revision).

Owner self-review: Hoàng reported on 30 Dec 2026 that he personally read/reviewed the preceding document revision and had not directly edited the file. The current follow-up still needs his verification; Edited by remains blank unless he actually edits it. Reviewer approval dates and links must be recorded only when Đăng approves each UC. Neither review comment is approval. PA5-13 remains pending Nhựt approval; 31 design-blocked cases retain §2 gates. SCRUM-230 remains In Review.

| UC | Count | Reviewer | Approval status | Approval date (ICT) | Approval link |
| --- | ---: | --- | --- | --- | --- |
| UC-090-001 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-090-002 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-090-003 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-090-004 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-090-005 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-090-006 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-090-007 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-090-008 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-001 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-002 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-003 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-004 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-005 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-006 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-007 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |
| UC-110-008 | 10 | Nguyễn Khánh Đăng | Pending — final per-UC approval not recorded | — | — |

### Structural validation (design only)

- 160 unique case IDs; exact set equality with official index and supplied local plan; 10 per UC, 80 per group, 80 per wave.
- 160/160 complete case records with three step/expected-result pairs each (480 pairs); all 88 distinct V groups referenced with exact pinned quickstart line links.
- Original mode distribution preserved (76 real test service, 1 real external, 41 Fixture, 11 Fallback, 31 pending).
- 0 actual case runs; no observed Pass/Fail, no reviewer approval, no environment-readiness certification.
- Review action: Đăng re-reviews the addressed findings and records individual UC decisions with date/link; Nhựt approves PA5-13 and outstanding policy scope as applicable; Hoàng verifies the current revision and fixture availability. Record human edits only after they occur.
