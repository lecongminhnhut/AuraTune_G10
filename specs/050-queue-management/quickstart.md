# Quickstart: Queue Management (Group 050)

## Run

1. `src/.env` with the team Supabase project (same as Group 040).
2. Backend: `cd src/backend && npm install && node server.js` (port 5000).
3. Frontend: `cd src/frontend && npm install && npm run dev` (port 5173).

## Automated tests

```bash
cd src/frontend
node --import ./tests/register-loader.js --test src/utils/queue.test.js tests/components/QueuePanel.test.jsx
npm test
```

## Manual verification

| # | Steps | Expected |
| --- | --- | --- |
| 1 | Bảng xếp hạng → Phát bảng xếp hạng → open Danh sách chờ | Current track, upcoming tracks with "Tiếp theo · n", "n/50 bài", Lưu thành playlist; music keeps playing |
| 2 | Escape, the close button, the queue button; then click and tap the page outside the panel | Each of the three closes the panel; a click or tap outside keeps it open; playback continues |
| 3 | Track menu "…" on an upcoming track → Thêm vào danh sách chờ; on the playing track; on a played track; Phát tiếp theo | "“…” đã có trong danh sách chờ."; "“…” đang được phát."; added to the end; "“…” sẽ phát tiếp theo." and it is placed right after the current track |
| 4 | With the panel open, use Tab to reach the first track's down button, then press Enter twice | The track moves down two places; focus stays on its down button; the first track's up button is disabled |
| 5 | Shift+Tab to its up button, press Enter until it is first, then close the panel and press Next | Focus moves to the down button when up becomes disabled; the moved track plays next |
| 6 | Drag one upcoming track onto another | The dragged row dims and the target is outlined; the track takes the target's place |
| 7 | Remove an upcoming track (×), then Xóa tất cả | Count and "n/50" update; the current track keeps playing; empty state without Xóa tất cả |
| 8 | Reload the page while a track plays, then again while it is paused | The current and upcoming tracks come back in the same order. The playing track continues (or "Nghe tiếp" is shown when autoplay is blocked); the paused track stays paused |
| 9 | Signed out: Lưu thành playlist → sign in | The panel closes, the sign-in page opens with "Đăng nhập để lưu danh sách chờ thành playlist."; after signing in, the same page opens with the panel open |
| 10 | Signed in: Lưu thành playlist → Lưu playlist | Dialog "Lưu danh sách chờ thành playlist" with "n bài…" and a default name; after saving, the new playlist opens with the n tracks in queue order and the toast "Đã lưu n bài từ danh sách chờ vào “…”." |
