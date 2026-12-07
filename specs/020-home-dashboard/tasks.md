---
description: "Implementation tasks for Group 020 Home Dashboard"
---

# Tasks: Home Dashboard (Group 020)

**Input**: [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [quickstart.md](./quickstart.md).

**Tests**: `node --test` (`npm test` in `src/backend` and `src/frontend`).

**Organization**: Phase 1 lists the Home work that was already on `main` before this branch. The later phases close the gaps found on 2026-12-02. `[X]` means done on branch `feature/020-home-dashboard`, or already on `main` for Phase 1.

## Phase 1: Already on `main`

- [X] T001 [US021] Home page with greeting, hero, quick access, sections and genres; guests can open it and play music (021-FR-001, FR-003, FR-011).
- [X] T002 [US022] Recommended section through Group 100 `RecommendationFeed`, with the AI fallback notice (022-FR-001, FR-002, FR-007).
- [X] T003 [US023] Recently played from the listener's history, with a link to `/history` (023-FR-001, FR-007).
- [X] T004 [US024] Charts page at `/charts` with genre chips and Phát bảng xếp hạng (024-FR-002, FR-007, FR-011, FR-012).
- [X] T005 [US025] New albums section with album cards (025-FR-001, FR-005).

## Phase 2: Backend rankings

- [X] T006 [P] Add `src/backend/services/homeChartService.js`: periods, `rankSongs`, `rankArtists`, `sortNewAlbums`, `genreKey`, stable ties (research R1–R4).
- [X] T007 Add `src/backend/repositories/homeRepository.js`: catalog songs, `listening_history` rows since a date (paged), albums, artists (changed by T026–T028).
- [X] T008 Add `src/backend/routes/homeRoutes.js` with `GET /songs/popular`, `GET /charts/songs`, `GET /albums/new`, `GET /artists/featured`. Mount it in `server.js` before `/songs`, `/albums/:id` and `/artists`.
- [X] T009 [P] Add `src/backend/tests/homeCharts.test.js` (20 tests).

## Phase 3: Section states (021)

- [X] T010 Add `catalogError` and `reloadCatalog` to `src/frontend/src/context/AppStore.jsx` (021-FR-006..FR-008).
- [X] T011 Add `src/frontend/src/hooks/useSectionData.js` and `src/frontend/src/components/home/SectionStatus.jsx` (loading, error with Thử lại, empty).
- [X] T012 Show one page error with Thử lại when the catalog and every section fail (research R5).

## Phase 4: Home sections (021–025)

- [X] T013 Add `src/frontend/src/services/homeApi.js` and `src/frontend/src/utils/homeSections.js`.
- [X] T014 New albums from `GET /albums/new`: real artist names, album page links, play available tracks in album order, message when nothing can be played (025-FR-002..FR-009).
- [X] T015 Popular tracks from `GET /songs/popular` with plays in 7 days; the ranked list is the queue (024-FR-001, FR-003, FR-004, FR-006, FR-010).
- [X] T016 Featured artists from `GET /artists/featured`, ranked by plays; "Xem thêm" only when there are more than 5 (021-FR-005, FR-013).
- [X] T017 Recently played: at most 4 distinct playable tracks; the queue is those tracks (023-FR-002..FR-006).
- [X] T018 Guests: public playlists in the recommended section and the shortcuts; curated playlists from `GET /playlists` with an empty state (022-FR-003, FR-005, FR-008, 023-FR-008).

## Phase 5: Charts page (024)

- [X] T019 Day / week / month period, week by default; period and genre in the address (024-FR-008).
- [X] T020 Genre chips: taxonomy plus catalog genres (research R6).
- [X] T021 Loading, error with Thử lại and empty states; Phát bảng xếp hạng disabled when the list is empty (024-FR-013).
- [X] T022 Play count under the artist on narrow screens in `SongRow` (024-FR-006, 021-FR-010).
- [X] T023 [P] Add `src/frontend/src/utils/homeSections.test.js` (12), `src/frontend/src/services/homeApi.test.js` (6) and `src/frontend/tests/components/HomeSectionStatus.test.jsx` (7).

## Phase 6: Verification

- [X] T024 Run `npm test` in `src/backend` and `src/frontend`, and `npx vite build`.
- [X] T025 Run [quickstart.md](./quickstart.md) against the team Supabase project. Evidence: [docs/test/020_Home_Dashboard_evidence.md](../../docs/test/020_Home_Dashboard_evidence.md).

## Phase 7: Review fixes (PR #87)

- [X] T026 Featured artists from `artist_profile_public` only. `rankArtists` drops artists without a public profile, and a missing view gives an empty list (research R4).
- [X] T027 Rank the whole active catalog: `listAllCatalogSongs` reads pages ordered by song id, and the limit applies after ranking (research R2).
- [X] T028 New albums read their tracks by album id after the limit (`listSongsByAlbumIds`, `withAlbumTracks`) (research R3).
- [X] T029 [P] Tests in `src/backend/tests/homeCharts.test.js`: public profiles only, an empty list without profiles, a chart over 250 tracks, catalog paging, album tracks by id, missing view (28 tests).

Second review (2026-12-05):

- [X] T030 `/artists/featured` answers with `Cache-Control: no-store` (research R5).
- [X] T031 `listAlbums({ limit })` sorts by `release_date` (nulls last) and `album_id` and applies the limit in the query, with the total from `count=exact` (research R3).
- [X] T032 [P] Tests: `no-store` on featured artists, the limit passed to the album query, and 1,001 albums with the newest outside the first 1,000 rows (29 tests).

## Follow-ups outside this branch

- Group 091: apply migration 004 (`artist_profile_public`) on the shared project. Until then featured artists is empty (research R4).
- Group 100: the guest popular fallback in `RecommendationFeed` uses catalog order, not plays (research R7).
- Move the play count into a database view or RPC if `listening_history` grows past tens of thousands of rows (research R1).
