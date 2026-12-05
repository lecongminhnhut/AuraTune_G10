# Implementation Plan: Home Dashboard (Group 020)

**Branch**: `feature/020-home-dashboard` | **Date**: 2026-12-02 | **Specs**: [021](./021-home-content-layout/spec.md), [022](./022-recommended-content/spec.md), [023](./023-recently-played/spec.md), [024](./024-trending-charts/spec.md), [025](./025-new-releases/spec.md)

**Input**: Feature specifications 021–025 in `specs/020-home-dashboard/`.

## Summary

The Home page and the Charts page were on `main`, but every 021–025 requirement was checked against `main` on 2026-12-02 and these gaps were found:

| Gap on `main` | Requirement |
| --- | --- |
| Rankings used `songs.total_plays`, which no write path updates. Every track had 0 plays, so the order was the database order | 024-FR-003, FR-006, SC-001 |
| The Charts page had no day / week / month period | 024-FR-008 |
| Neither page had a loading or error state, or a retry action. A failed catalog load showed empty sections | 021-FR-006..FR-008, 024-FR-013 |
| "Album mới phát hành" and "Nghệ sĩ nổi bật" came from the demo data in `utils/mockData.js`. Their links opened albums and artists that do not exist in the database, and playing an album fell back to the whole catalog | 025-FR-001..FR-009, 021-FR-013 |
| Featured artists were not ordered by plays | 021-FR-013 |
| Recently played kept 6 tracks as the queue but showed 4 | 023-FR-006 |
| "Tuyển tập dành cho bạn" showed demo playlists, and the play button played the whole catalog | 021-FR-002, 022-FR-005 |
| Home trending had no stable order for ties | 024-FR-004 |
| On phone widths the play count column was hidden | 024-FR-006, 021-FR-010 |

