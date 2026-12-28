# Weekly Report – Sprint 4 (PA4)

**AuraTune · Group 10 · 9–22 November 2026 (UTC+7)**  
**Performed by:** Thái Hoàng (meeting secretary) · **Reviewed by:** pending team review · **Edited by:** ChatGPT-assisted retrospective correction for Thái Hoàng

> Correction compiled 27 December 2026 from the submitted PA4 package, Git, Jira, Section E evidence and secretary recollection. Hoàng confirms regular Sunday meetings, all five members attending meetings held and presentation of the PA4 scope; the Playlist demonstration was not shown in the review. The team accepted the overall handoff with Playlist demo to follow. Exact dates, individual presentations, blockers and per-item acceptance remain unrecorded.

## 1. Sprint overview

| Item | Basis |
|---|---|
| Sprint and PA | SCRUM Sprint 4 / PA4; Project Plan §2.4.4: 9–22 Nov. Submitted Jira backlog displays 10–27 Nov. Preserve both date conventions. |
| Goal | Revise model/specs from PA3 feedback, produce C4 Levels 1–3 and deployment diagram, implement two additional end-to-end groups with tests/demo, prepare reports and package. |
| Team | Lê Công Minh Nhựt, Mai Đăng Khoa, Nguyễn Khánh Đăng, Thái Hoàng, Nguyễn Thanh Huy. |
| Meeting rhythm | Sunday Discord checkpoint (09:00 scheduled); no precise dates or extra Sundays are assumed. |
| Scope | Section E evidence names G040 Music Player (Huy) and G060 Playlist Management (Khoa), in addition to PA3's G120. The initial Jira task SCRUM-216 names G010 Authentication instead of G040; selection date/change not confirmed. |
| Submission | Hoàng confirms the PA4 archive was submitted; no TA grade yet. No claim that the submission was accepted by the TA. |

## 2. Sprint Planning – 9 November baseline

Project Plan D-21–D-28 describes the baseline responsibilities; the 12 live Jira items are listed in §5. The documented later Section E group selection supersedes the initial candidate scope for reporting; the date and decision details remain unverified.

| Owner | Planned work and responsibility |
|---|---|
| Nhựt | D-22 change log, D-23 technology stack/C4 L1; lead architecture and coordinate selected groups. |
| Khoa | Revise G010/G060/G070; G060 Playlist end-to-end; architecture input. |
| Đăng | Revise Search/Album; D-24 container/deployment tasks in Jira; database integration. |
| Hoàng | Revise G090/G110; cloud media storage; Jira SCRUM-211 C4 backend components, SCRUM-214 entrypoint fixes; D-28 reports, evidence and package. |
| Huy | Home/Player/Queue revisions, G040 Player; Jira SCRUM-210 frontend components and SCRUM-215 test configuration. |

**Exit criteria:** updated use cases and Changes.md; architecture/diagram artifacts consistent with implementation; two extra groups with end-to-end source, Spec Kit, tests and demo; AI and Weekly Report evidence. BLD-03 all-12-group scope is only a proposed target, not PA4's formal requirement.

## 3. Scrum checkpoints and review progress

### Week 1 · 9–15 November (scheduled Sunday 15 November)

Attendance: secretary recalls five members attended meetings held; exact time and occurrence of this scheduled checkpoint are not independently verified. The following progress is supported by PR merge dates.

