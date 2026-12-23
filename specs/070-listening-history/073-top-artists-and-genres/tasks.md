# Tasks: Top Artists and Genres

**Feature**: [073 Top Artists and Genres](./spec.md)  
**Plan**: [plan.md](./plan.md)  
**Status**: Core aggregation and UI are implemented; automated and operational acceptance checks remain open.

## Phase 1: Approval Gates

- [x] T001 Confirm catalog artist identities, delimiter-separated genre tags, event duration source, and deletion semantics in `specs/070-listening-history/073-top-artists-and-genres/data-model.md`.
- [x] T002 Record the shared stats route, response shape, timezone/range parameters, deterministic tie-breakers, and count metric in `specs/070-listening-history/073-top-artists-and-genres/contracts/top-artists-and-genres.md`.
- [x] T003 Record live aggregation freshness and existing Node.js `node:test` tooling in `research.md` and `quickstart.md`.
- [x] T004 Align the existing `spec.md` narrative, user stories, FRs, and acceptance scenarios with the resolved G07 decisions and document prototype gaps.

## Phase 2: Foundation

- [x] T005 Inspect the 071 event source and catalog genre/artist relationships.
- [x] T006 Implement authenticated owner-scoped analytics access in the shared backend endpoint.
- [x] T007 Use the frontend stats adapter for artist, genre, and track response models.

## Phase 3: User Story 1 - View Top Artists (P1)

**Goal**: See the ten highest-ranked artists for the selected period.

**Independent test**: Verify duration-first ordering and play-count secondary ordering with qualifying event fixtures.

- [ ] T008 [US1] Add aggregate tests for duration ordering, secondary play-count ordering, ties, deleted events, and period boundaries.
- [x] T009 [US1] Implement up-to-ten artist aggregation in the backend using actual listened duration and qualifying play count.
- [x] T010 [US1] Render artist identity, duration, play count, and profile navigation in `src/frontend/src/pages/History/HistoryPage.jsx`.

## Phase 4: User Story 2 - Analyze Genre Distribution (P1)

**Goal**: Understand preferred genres by qualifying play counts.

**Independent test**: Verify multi-tag increments, percentages/counts, and Other aggregation with controlled fixtures.

- [ ] T011 [US2] Add tests for single/multiple genre tags, long-tail aggregation, missing genre metadata, and range updates.
- [x] T012 [US2] Implement per-tag play-count aggregation and top eight plus Other in the backend.
- [x] T013 [US2] Render genre counts and labels in the History statistics tab.

## Phase 5: User Story 3 - View and Replay Top Tracks (P2)

**Goal**: Replay the most frequently played tracks for a selected range.

**Independent test**: Verify top-ten count ordering and playback from each result.

- [ ] T014 [US3] Add tests for top-track counts, tied ordering, deleted/short/expired exclusions, and playable identity mapping.
- [x] T015 [US3] Implement up-to-ten track aggregation in the backend.
- [x] T016 [US3] Render top tracks and connect selection to the existing playback context.

## Phase 6: User Story 4 - Handle Sparse History (P3)

**Goal**: Explain empty results and missing catalog metadata.

**Independent test**: Verify zero qualifying events show the empty state; verify available data is shown with one or more qualifying events.

- [ ] T017 [US4] Add tests for empty history and each component's missing-metadata behavior.
- [x] T018 [US4] Implement the empty state without a minimum event-count gate.

## Phase 7: Cross-Cutting Validation

- [ ] T019 Verify deletion/clear changes are reflected after re-aggregation and no other user's data is returned.
- [ ] T020 Measure under 1.5-second load/render and <=500ms post-fetch range update; verify 320px–1920px+ responsive behavior.
- [x] T021 Reconcile UC-070-006 and update traceability for the no-minimum-count empty-state behavior.

## Dependencies

T001-T004 block implementation. Artist, genre, and track stories can proceed independently after the shared API/data foundation. Playback for top tracks reuses existing player behavior. Do not preserve the prototype's conflicting genre-duration metric in place of FR-002's play-count requirement.