[Requirement Coverage](#requirement-coverage) traces each requirement to code and tests.

## Technical Context

**Language/Version**: JavaScript ES modules. Express 4 backend, React 18.3.1 and Vite 5.4.11 frontend.

**Primary Dependencies**: No new packages.

**Storage**: No schema change. Plays are counted from `listening_history` (one row per recorded play, migration 007). Only the backend can read that table, so the counts are computed in the backend and only totals per track leave the server.

**Testing**: `node --test`.
- Backend: `src/backend/tests/homeCharts.test.js` (ranking rules, routes with a fake repository, repository paging).
- Frontend: `src/frontend/src/utils/homeSections.test.js`, `src/frontend/src/services/homeApi.test.js`, `src/frontend/tests/components/HomeSectionStatus.test.jsx`.

**Constraints**:
- Group 020 must not generate recommendations or record history (021-FR-012, 022-FR-011, 023-FR-011). Recommendations stay in Group 100's `RecommendationFeed`.
- No external popularity data (024-FR-005).
- Playback keeps running while the listener uses or leaves Home (021-FR-011).

## Project Structure

### Documentation

```text
specs/020-home-dashboard/
├── plan.md          # This file
├── research.md      # Decisions R1–R7
├── data-model.md    # API responses and section state
├── quickstart.md    # Run, tests and manual checks
├── tasks.md         # Task list
└── 021-… 025-…/     # Feature specifications
docs/test/020_Home_Dashboard_evidence.md   # Live run evidence and screenshots
```

### Source Code

```text
src/backend/
├── services/homeChartService.js      # NEW: ranking rules (periods, ties, genres, artists, new albums)
├── repositories/homeRepository.js    # NEW: catalog songs, play rows, albums, artists
├── routes/homeRoutes.js              # NEW: GET /songs/popular, /charts/songs, /albums/new, /artists/featured
├── server.js                         # Mounts homeRoutes before /songs, /albums/:id and /artists
└── tests/homeCharts.test.js          # NEW

src/frontend/src/
├── services/homeApi.js               # NEW: client for the four endpoints and GET /playlists
├── hooks/useSectionData.js           # NEW: one request per section, with status and retry
├── utils/homeSections.js             # NEW: recent tracks, chart tracks, album tracks, genre chips
├── components/home/SectionStatus.jsx # NEW: loading, error with "Thử lại", empty
├── pages/Home/HomePage.jsx           # Sections use the API and their own state
├── pages/Charts/ChartsPage.jsx       # Period, genre in the address, error and empty states
├── context/AppStore.jsx              # catalogError and reloadCatalog
├── components/song/SongRow.jsx       # Play count under the artist on narrow screens
└── components/playlist/MediaCards.jsx  # AlbumCard: no stray "·" without a release year
```

## Technical Approach

1. **Plays from listening history.** The backend counts `listening_history` rows per track, for the whole history or since the start of a period (R1).
2. **One ranking rule.** Tracks are ranked by plays, highest first, then by song id. Inactive tracks and tracks without audio are left out. Every available track is ranked, so a short chart means a small catalog, not a quiet period (R2).
3. **Rolling periods.** Day, week and month are the last 24 hours, 7 days and 30 days. Week is the default. Home "Đang được yêu thích" is the top 5 of the week chart (R2).
4. **Endpoints from the API contract, section 2.2.** `GET /songs/popular`, `GET /charts/songs`, `GET /albums/new` and `GET /artists/featured` are public. They answer in the standard format and are cached for 60 seconds, except featured artists (`no-store`, research R5). A failed read is `503 SERVICE_UNAVAILABLE`.
5. **Real albums and artists.** New albums come from the `albums` table, newest first, with their available tracks in album order (R3). Featured artists are ranked by the plays of all their tracks (R4).
6. **Independent sections.** Each Home section loads with `useSectionData`. It shows a placeholder while loading, an error with "Thử lại" if it fails, and an empty state when there is nothing to show. When the catalog and every section fail, Home shows one page error with "Thử lại", which retries everything (R5).
7. **Playable rows.** Ranked songs are stored with `rememberTracks`, so the player can play them even before the catalog has loaded. The queue is the list on screen: the ranked list, the album's playable tracks, or the recent tracks.
8. **Charts filters in the address.** `?period=` and `?genre=` keep the filter on reload and on Back. Genre chips are the app taxonomy plus genres found in the catalog (R6).
9. **Guests.** Guests see public playlists in the recommended section. When there are none, they see the existing Group 100 popular fallback (R7).

## Requirement Coverage

| Requirement | Where | Test |
| --- | --- | --- |
| 021-FR-002 section order | `HomePage.jsx` | Live H1 |
| 021-FR-004 at most 5 per preview | `HOME_PREVIEW_LIMIT`, `limit` on each endpoint | `homeCharts.test.js` (limits), live H1 |
| 021-FR-005 action to the full page | Section headings (Explore, Charts; "Xem thêm" for artists only when there are more than 5) | Live H1 |
| 021-FR-006..FR-008 independent load, loading, retry | `useSectionData.js`, `SectionStatus.jsx`, `allSectionsFailed`, `reloadCatalog` | `HomeSectionStatus.test.jsx`, `homeSections.test.js`, live H6–H8 |
| 021-FR-009 guest shortcut to sign-in and back | `loginPath('/playlist/liked')` | Live H2 |
| 021-FR-010 no horizontal scrolling | Existing grid; play count under the artist | Live H10 |
| 021-FR-013 featured artists by plays | `rankArtists` | `homeCharts.test.js`, live H1 |
| 022-FR-003, FR-005, FR-007 guest suggestions, play in 1 action, fallback | `HomePage.jsx`, `selectAlbumTracks` for playlists | Live H2 |
| 023-FR-002..FR-006 4 distinct playable tracks, queue is the list | `selectRecentTracks` | `homeSections.test.js`, live H3 |
| 024-FR-001..FR-004, FR-009 top 5 / top 20, plays, ties, unavailable left out | `rankSongs`, `selectChartTracks` | `homeCharts.test.js`, `homeSections.test.js`, live H4, C1 |
| 024-FR-006 rank, title, artist, plays, duration | `SongRow` (`showPlays`) | Live C1, H10 |
| 024-FR-007, FR-008 genre and period, week default | `ChartsPage.jsx`, `parsePeriod`, `genreKey` | `homeCharts.test.js`, live C2–C3 |
| 024-FR-010, FR-011 ranked list is the queue, play all | `ChartsPage.jsx`, `HomePage.jsx` | Live H4, C4 |
| 024-FR-013 empty state, error with retry | `ChartsPage.jsx` | Live C3, C5 |
| 025-FR-002 newest first, stable ties | `sortNewAlbums` | `homeCharts.test.js` |
| 025-FR-004..FR-009 card, album page, play in order, nothing playable | `toAlbumCard`, `selectAlbumTracks`, `HomePage.jsx` | `homeSections.test.js`, live H5, H9 |

Not changed by this branch: 021-FR-003 greeting, 021-FR-011 playback while browsing, 022-FR-002 and FR-007 for signed-in listeners (Group 100 `RecommendationFeed`), 024-FR-014 like from a chart row (existing `SongRow`).

## Changes Outside Group 020

- `AppStore.jsx`: `catalogError` and `reloadCatalog()` so Home can show and retry a failed catalog load. The catalog effect is otherwise unchanged.
- `SongRow.jsx`: with `showPlays`, narrow screens show the play count under the artist, because the play count column is hidden below `md`.
- `MediaCards.jsx`: `AlbumCard` joins year and artist only when both exist. The team albums have no release date, so the card showed "· Artist".
- `server.js`: mounts `homeRoutes` before `/api/v1/songs`.