| Member | Progress evidence / next action |
|---|---|
| Nhựt | G120 assistance and G100 recommendations [#58](https://github.com/lecongminhnhut/AuraTune_G10/pull/58), [#60](https://github.com/lecongminhnhut/AuraTune_G10/pull/60); do not count G120 as one of two extra groups. |
| Khoa | Playlist and history task breakdown [#53](https://github.com/lecongminhnhut/AuraTune_G10/pull/53), [#54](https://github.com/lecongminhnhut/AuraTune_G10/pull/54); integrate and read back playlist persistence. |
| Đăng | Album tasks and implementation [#55](https://github.com/lecongminhnhut/AuraTune_G10/pull/55), [#63](https://github.com/lecongminhnhut/AuraTune_G10/pull/63); continue Search and architecture. |
| Hoàng | Admin and Artist/Studio plans/tasks [#56](https://github.com/lecongminhnhut/AuraTune_G10/pull/56), [#59](https://github.com/lecongminhnhut/AuraTune_G10/pull/59); integrate media storage and 090. |
| Huy | Core playback and Range streaming [#57](https://github.com/lecongminhnhut/AuraTune_G10/pull/57); connect listening history and verify backend session. |

**Issues / carry-forward:** the later Section E evidence documents backend startup/router mounting, DB schema mismatches and frontend Firebase test configuration issues. Their occurrence in the meeting is not confirmed; use the evidence to plan integration and regression.

### Week 2 · 16–22 November (scheduled Sunday 22 November)

Attendance: five members at meetings held according to the secretary. The final review included PA4 work, but Playlist was not demonstrated at the meeting. The actual review time is unconfirmed.

| Date / evidence | Progress and follow-up |
|---|---|
| 19–20 Nov | Playlist [#62](https://github.com/lecongminhnhut/AuraTune_G10/pull/62), 090/cloud storage [#64](https://github.com/lecongminhnhut/AuraTune_G10/pull/64) / [#65](https://github.com/lecongminhnhut/AuraTune_G10/pull/65), revised UCs [#66](https://github.com/lecongminhnhut/AuraTune_G10/pull/66), Search [#67](https://github.com/lecongminhnhut/AuraTune_G10/pull/67) merged. |
| 21–22 Nov | Architecture context/stack [#69](https://github.com/lecongminhnhut/AuraTune_G10/pull/69), L2/L3 [#70](https://github.com/lecongminhnhut/AuraTune_G10/pull/70) merged. Sprint-end main: ff7e660. |
| 22 Nov evening | Deployment evidence on pa4_A (a0aa715 / 0511228); live tests and Section E evidence on pa4_E (ea73708). These establish end-of-day branch progress, not proof of the scheduled morning demo. |
| 25 Nov (after planned window) | [PR #72](https://github.com/lecongminhnhut/AuraTune_G10/pull/72) merged G040/G060 full-stack acceptance changes; do not backdate the merge to 22 Nov. |

**Remaining:** reproduce tests with clean build and Supabase configuration; complete Playlist demonstration, unresolved collaboration, failure scenarios and lyrics verification. These originate from evidence/secretary confirmation, not reconstructed individual blocker minutes.

## 4. Sprint Review – closing handoff

The secretary confirms PA4 was presented and the team accepted the overall handoff; Playlist was not demoed at the meeting and requires presentation follow-up. Individual acceptance decisions are not recorded. The evidence below describes the original archive and dated branch evidence, not an unverified acceptance score.

| Deliverable / owner | Evidence-based status |
|---|---|
| D-21/D-22 – feature owners / Nhựt | UC Model MD/PDF and 84 UC specification MD/PDF pairs present. Model text mentions 86 distinct UC IDs (two 080 references have no matching spec; verify intended model scope). Changes.md/PDF present. 060/070 local image paths resolve in the PA4 archive; rendering of the final integrated ZIP is a separate check. |
| D-23–D-25 – architecture owners | `docs/design/architecture/system-architecture.md/.pdf` includes technology stack, C4 L1, L2 and representative L3 frontend/backend diagrams; PRs #69–70 integrated by 22 Nov. |
| D-26 – Nhựt/Đăng | The submitted architecture contains deployment section and diagram (11); evidence existed on a branch on 22 Nov. No claim it was on main at the scheduled review. |
| D-27 – Huy (040), Khoa (060) | Player/Playlist implementation and evidence in [Section E record](https://github.com/lecongminhnhut/AuraTune_G10/blob/ea73708432f7e0cbb8c558201c775644d4a08831/docs/test/PA4_Section_E_evidence.md); G040 presented, G060 demo not shown at the review. PR #72 merged 25 Nov. Demo document in archive names [PA4 video](https://youtu.be/2GJPHYsGwzs); video scenes not independently replayed. |
| D-28 – Hoàng | Original Weekly Report Markdown/PDF, Sprint 4 Jira screenshot, Git log, 5 AI log files and demo doc in submitted archive. Exact meeting minutes and individual review sign-off incomplete; this correction preserves evidence. |

**Reported technical verification (22 Nov, pa4_E):** backend 251 pass / 5 skipped of 256 with AI service off; AI 24/24; targeted backend 37/37; frontend 89/101 (12 Firebase configuration failures under Node); frontend Vite build passed. Evidence records history read-back after restart, persisted playlist order and AI-generated playlist saved; collaboration with two accounts, failure cases and lyrics integration remain open. These are the author's reported runs, not new tests or proof of live presentation.

**Open item confirmed by Hoàng:** Khoa (G060 owner), with Huy (Section E integration), should demonstrate Playlist end-to-end: create, manage songs/order and verify persistence, recording the actual demo and review decision. No formal G060 demo acceptance is claimed. PA4 has not been graded; do not label any post-submission finding as TA feedback.

## 5. Jira evidence and reconciliation

Current read-only Jira query (27 Dec) returns 12 Sprint 4 items, all "To do 1" with no recorded resolution date. The submitted screenshot also displays the 12-item backlog and planned dates 10–27 Nov; it is not a closing-status or attendance record. Git/archived artifacts already show work, so the Jira tracking state must not be equated with actual delivery.

| Jira item (current) | Owner / assignment |
|---|---|
| [SCRUM-206](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-206) | Đăng – D-21 revised UC model/specs |
| [SCRUM-207](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-207) | Nhựt – D-22 changes log |
| [SCRUM-208](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-208) | Nhựt – D-23 stack/C4 L1 |
| [SCRUM-209](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-209) | Đăng – D-24 container |
| [SCRUM-210](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-210) | Huy – D-25a frontend components |
| [SCRUM-211](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-211) | Hoàng – D-25b backend components |
| [SCRUM-212](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-212) | Đăng – D-26 deployment |
| [SCRUM-213](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-213) | Nhựt – D-27a select two groups |
| [SCRUM-214](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-214) | Hoàng – D-27b backend entrypoint/routes |
| [SCRUM-215](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-215) | Huy – D-27c frontend test config |
| [SCRUM-216](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-216) | Khoa – D-27d G010 Auth candidate (differs from final G040 selection) |
| [SCRUM-217](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-217) | Khoa – D-27e G060 Playlist |

The current CSV retains exact titles, assignees, due dates and status. Reconcile the selected-group discrepancy and board tracking with the team; this report does not change Jira.

## 6. Git activity, handover and confirmation

From submitted `docs/submission/git-log.txt`: 45 non-merge commits reachable from reported sprint-end main ff7e660, plus 20 first-parent PR merges (9–22 Nov, committer timestamps UTC+7). The log is copied unchanged to the evidence folder. This is a reported historical count, not a measure of productivity.

| Member | Non-merge commits in submitted log |
|---|---:|
| Nhựt | 17 |
| Khoa | 5 |
| Đăng | 14 |
| Hoàng | 6 |
| Huy | 3 |
| Total | 45 |

- Confirm actual dates/times and omitted Sundays, detailed blocker decisions and individual delivery acceptance only if minutes or participants can supply them.
- Huy/Khoa: confirm Playlist demonstration and test evidence; group leadership reconcile G010/G040 candidate discrepancy and current Jira tracking.
- For PA5, build the integrated ZIP at an agreed source SHA, extract afresh, validate weekly/UC/architecture PDFs, prototype visibility and build; report unresolved items separately.

**Source register:** original PA4 archive (`docs/weekly-reports/Weekly_Report.md/.pdf`, Jira screenshot, `docs/requirements/`, `docs/Changes.md/.pdf`, `docs/design/architecture/`, `docs/submission/demo.md` and Git log, `docs/ai-log/`); [Project Plan](https://github.com/lecongminhnhut/AuraTune_G10/blob/d4f20bc4eb3d7dfba2a6330697892c295bc5f14b/docs/proposal/project_plan.md) §2.4.4 and BLD-03; verified GitHub PRs and Section E branch record; current Jira query dated 27 Dec; secretary's retrospective confirmation. Original submitted archive and Jira were not modified.

Evidence: `evidence/sprint-4/jira-sprint4-2026-12-27.csv`, `evidence/sprint-4/git-log-sprint-4.txt`, and original screenshot below. Review remains pending.

## Appendix – Submitted Sprint 4 Jira screenshot

### J1 · Backlog and assignments (original PA4 package; capture date unverified)

![Original Sprint 4 backlog screenshot, board dates 10–27 November and 12 work items](evidence/sprint-4/jira-sprint-4-submitted.png)
