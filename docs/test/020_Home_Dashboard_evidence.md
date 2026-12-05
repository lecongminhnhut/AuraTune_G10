# Evidence: Group 020 Home Dashboard

Owner: Nguyễn Thanh Huy. Branch: `feature/020-home-dashboard`. Date: 2026-12-02.

Scope: the gaps found when 021–025 were checked against `main`:
- rankings from recorded plays, with day / week / month on the Charts page (024);
- loading, error and retry for each section and for the whole page (021);
- real new albums and featured artists instead of demo data (025, 021-FR-013);
- recently played as the queue (023);
- public playlists for guests and in "Tuyển tập dành cho bạn" (022);
- play counts on phone widths.

Plan and tasks: [`specs/020-home-dashboard/`](../../specs/020-home-dashboard/plan.md).

## Setup

- Backend `src/backend/server.js` on port 5000 and frontend on port 5173, with the team Supabase project in `src/.env`.
- Test account `pa4e.test.481876@example.com` (display name "PA4 E Test"), and a signed-out browser.
- Data on the day: 17 songs, 3 albums without release dates, 3 artists, 7 rows in `listening_history` (1 in 24 hours, 5 in 7 days, 7 in 30 days), no public playlists.

## Automated tests

| Command | Result |
| --- | --- |
| `cd src/backend && npm test` | 305 tests: 300 pass, 0 fail, 5 skipped. New: `tests/homeCharts.test.js` (20) |
| `cd src/frontend && npm test` | 179 tests: 179 pass, 0 fail. New: `src/utils/homeSections.test.js` (12), `src/services/homeApi.test.js` (6), `tests/components/HomeSectionStatus.test.jsx` (7) |
| `npx vite build` (frontend) | Builds |

## API

| Request | Result |
| --- | --- |
| `GET /api/v1/charts/songs` | `period: week`, 17 tracks. Top: song 1 (2 plays), song 2 (2 plays), song 13 (1 play), then the rest with 0 in song id order |
| `GET /api/v1/charts/songs?period=day` | Song 2 (1 play) first, then the others with 0 |
| `GET /api/v1/charts/songs?period=month&genre=Soul-RnB` | The 4 Soul-RnB tracks (14–17) |
| `GET /api/v1/songs/popular` | The first 5 of the week chart |
| `GET /api/v1/albums/new` | Albums 3, 2, 1 (no release dates, so higher id first) with track ids 14–17, 9–13, 1–8 |
| `GET /api/v1/artists/featured` | HoliznaCC0 (6), John Bartmann (1), Soft and Furious (0) |
| `GET /api/v1/charts/songs?period=year` | `400 VALIDATION_ERROR` "period phải là day, week hoặc month." |

These counts match the `listening_history` rows read directly from Supabase.

## Live runs

