# Evidence: Group 040 Music Player, iteration 2 (lyrics API and Feature 046)

Owner: Nguyễn Thanh Huy. Branch: `feature/040-music-player-implement`. Date: 2026-11-25.

Scope: T031 (lyrics from the backend) and Feature 046 (sharing and comments). Plan, contracts and tasks: [`specs/040-music-player/`](../../specs/040-music-player/plan.md#iteration-2-lyrics-api-and-feature-046).

## Setup

- Backend `src/backend/server.js` on port 5000 and frontend on port 5173, with the team Supabase project in `src/.env`.
- Migration `src/database/migrations/009_song_comments.sql` applied in the Supabase SQL Editor on 2026-11-25.
- Test account `pa4e.test.481876@example.com` (display name "PA4 E Test"). Catalog song 2, "Glad To Be Stuck Inside" (HoliznaCC0).

## Automated tests

| Command | Result |
| --- | --- |
| `cd src/backend && npm test` | 285 tests: 280 pass, 0 fail, 5 skipped. New: `songComments.test.js` (19), `songLyrics.test.js` (10) |
| `cd src/frontend && npm test` | 128 tests: 116 pass, 12 fail. The 12 failures are files that import `src/config/firebase.js`, which reads `import.meta.env` and fails under Node; the same 12 fail on `main` without this change. New and passing: `share.test.js` (11), `relativeTime.test.js` (1), `commentApi.test.js` (8), `PlayerPanels.test.jsx` (7) |
| `npx vite build` (frontend) | Builds |

Before `npm install` in `src/backend`, 29 backend tests failed on `main` and on this branch alike because `@electric-sql/pglite` (a dev dependency added on `main`) was not installed locally.

## Live runs

| # | Quickstart row | Steps | Result |
| --- | --- | --- | --- |
| E1 | 16 | Guest: search "Glad", play, open the full player on Lời bài hát | **Pass**. `GET /api/v1/songs/2/lyrics → 200` (`has_lyrics: false`); "Bài hát này chưa có lời." and music keeps playing (`044-catalog-song-no-lyrics.jpg`). None of the 17 catalog songs has lyrics, so synced and plain catalog lyrics were checked by the automated tests only |
| E2 | 22 | Before migration 009: open Bình luận | **Pass**. `GET /songs/2/comments → 503 comments_unavailable`; "Bình luận tạm thời không khả dụng." with Thử lại and the sign-in prompt (`046-comments-unavailable-before-migration.jpg`) |
| E3 | 17 | Share from the full player | The desktop app's browser refuses the Clipboard API ("Write permission denied"), so the first run showed the failure message. Fixed by adding the text-field copy fallback |
| E4 | 17 | Share from the track menu "Chia sẻ" | **Pass**. "Đã sao chép liên kết vào bộ nhớ tạm." (`046-share-link-copied.jpg`). The first link, `/album/1?track=2`, opened "Album details unavailable" because the backend has no `GET /api/v1/albums/:id` (Group 080). After the change the copied link is `/search?q=Glad%20To%20Be%20Stuck%20Inside`, which lists the song (`046-share-link-opens-search.jpg`) |
| E5 | 18 | After migration 009, guest opens Bình luận | **Pass**. `GET → 200` with `[]`; empty state and "Đăng nhập để bình luận." instead of the input (`046-comments-guest-empty.jpg`) |
| E6 | 19 | Sign in, post "Test 046: giai điệu lofi rất hợp để học bài 🎧" | **Pass**. `POST /api/v1/songs/2/comments → 201`; shown first as "PA4 E Test · Vừa xong" (`046-comment-posted.jpg`). Supabase `song_comments`: `comment_id 1`, `song_id 2`, author "PA4 E Test", same content |
| E7 | 19 | Restart the backend, reload the page, open Bình luận | **Pass**. The comment is still listed, with the delete action for its author (`046-comment-readback-after-restart.jpg`) |
| E8 | 20 | Other viewers | **Partly run**. As a guest, `GET` returns the comment with `can_delete: false`; `DELETE /api/v1/comments/1` without a token → 401; `GET` with an invalid token → 401. A second account to see 403 was not used; 403 for another user and admin deletion are covered by `songComments.test.js` |
| E9 | 21 | Author deletes the comment | **Pass**. `DELETE /api/v1/comments/1 → 200`; the empty state returns (`046-comment-deleted.jpg`); Supabase `song_comments` has 0 rows |

Quickstart row 15 (T039, clearing the history) was not run on 2026-11-25. It ran on 2026-12-02, below.

## Acceptance runs on 2026-12-02

These runs cover the three open items for Group 040 in the member status report. They close two of them: synced lyrics and T039. The third, the second-account comment case, was not run live (E15) and stays open.

Setup:
- Backend on port 5000 and frontend on port 5173, run from `feature/020-home-dashboard` at `b4f8124`. That is `main` at `75f2689` plus Group 020, which changes no player, lyrics, history or comments file.
- Team Supabase project from `src/.env`. Test account `pa4e.test.481876@example.com`.
- The owner approved two writes to the shared project: temporary synced lyrics on song 2, and clearing the test account's listening history. A second test account was not approved.

| # | Quickstart row | Steps | Result |
| --- | --- | --- | --- |
| E10 | 16, 3 | Temporary LRC lyrics on catalog song 2, "Glad To Be Stuck Inside". `songs.lyrics` was `NULL` and was written only while it was still `NULL`. The text has a `[ti:]` header and nine timed lines from `[00:00.00]♪` to `[01:00.00]`. Played the song with the full player on Lời bài hát | **Pass**. `GET /api/v1/songs/2/lyrics → 200`, `has_lyrics: true`, nine synced lines; the `[ti:]` header is not shown as a line. The current line follows playback: "♪" at 0:04 with "Dòng thử nghiệm một của AuraTune" next (`044-synced-lyrics-current-line.jpg`), then "Dòng thử nghiệm hai, lời chạy theo nhạc" at 0:13 and "Dòng thử nghiệm bốn" at 0:20. At 0:27, a click on "Dòng thử nghiệm bốn" seeked back to its time and playback continued, with that line current (`044-synced-lyrics-line-seek.jpg`) |
| E11 | — | Restore song 2 | **Done**. `songs.lyrics` was set back to `NULL` only after checking it still held the test text. `GET /songs/2/lyrics` then returned `has_lyrics: false`. The test text was on the shared project for about 5 minutes |
| E12 | 13 | Signed in, searched "Vintage" and played song 8 for about 43 s | **Pass**. `POST /api/v1/users/me/history → 201` at 30 s; pausing sent `PATCH /api/v1/users/me/history/30 → 200`. Supabase `listening_history`: `history_id 30`, the test user's `user_id`, `song_id 8`, `played_at 2026-12-02T04:02:16Z`, `duration_listened 43`. Quickstart row 13 called this column `listened_duration`; it now uses the real name, `duration_listened` |
| E13 | 14 | Stopped and restarted the backend, then reloaded the browser | **Pass**. The session survived the restart, so no new sign-in was needed. `GET /api/v1/users/me/history?limit=50 → 200`. History lists "HÔM NAY · Vintage · 11:02 · nghe 1 phút", then Morning Coffee and Glad To Be Stuck Inside (`../pa4-e-evidence/040-history-readback-2026-12-02.jpg`). Home lists the same three under recently played |
| E14 | 15 | History → Xóa lịch sử → Xóa | **Pass**. The dialog "Xóa lịch sử nghe?" says the history and personal statistics will be deleted (`../pa4-e-evidence/040-history-clear-confirm.jpg`). `DELETE /api/v1/users/me/history → 200`; the toast reads "Đã xóa lịch sử nghe." and the empty state appears (`../pa4-e-evidence/040-history-cleared.jpg`). Supabase has 0 rows for the test user; the three deleted rows were `history_id` 1, 2 and 30. After a reload, `GET /users/me/history?limit=50 → 200` and History is still empty (`../pa4-e-evidence/040-history-empty-after-reload.jpg`) |
| E15 | 20 | Another account opens the same song | **Not run**. A second test account was not approved, so `DELETE /api/v1/comments/:id → 403` with another user's token is still covered only by `tests/songComments.test.js`. E8 covers the guest checks |

Data left on the shared project: song 2 has no lyrics again, and the test account has no listening history. Rows 1 and 2 were plays from 2026-11-22 that Group 020 counted in its 30-day chart and in HoliznaCC0's featured-artist total, so those counts are now lower.

The catalog still has no song with stored lyrics. The synced-lyrics path is verified end to end, but a real track needs lyrics added to the catalog before the feature shows anything to listeners.

## Observations for other groups

- Group 080: the album page requests `GET /api/v1/albums/:id`, which the backend does not serve, so every album page shows "Album details unavailable". Group 040 share links use a search until it exists (`ALBUM_SHARE_LINKS` in `src/frontend/src/utils/share.js`).
- Frontend tests: 12 test files fail under Node because `src/config/firebase.js` reads `import.meta.env` at import time.
- Group 010 (2026-12-02): the session survived a backend restart and one reload. Earlier the same day, after several full reloads in a row, the session was lost and the test account had to sign in again, so the play made just before was not recorded.
- Group 090 (2026-12-02): every signed-in page load sends `GET /api/v1/users/me/following-artists`, which returns 500 on the shared project.
