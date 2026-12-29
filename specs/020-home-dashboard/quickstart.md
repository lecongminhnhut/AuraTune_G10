# Quickstart: Home Dashboard (Group 020)

## Run

1. `src/.env` with the team Supabase project (same as Group 040).
2. Backend: `cd src/backend && npm install && node server.js` (port 5000).
3. Frontend: `cd src/frontend && npm install && npm run dev` (port 5173).

## Automated tests

```bash
cd src/backend
node --test tests/homeCharts.test.js
npm test

cd ../frontend
node --import ./tests/register-loader.js --test src/utils/homeSections.test.js src/services/homeApi.test.js tests/components/HomeSectionStatus.test.jsx
npm test
```

## API checks

```bash
curl "http://localhost:5000/api/v1/charts/songs"                       # week, 20 tracks
curl "http://localhost:5000/api/v1/charts/songs?period=day&genre=Soundtrack"
curl "http://localhost:5000/api/v1/songs/popular"                      # top 5 of the week
curl "http://localhost:5000/api/v1/albums/new"
curl "http://localhost:5000/api/v1/artists/featured"
curl "http://localhost:5000/api/v1/charts/songs?period=year"           # 400 VALIDATION_ERROR
```

## Manual verification

| # | Steps | Expected |
| --- | --- | --- |
| 1 | Open Home | Sections in order: hero and quick access, recommended, mood, new albums, popular tracks, featured artists, curated playlists, genres. At most 5 items each; all genres |
| 2 | Signed out: open "Những bản hit bạn đã lưu" | Sign-in page; after signing in, the Liked Songs page |
| 3 | Signed in with history: click a recent track | At most 4 distinct tracks; the clicked track plays and the queue is those tracks; "Xem lịch sử" opens `/history` |
| 4 | Click a track in "Đang được yêu thích" | Rank, artist, plays in 7 days, duration; the queue is the 5 ranked tracks |
| 5 | Click the play button on a new album card | Its available tracks play in album order at the front of the queue, and the songs that were waiting follow them (025-FR-008); the card opens `/album/:id` |
| 6 | Stop the backend, reload Home | One error "Không tải được nội dung trang chủ…" with Thử lại |
| 7 | Start the backend, click Thử lại | Every section loads; Phát Aura Mix is enabled again |
| 8 | Make one endpoint fail (for example block `/albums/new` in the browser) | Only that section shows its error and Thử lại; the others work. Thử lại loads it |
| 9 | An album with no playable track | "Album “…” chưa có bài nào phát được."; the queue does not change |
| 10 | Phone width (375 px): Home and Charts | No horizontal scrolling; the play count is under the artist |
| 11 | Bảng xếp hạng | "Tuần" selected; ranked by plays in the last 7 days |
| 12 | Choose Ngày, Tháng, then a genre; reload | The ranking changes; the address keeps `?period=` and `?genre=`; a genre with no tracks shows "Chưa có bài hát thuộc …" and Phát bảng xếp hạng is disabled |
| 13 | Phát bảng xếp hạng | The displayed list plays in order and is the queue |
| 14 | Stop the backend, choose a filter not loaded in the last minute | "Không tải được bảng xếp hạng." with Thử lại; after starting the backend, Thử lại loads the chart |