| # | Quickstart row | Steps | Result |
| --- | --- | --- | --- |
| H1 | 1 | Signed out: open Home | **Pass**. Sections in spec order. New albums show real artist names; "Đang được yêu thích" shows rank, plays in 7 days and duration; featured artists show play counts; "Tuyển tập dành cho bạn" shows its empty state; all 6 genres. `GET /songs/popular`, `/albums/new`, `/artists/featured`, `/playlists` → 200 (`024-025-home-new-albums-and-popular.jpg`, `021-home-featured-artists-and-empty-curated.jpg`) |
| H2 | 2 | Signed out: the "Những bản hit bạn đã lưu" shortcut | **Pass** (link only). It links to `/login?next=%2Fplaylist%2Fliked`. Signing in from `/login?next=%2F` returned to `/`, which is the same return mechanism. The recommended section showed "Phổ biến trên AuraTune" with the Group 100 fallback, because there is no public playlist |
| H3 | 3 | Signed in: Home, then the first recent track | **Pass**. "Chào PA4 E Test"; 2 distinct recent tracks (the account's whole history), "Xem lịch sử". Clicking "Morning Coffee" played it with queue `3, 2` (`021-023-home-signed-in-recent-tracks.jpg`) |
| H4 | 4 | Play "Mad Hatter Tea Party" (rank 3) from "Đang được yêu thích" | **Pass**. Queue `1, 2, 13, 3, 4`, the 5 tracks on screen |
| H5 | 5 | Play button on "The Man I'm Not" | **Pass**. Queue `14, 15, 16, 17`, album order |
| H6 | 6 | Stop the backend, reload Home | **Pass**. One error "Không tải được nội dung trang chủ. Kiểm tra kết nối rồi thử lại." with Thử lại; Phát Aura Mix disabled (`021-home-all-sections-failed.jpg`) |
| H7 | 7 | Start the backend, click Thử lại | **Pass**. All sections loaded, no error left, Phát Aura Mix enabled |
| H8 | 8 | `/albums/new` answered 503 in the page (fetch replaced in the browser), go to Explore and back | **Pass**. Only "Album mới phát hành" showed "Không tải được album mới." with Thử lại; the other sections loaded (`021-home-one-section-failed.jpg`). After restoring fetch, its Thử lại loaded the 3 albums (`021-home-section-retry-loaded.jpg`) |
| H9 | 9 | `/albums/new` answered with no track ids for "The Man I'm Not" (in the page), then its play button | **Pass**. "Album “The Man I'm Not” chưa có bài nào phát được."; queue unchanged |
| H10 | 10 | 375 × 812: Home and Charts | **Pass**. `scrollWidth` 375 on both pages. After a fix, the play count shows under the artist (`021-024-mobile-home-popular.jpg`, `024-mobile-charts-plays.jpg`). First run: the count was hidden below `md`; placing it on the artist line truncated it, so it has its own line |
| C1 | 11 | Bảng xếp hạng | **Pass**. "Tuần" selected, "…trong 7 ngày qua.", the week ranking with plays; chips include Soundtrack and Soul-RnB from the catalog (`024-charts-week-default.jpg`) |
| C2 | 12 | Ngày | **Pass**. Address `?period=day`, "Glad To Be Stuck Inside" first |
| C3 | 12 | Tháng → Soundtrack; then V-Pop; Ballad | **Pass**. Soundtrack: "Mad Hatter Tea Party" first, then by id. V-Pop and Ballad: "Chưa có bài hát thuộc …", Phát bảng xếp hạng disabled (`024-charts-genre-empty.jpg`) |
| C4 | 13 | Tháng + Soundtrack → Phát bảng xếp hạng | **Pass**. Queue `13, 9, 10, 11, 12` |
| C5 | 14 | Stop the backend, open `?period=day&genre=Soul-RnB` | **Pass**. "Không tải được bảng xếp hạng." with Thử lại (`024-charts-load-error.jpg`). After starting the backend, Thử lại loaded the 4 tracks (`024-charts-retry-loaded.jpg`). Filters loaded in the last minute still showed, from the 60-second browser cache |
| C6 | – | Open `?genre=Jazz`, a genre the catalog does not have | **Pass** after a fix. In C5 the Soul-RnB chip was missing, because chips came only from the loaded catalog. After the fix, the genre in the address always has a chip: "Jazz" was shown and selected, with "Chưa có bài hát thuộc Jazz." |

Not run live:
- Recently played with more than 4 distinct tracks: the test account has 2. Covered by `homeSections.test.js`.
- An album with no playable track in the data: none exists, so H9 changed the response in the page.
- Like from a chart row (024-FR-014): unchanged `SongRow` behaviour; not re-run, to avoid writing likes.

Test data: no data was written on purpose. H3 played "Morning Coffee" for 9 seconds before pausing; `listening_history` has no row from 2026-12-02, so no play was recorded.

## Review fixes and merge with `main` (2026-12-04)

The review of PR #87 asked for two changes:
- Featured artists from `artist_profile_public` only.
- Ranking on the whole catalog, with album tracks read by album id.

`main` was then merged into the branch, which brought in PR #85 (mock data removed) and PR #86 (Queue).

| Check | Result |
| --- | --- |
| `cd src/backend && npm test`, with `SUPABASE_URL`, the Supabase keys and `AI_SERVICE_URL` pointed away | 313 tests: 308 pass, 0 fail, 5 skipped. `homeCharts.test.js` has 28. Run with the checkout's `src/.env`, the Group 100 and 120 suites fail on Supabase and AI service timeouts, as the member status report already notes |
| `cd src/frontend && npm test` | 209 / 209 pass |
| `npx vite build` | Builds |
| R1 · `GET /charts/songs?period=month&limit=50` | `total` 17, the whole catalog (`GET /songs` lists 17) |
| R2 · `GET /albums/new` | Albums 3, 2 and 1 with tracks `14–17`, `9–13` and `1–8`, the same as before. The tracks are now read by album id |
| R3 · `GET /artists/featured` | `200` with `items: []`. On the shared project, `artist_profile_public` answers `PGRST205` and `artists.artist_visibility` answers `42703`, so migration 004 is not applied there and no profile is public. Home shows "Chưa có nghệ sĩ nổi bật." (`021-featured-public-only-and-catalog-mixes.jpg`) |
| R4 · Signed out: Home after the merge | All sections load. The hero shortcuts show "Lịch sử nghe của bạn sẽ xuất hiện ở đây." from PR #85 instead of demo playlists. With no public playlist, "Tuyển tập dành cho bạn" shows the five catalog mixes from PR #85 |
| R5 · Play button on "The Man I'm Not" | Queue Queen, So What, Ultra Pigeon, With You (`14–17`). The merged Queue panel shows "4/50 bài" and "Lưu thành playlist" (`025-album-play-after-merge.jpg`) |
| R6 · Open the mix "Khám phá hôm nay" | Opens `/playlist/recommended?ids=…`, a 5-track playlist page |

No data was written.

## Second review fixes (2026-12-05)

The second review of PR #87 asked for two more changes:
- Featured artists not cached by the browser.
- New albums sorted and limited in the query, so that a table larger than one 1,000-row read still shows its newest album.

| Check | Result |
| --- | --- |
| `cd src/backend && npm test`, isolated as above | 314 tests: 309 pass, 0 fail, 5 skipped. `homeCharts.test.js` has 29. The new repository test has 1,001 albums with the newest last in table order; it is listed first |
| R7 · `GET /artists/featured` | `200`, `Cache-Control: no-store`, `items: []` (the view is still missing on the shared project) |
| R8 · `GET /albums/new`, `?limit=1`, `?limit=50` | `Cache-Control: public, max-age=60`. Albums 3, 2, 1 with tracks `14–17`, `9–13`, `1–8`, `total` 3; `limit=1` lists album 3 only. The shared project accepts the sorted, limited query |
| R9 · `GET /charts/songs?period=month&limit=3` | Unchanged: `total` 17, cached for 60 seconds |

No data was written.

## Observations for other groups

- Group 091: the artist page fails on the shared project (`GET /api/v1/artists/2` → "Artist profile temporarily unavailable"); `artist_visibility` and `artist_profile_public` are missing there. `GET /api/v1/users/me/following-artists` returns 500.
- Group 100: the guest popular fallback in `RecommendationFeed` shows the first 5 catalog tracks, not the most played. React warns that a `<button>` is nested inside a `<button>` in `RecommendedItemCard`.
- Explore genre tiles use the app taxonomy, which matches none of the database genres (`Soundtrack`, `Soul-RnB`), so every genre page is empty.
