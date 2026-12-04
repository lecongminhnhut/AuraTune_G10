# Evidence: Group 050 Queue Management

Owner: Nguyễn Thanh Huy. Branch: `feature/050-queue-management`. Date: 2026-12-02.

Scope: the gaps found when 051–054 were checked against `main`:
- step controls for reordering (053);
- Save as Playlist (051-FR-012);
- the 50-track limit everywhere (051-FR-013, 052-FR-012);
- clear queue messages;
- dragging by track id.

Plan and tasks: [`specs/050-queue-management/`](../../specs/050-queue-management/plan.md).

## Setup

- Backend `src/backend/server.js` on port 5000 and frontend on port 5173, with the team Supabase project in `src/.env`.
- Test account `pa4e.test.481876@example.com` (display name "PA4 E Test").
- Catalog of 17 songs. Queue started from Bảng xếp hạng → Phát bảng xếp hạng.

## Automated tests

| Command | Result |
| --- | --- |
| `cd src/frontend && npm test` | 184 tests: 184 pass, 0 fail. New: `src/utils/queue.test.js` (23), `tests/components/QueuePanel.test.jsx` (7) |
| `cd src/backend && npm test` | 285 tests: 280 pass, 0 fail, 5 skipped (no backend change) |
| `npx vite build` (frontend) | Builds |

## Live runs

| # | Quickstart row | Steps | Result |
| --- | --- | --- | --- |
| Q1 | 1 | Guest: play the chart, open Danh sách chờ | **Pass**. Current track, "Tiếp theo · 16", up/down buttons on each row, "17/50 bài", Lưu thành playlist; music keeps playing (`051-053-queue-panel-step-controls.jpg`) |
| Q2 | 4 | Focus starts on the close button. Tab ×3 reaches "Đưa Earning Happiness xuống dưới". Enter ×2 | **Pass**. The track moved from 1st to 3rd; focus stayed on its down button; live region "Đã chuyển “Earning Happiness” tới vị trí 3 trên 16." |
| Q3 | 5 | Shift+Tab to "Đưa Earning Happiness lên trên", Enter ×2 | **Pass**. The track is first again, its up button is disabled, and focus moved to its down button (`053-keyboard-move-to-top.jpg`) |
| Q4 | 5 | Move "Mad Hatter Tea Party" to the top with its up button, close the panel, press Next | **Pass**. "Mad Hatter Tea Party" played next |
| Q5 | 3 | Track menu on "Home At Last" (upcoming) → Thêm vào danh sách chờ | **Pass**. "“Home At Last” đã có trong danh sách chờ." (`052-already-in-queue-toast.jpg`) |
| Q6 | 3 | Track menu on the playing "Happy African Village" → Thêm vào danh sách chờ | **Pass**. "“Happy African Village” đang được phát."; queue unchanged |
| Q7 | 3 | "Mad Hatter Tea Party" had just finished; Thêm vào danh sách chờ on it | **Pass**. "Đã thêm …"; the played track moved to the end of the queue (052-FR-005) |
| Q8 | 3 | Track menu on "With You" → Phát tiếp theo | **Pass**. "“With You” sẽ phát tiếp theo." and it is first in Tiếp theo |
| Q9 | 8 | Reload the page | **Pass**. Same current track and 14 upcoming tracks, paused |
| Q10 | 9 | Guest: Lưu thành playlist, then go back to Bảng xếp hạng without signing in | **Pass**. The panel closed, the sign-in page opened with "Đăng nhập để lưu danh sách chờ thành playlist."; going back to the chart page cleared the return request |
| Q11 | 9 | Guest: Lưu thành playlist → sign in | **Pass** after a fix. The first run returned to `/charts` without the panel: the return request was read before the signed-in user appeared. After the fix (research R3), sign-in returned to `/charts` with the panel open (`051-guest-returns-to-queue-after-sign-in.jpg`) |
| Q12 | 7 | Remove "Mad Hatter Tea Party" (×) | **Pass**. 13 upcoming, "14/50 bài" |
| Q13 | 10 | Signed in: Lưu thành playlist | **Pass**. Dialog "Lưu danh sách chờ thành playlist", "14 bài đang phát và tiếp theo…", default name "Danh sách chờ 2/12/2026" (`051-save-queue-dialog.jpg`) |
| Q14 | 10 | Lưu playlist | **Pass** after a fix. `POST /api/v1/playlists → 201`, `POST /api/v1/playlists/16/songs → 200`, toast "Đã lưu 14 bài từ danh sách chờ vào “Danh sách chờ 2/12/2026”.". The new page first showed "0 bài hát"; after reload it listed the 14 tracks in queue order. Cause: `createPlaylist` put the song-less create response back over the refreshed list. After the fix, a second save ("Thử lưu hàng chờ 050", playlist 17) showed the 14 tracks immediately (`051-saved-playlist-in-queue-order.jpg`) |
| Q15 | 6 | Drag "Queen" onto "With You" | **Pass**. The browser pane's mouse cannot start a native drag, so `dragstart`, `dragover`, `drop` and `dragend` were dispatched to the rows. During the drag the source row was dimmed and the target outlined; after the drop "Queen" was first and "With You" second |

Not run live: the 50-track limit. The catalog has 17 songs, so the queue cannot reach 50; the limit is covered by `queue.test.js`.

Test data: Q14 created playlists 16 ("Danh sách chờ 2/12/2026") and 17 ("Thử lưu hàng chờ 050") on the test account. With the owner's agreement, both were deleted from the playlist page on 2026-12-02 (`DELETE /api/v1/playlists/17 → 200`, `DELETE /api/v1/playlists/16 → 200`). After a reload, neither appears in the library.

## Observations for other groups

- Group 090: `GET /api/v1/users/me/following-artists` returns 500 for the test account, and the artist page shows "Không tải được hồ sơ nghệ sĩ".
- Group 080: the album page's "Add all to queue" button and the album playback messages are still in English.
- Group 100: React warns that a `<button>` is nested inside a `<button>` in `RecommendedItemCard` on Home.
