# Weekly Report – Sprint 3 (PA3)

**AuraTune · Group 10 · 26 October–8 November 2026 (UTC+7)**  
**Performed by:** Thái Hoàng (meeting secretary) · **Reviewed by:** pending team review · **Edited by:** ChatGPT-assisted retrospective correction for Thái Hoàng

> Correction compiled 27 December 2026 from the original PA3 package, project plan, Jira, Git and the secretary's recollection. Hoàng confirms regular Sunday meetings, all five members attending the meetings that took place, presentation of the full PA3 scope including G120, and general acceptance of the handoff. Exact meeting dates, individual presentations, blockers and per-deliverable acceptance are not recorded. The checkpoints below are scheduled reporting points, not invented minutes.

## 1. Sprint overview

| Item | Basis |
|---|---|
| Sprint and PA | SCRUM Sprint 3 / PA3; Project Plan §2.4.3, §4.2.8: 26 Oct–8 Nov. |
| Objective | Update Project Plan and Vision; trace requirements to use-case model/specifications and prototypes; deliver the first end-to-end group G120 with Spec Kit and demo; prepare evidence. |
| Participants | Lê Công Minh Nhựt, Mai Đăng Khoa, Nguyễn Khánh Đăng, Thái Hoàng, Nguyễn Thanh Huy. |
| Meeting rhythm | Sunday Discord checkpoint (09:00 scheduled in team practice); no precise date/time or separate midweek meeting is inferred. The submitted report's 29 Oct, 4 Nov, 6 Nov slots were estimates, not verified meetings. |
| Handoff | Team secretary confirms overall presentation and general handoff acceptance retrospectively; individual approval and TA assessment are distinct. |

## 2. Sprint Planning – 26 October baseline

Project Plan §4.2.8 records a planned 25-task WBS and reviewer assignments. These are planning labels rather than verified Jira issue keys: the current board differs (see §5). The planning baseline is not proof of a separate Monday meeting.

| Owner | Planned work and visible responsibility |
|---|---|
| Nhựt | D-14 Project Plan; D-19 unified change log; lead D-16 model, G100/G120 specs and G120 AI/backend; BLD-02. |
| Khoa | D-15 Vision; G010/G060/G070 specs and prototypes; G120 database persistence and SMTP spike. |
| Đăng | G030/G080 specs; G120 data contracts, vector/LLM spike and generated tests. |
| Hoàng | G090/G110 specs, cloud-media Range spike; D-20 weekly report, AI log and package. Plan WBS entries SCRUM-223, -224 and -225 describe these tasks. |
| Huy | G020/G040/G050 use cases; G120 frontend and full-stack integration, demo recording. |

**Definition of Done in plan:** reviewed English Markdown, rendering diagrams/prototypes, clean build with API/persistence evidence, narrated G120 demo, unified Changes log and complete submission package. Actual acceptance must be based on verified artifacts rather than the planned criteria alone.

## 3. Scrum checkpoints and review progress

### Week 1 · 26 October–1 November (scheduled Sunday 1 November)

**Attendance:** secretary recalls all five attended meetings that occurred; exact attendance on this scheduled date is not independently confirmed. The table reconstructs progress from records through 1 Nov.

