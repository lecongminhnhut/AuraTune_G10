# Tasks: Listening Duration Analytics

**Feature**: [072 Listening Duration Analytics](./spec.md)  
**Plan**: [plan.md](./plan.md)  
**Status**: Core backend aggregation and UI are implemented; automated and performance acceptance remain open.

## Phase 1: Approval Gates

- [x] T001 Confirm the 071 source event fields include listened seconds and physical delete/clear behavior in `specs/070-listening-history/072-listening-duration-analytics/data-model.md`.
- [x] T002 Record the analytics route, response fields, range tokens, timezone input, and deterministic ordering in `specs/070-listening-history/072-listening-duration-analytics/contracts/listening-analytics.md`.
- [x] T003 Record live aggregation freshness and existing Node.js `node:test` tooling in `specs/070-listening-history/072-listening-duration-analytics/research.md` and `quickstart.md`.

## Phase 2: Foundation

- [x] T004 Inspect the 071 event persistence and backend auth/route conventions.
- [x] T005 Implement owner-scoped analytics data access using persisted event/catalog fields.
- [x] T006 Use the frontend stats adapter for the analytics response contract.

## Phase 3: User Story 1 - View Duration Summary (P1)

**Goal**: See total duration, qualifying plays and unique songs for a selected range.

**Independent test**: Compare returned values for 7/30/365-day event fixtures against an independent calculation.

- [ ] T007 [US1] Add aggregate tests covering qualifying duration, repeated plays, unique songs, range boundaries, deleted/cleared events, and owner isolation.
- [x] T008 [US1] Implement 7-day, 30-day, and all-time-within-365-days summary aggregation.
- [x] T009 [US1] Render summary cards and range controls in `src/frontend/src/pages/History/HistoryPage.jsx` using backend results.
- [x] T010 [US1] Add loading, empty, stale-request, and unavailable states for the analytics tab.

## Phase 4: User Story 2 - Inspect Artist and Daily Trends (P1)

**Goal**: Identify top-five artists by duration and daily totals for the previous seven days.

**Independent test**: Verify ranking and each day against event-level fixtures, independent of 073.

- [ ] T011 [US2] Add tests for top-five duration ordering, deterministic ties, artist metadata, and fixed seven-day daily totals.
- [x] T012 [US2] Implement duration-ranked artist aggregation and fixed-window daily trend in the backend; the ranking includes the top five.
- [x] T013 [US2] Render artist ranking and daily trend with responsive labels and empty-day handling.

## Phase 5: Cross-Cutting Validation

- [ ] T014 Verify deletion/clear changes are reflected within the approved freshness target.
- [ ] T015 Measure response and render time with 10,000 events against the 1.5-second goal.
- [ ] T016 Update UC-070-005 and requirement traceability if the approved contract clarifies behavior.

## Dependencies

T001-T003 block production aggregation. US1 and US2 depend on the approved event source and owner-scoped foundation. Do not derive production analytics in the browser or conflate 072's duration ranking with 073's ranking requirements.