| Member | Progress evidence / next action |
|---|---|
| Nhựt | G120 specification and music-assistance work; requirements clarification merged [PR #31](https://github.com/lecongminhnhut/AuraTune_G10/pull/31) on 1 Nov. Continue integrated G120. |
| Khoa | Session and learning-history specs; [PR #25](https://github.com/lecongminhnhut/AuraTune_G10/pull/25) 31 Oct. Continue authentication, playlist and history use cases. |
| Đăng | Search and album specs; PRs #9–11 and #13–15 in submitted log. Continue use-case alignment and dependencies. |
| Hoàng | Artist/admin specs and 093/111 checklist clarification [PR #29](https://github.com/lecongminhnhut/AuraTune_G10/pull/29) (1 Nov). Cross-check flows, evidence and coverage. |
| Huy | Home/Player/Queue spec and frontend foundation (PR #27 / #18); continue prototypes and G120 UI. |

**Issues / carry-forward:** 093/111 spec checklist and review conditions needed clarification (PR #29); capture prototype paths and verify required spec artifacts. Individual blockers discussed in the meeting are not recalled. These follow-ups are inferred from work records, not claimed meeting decisions.

### Week 2 · 2–8 November (scheduled Sunday 8 November)

**Attendance:** same confirmation for meetings that occurred; exact slot unavailable. Hoàng confirms the team presented PA3, including G120, at its review.

| Evidence through submission | Recorded progress / next action |
|---|---|
| 3–5 Nov: model and feature docs | Model commit 3f46930, use-case merges [#33](https://github.com/lecongminhnhut/AuraTune_G10/pull/33), [#36](https://github.com/lecongminhnhut/AuraTune_G10/pull/36), [#37](https://github.com/lecongminhnhut/AuraTune_G10/pull/37), [#39](https://github.com/lecongminhnhut/AuraTune_G10/pull/39), [#40](https://github.com/lecongminhnhut/AuraTune_G10/pull/40). Admin doc commit e76ca15 exists in log, but archive lacks the Admin specifications. |
| 4 Nov: implementation | G120 integrated in [PR #35](https://github.com/lecongminhnhut/AuraTune_G10/pull/35); demo link is in PA3 archive. Verify the handoff source independently of repository state. |
| 7 Nov: docs and packaging | e91489d, f176bc5, 51981b6 and [PR #44](https://github.com/lecongminhnhut/AuraTune_G10/pull/44) record revisions and unified Changes.md. Check package completeness, all required PDFs and working paths. |

**Carry-forward:** use the package audit and subsequent TA feedback in §4 to prioritize corrections. Actual unresolved blocker list at the review is unavailable.

## 4. Sprint Review – closing handoff

The secretary confirms all five members took part in meetings held and the team presented the PA3 scope including Group 120 (AI Conversational Agent). The team accepted the handoff in general. No original signed minutes or item-level acceptance decision were available. The rows distinguish what the submitted package contains from later audit/TA findings; they do not assign a retrospective percentage.

| Deliverable / owner | Evidence and status in PA3 package |
|---|---|
| D-14 / D-15: Nhựt / Khoa | Revised Project Plan and Vision Markdown/PDF present, plus unified Changes.md/PDF (D-19). |
| D-16: Nhựt + feature owners | UC Model Markdown present, no Model PDF. 81 distinct UC IDs referenced in model; no formal per-item sign-off. |
| D-17: all group owners | 74 UC-named Markdown specs, 69 matching distinct model IDs (12 model IDs unmatched, 5 extra). Entire group 110 (8 expected UC IDs) missing from archive. No UC specification PDFs; 19 image references in 060 and 6 in 070 resolve to missing local paths. |
| D-18: Nhựt + team, G120 | G120 repository integration PR #35 and submitted `DEMO_LINK.md` identify [the submitted demo link](https://www.youtube.com/watch?v=_YAkG04B1U8). Secretary confirms G120 presented; the actual video sequence and persistence are not independently replayed here. TA reports missing source modules and non-buildable package; main.jsx and authRepository.js are absent in this archive at the expected paths. |
| D-20: Hoàng | Weekly Report Markdown/PDF, AI Usage Report Markdown/PDF, 5 AI logs, two duplicated Jira captures and original Git log present. No valid Sprint 3 screenshot verified in the original package; current screenshots supplied on 27 Dec correct the evidence gap (see §5 and appendix). |

**Post-submission TA feedback / corrective action (not original meeting minutes):** export and verify UC PDFs, restore missing UC specs (especially 110), fix 060/070 image references, verify a complete source package builds, and correct the weekly evidence. Responsible: respective feature owners; Hoàng coordinates report/export and packaging; Huy/Đăng perform build check. The audit counts above support the reported 69/81 coverage. No new build or video acceptance is claimed in this historical report.

## 5. Jira record and source discrepancy

Read-only query on 27 Dec: project SCRUM (NMSE_Group10), sprint 'SCRUM Sprint 3' (ID 6, Closed). Jira records the sprint from 1–7 Nov, distinct from the Project Plan's 26 Oct–8 Nov planning window. The 11 top-level assigned issues are Done, with recorded resolution dates 6 Nov at 21:42 (UTC+7). They do not reconstruct status at a particular meeting. The plan lists 25 WBS tasks under SCRUM-201–225, but the live board contains only the 11 use-case tasks below. In particular, current SCRUM-201/203/205 have different titles from those WBS labels; SCRUM-223/225 could not be independently retrieved. Treat these as plan references, not verified current Jira issues.

| Jira work item (current) | Assignee / recorded status |
|---|---|
| [SCRUM-193](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-193) – G010 Auth | Khoa / Done |
| [SCRUM-196](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-196) – G020 Home | Huy (KAZU) / Done |
| [SCRUM-197](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-197) – G030 Search | Đăng / Done |
| [SCRUM-198](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-198) – G040 Player | Huy / Done |
| [SCRUM-199](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-199) – G050 Queue | Huy / Done |
| [SCRUM-200](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-200) – G060 Playlist | Khoa / Done |
| [SCRUM-201](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-201) – G070 History | Khoa / Done |
| [SCRUM-202](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-202) – G080 Album | Đăng / Done |
| [SCRUM-203](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-203) – G090 Studio | Hoàng / Done |
| [SCRUM-204](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-204) – G100 Recommendations | Nhựt / Done |
| [SCRUM-205](https://student-team-ts7nsz9b.atlassian.net/browse/SCRUM-205) – G110 Admin | Hoàng / Done |

**Screenshot reconciliation:** the two images submitted as planning/review are byte-identical (SHA-256 39dbe71c8419ad971ea8b06ad9d0bf77a128f2cd5912dc1c97751fec9966cb9c). Visible rows include October Vision tasks SCRUM-185–187; Hoàng recalls Jira sprint rearrangement, but neither image verifies Sprint 3 assignments or sprint-end status. One unchanged copy is retained separately as unverified. On 27 December 2026, Hoàng supplied two new Jira search screenshots filtered by NMSE_Group10 and SCRUM Sprint 3 (11 of 11 results). Together they display all 11 top-level issue IDs and Done statuses, consistent with the read-only CSV query. The appendix records these genuine retrospective captures; they are not original sprint planning or review screenshots.

## 6. Git activity, handover and confirmation

| Period (UTC+7) | Submitted Git-log rows | Merge-subject rows | Other rows |
|---|---:|---:|---:|
| 26 Oct–1 Nov | 123 | 27 | 96 |
| 2–8 Nov | 140 | 12 | 128 |
| Total | 263 | 39 | 224 |

Counts are from the supplied log filtered by timestamp (not independent reachability or individual productivity measurements); the original export contains activity outside the sprint. `evidence/sprint-3/git-log-sprint-3.csv` preserves the 263 scoped rows, including original author/subject encoding. PR #44 on 7 Nov is a verified integration, not proof that the ZIP equals that commit.

- Confirm actual meeting dates, times, omitted Sundays, individual speakers, blockers and item-level acceptance if notes become available; do not manufacture extra meetings from the secretary's approximate recollection.
- Current Jira evidence is now supplied and verified (appendix J1–J2). Exact historical sprint-meeting screenshots remain unavailable; retain the distinction between current issue status and original acceptance.
- Carry PA3 feedback into PA4/PA5: validate model/spec ID coverage, linked prototypes, PDFs and exact source package from an integrated commit.

**Source register:** original PA3 package (`reports/weekly-reports/weekly-report.md/.pdf`, `Changes.md`, `docs/proposal/`, `docs/requirements/`, `DEMO_LINK.md`, `evidence/git-log.txt`, `reports/ai-log/` and submitted Jira captures); [Project Plan](https://github.com/lecongminhnhut/AuraTune_G10/blob/d4f20bc4eb3d7dfba2a6330697892c295bc5f14b/docs/proposal/project_plan.md) §§2.4.3, 4.2.8; verified GitHub PRs; Jira query dated 27 Dec and two Jira search screenshots captured by Thái Hoàng on 27 Dec; retrospective confirmation by Thái Hoàng and reported TA feedback. Original archive and Jira were not changed.

Evidence files: `evidence/sprint-3/jira-sprint3-2026-12-27.csv`, `evidence/sprint-3/git-log-sprint-3.csv`, `evidence/sprint-3/submitted-jira-capture-unverified-sprint3.png`, and the two current screenshots linked below. Review remains pending.


## Appendix – Sprint 3 Jira screenshots (retrospective evidence)

Captured 27 December 2026 (UTC+7), in the Jira All work search filtered to NMSE_Group10, SCRUM Sprint 3. The captures show 11 of 11 results; the first shows SCRUM-205 and the second shows SCRUM-193. Together the screenshots cover the complete 11-item result set recorded in §5. The sprint is Closed, and no issue was moved or modified for these screenshots.

### J1 · 11:05 – Top of the result list

![Current Jira search, Sprint 3: SCRUM-205 through SCRUM-196; 11 of 11 results; visible statuses Done.](evidence/sprint-3/jira-sprint-3-2026-12-27-top.png)

### J2 · 11:06 – Bottom of the result list

![Current Jira search, Sprint 3: SCRUM-204 through SCRUM-193; 11 of 11 results; visible statuses Done.](evidence/sprint-3/jira-sprint-3-2026-12-27-bottom.png)
