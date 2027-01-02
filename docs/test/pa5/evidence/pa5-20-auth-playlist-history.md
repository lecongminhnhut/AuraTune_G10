# PA5-20 | Xử lý lỗi đăng nhập, playlist, lịch sử và tạo playlist AI

Performed by: Mai Đăng Khoa (TV2) | Reviewed by: Nguyễn Thanh Huy (pending review) | Edited by: Mai Đăng Khoa

| Metadata | Value |
| --- | --- |
| **Task ID** | `PA5-20` · Milestone `M2` · Priority `P0` |
| **Rubric / Deliverables** | `A4`, `B1` (`D-32`) |
| **Baseline Commit (`origin/main` / `origin/develop`)** | `33406e75c3d6d3e11f8398d748fc5f2c1393d232` |
| **Branch** | `fix/pa5-20-auth-playlist-history` |
| **Date** | 2027-01-01 (UTC+7) |
| **Related PRs (not duplicated here)** | PR #147 (`docs/pa5-15` test cases & `data-khoa.sql`), PR #150 (`test/qa26-playlist-flow` QA-26 browser test), PR #158 (reorder fallback when DB lacks migrations `012`/`024`) |

---

## 1. Các lỗi đã xác nhận và bản sửa

Tất cả thay đổi đều giữ ranh giới phạm vi của PA5-20, không sửa `src/frontend/e2e/qa-regressions.spec.js` (PR #150), `docs/test/pa5/cases/khoa.md` / `data-khoa.sql` (PR #147), và không đưa secret, mật khẩu, cookie hay token vào repo/báo cáo.

| # | Nhóm / Mã ca | Nguyên nhân gốc | Bản sửa | Tệp đã sửa | Bằng chứng kiểm thử |
| --- | --- | --- | --- | --- | --- |
| 1 | `010` · `PA5-TC-010-001-09`, `010-001-10` | `register()` trả `500` cho cả lỗi trùng email đồng thời (`23505`) và lỗi DB | Map `error.code === '23505'` → `400` (`"Email đã được sử dụng."`); lỗi DB khác → `503` (`"Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau."`) | `src/backend/controllers/authController.js` | `pa5-20-auth-playlist-history.test.js` (pass) + PGlite unique constraint `23505` |
| 2 | `010` · `PA5-TC-010-002-10` | `login()` trả `500` khi DB gặp sự cố | Map lỗi DB ngoài `P0401`/`P0403` → `503` (`"Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau."`) | `src/backend/controllers/authController.js` | `pa5-20-auth-playlist-history.test.js` (pass) |
| 3 | `010` · `PA5-TC-010-007-09` | `getSessions()` trả message lỗi chung chưa khớp UC-010-007 EF-01 | Trả `500` với `"Không thể tải danh sách phiên làm việc. Vui lòng thử lại sau."` | `src/backend/controllers/authController.js` | `pa5-20-auth-playlist-history.test.js` (pass) |
| 4 | `010` · `PA5-TC-010-008-02`, `010-008-08`, `010-008-09` | `logoutAll()` lặp cập nhật từng phiên nên không nguyên tử khi một dòng lỗi; frontend bỏ qua HTTP error và vẫn xóa phiên local; thiếu hộp thoại xác nhận | Thêm `db.revokeAllActiveUserSessions()` cập nhật 1 câu SQL nguyên tử; chỉ `clearRefreshTokenCookie` khi thành công; `authApi.logoutAll` ném lỗi khi `!res.ok`; `AppStore.logoutFromAllDevices()` giữ phiên khi thất bại; thêm Modal xác nhận trên `AccountSettings.jsx` | `src/backend/repositories/authRepository.js`, `src/backend/controllers/authController.js`, `src/frontend/src/services/sessionApiClient.js`, `src/frontend/src/context/AppStore.jsx`, `src/frontend/src/pages/Settings/AccountSettings.jsx` | `pa5-20-auth-playlist-history.test.js` + `pa5-20-regressions.test.js` + PGlite trigger rollback (3/3 phiên còn active) |
| 5 | `010` · `PA5-TC-010-003-05`, `010-003-10` | `forgotPassword()` trả `200` cả khi Resend thất bại; `PasswordRecoveryPage` thiếu lối tắt về `/forgot-password` khi token không hợp lệ/hết hạn | Giữ `200` chống dò email khi không có user/env; chỉ khi gọi Resend thật mà thất bại mới xóa token và trả `503 EMAIL_DELIVERY_FAILED`; thêm `<Link to="/forgot-password">Yêu cầu liên kết mới</Link>` | `src/backend/controllers/authController.js`, `src/frontend/src/pages/Auth/PasswordRecoveryPage.jsx` | `pa5-20-auth-playlist-history.test.js` (pass) |
| 6 | `010` · `PA5-TC-010-005-04/05/06/07/10` | Đăng nhập Facebook chưa liên kết luôn trả `403`, trái UC-010-005 bước 8 và quyết định #3 (email mới đã xác minh thì tạo tài khoản; email đã tồn tại thì không tự nối) | Với Facebook chưa liên kết: thiếu/chưa xác minh email → `403 EMAIL_VERIFICATION_REQUIRED`; trùng email có sẵn → `403 FACEBOOK_ACCOUNT_NOT_LINKED` (không tự nối); email mới đã xác minh → `201` tạo user `role: 'user'` và liên kết `facebook`. Giữ nguyên nhánh Facebook đã liên kết (`200`) và Google/password | `src/backend/controllers/firebaseExchangeController.js` | `pa5-20-auth-playlist-history.test.js` (pass) |
| 7 | `010` · `PA5-TC-010-006-08` | `logout()` chờ vô hạn `authApi.logout()` khi DB bị khóa | Giới hạn chờ `1500 ms` bằng `Promise.race` (không abort request server để DB tự thu hồi khi hết khóa) rồi xóa phiên local ngay | `src/frontend/src/context/AppStore.jsx` | Frontend suite `460/460` + `vite build` |
| 8 | `010` · `PA5-TC-010-009-03`, `010-009-04` | Bấm hủy liên kết OAuth thực thi ngay không có xác nhận; lỗi phương thức duy nhất không có lối tắt thiết lập mật khẩu | Thêm Modal xác nhận hủy liên kết Google/Facebook và `<Link to="/forgot-password">Thiết lập mật khẩu</Link>` khi hủy thất bại do phương thức duy nhất | `src/frontend/src/pages/Settings/AccountSettings.jsx` | Frontend suite `460/460` + `vite build` |
| 9 | `060` · `PA5-TC-060-012-04`, `060-012-05` | `inviteCollaborator()` không kiểm tra người dùng đã là cộng tác viên nên chèn thêm dòng `pending` trùng; thông báo 404 tiếng Anh | Kiểm tra `repo.isCollaborator(id, target.id)` → ném `409 ALREADY_COLLABORATOR` không chèn invitation; chuẩn hóa 404 `"Không tìm thấy người dùng với email này."` | `src/backend/services/playlistService.js` | `pa5-20-auth-playlist-history.test.js` (pass) |
| 10 | `060` · `PA5-TC-060-002-07`, `060-004-08` | `maxLength={80}`/`300` cắt âm thầm chuỗi dán vượt giới hạn thay vì báo lỗi validation | Bỏ `maxLength` cứng, kiểm tra `title.trim().length > 80` và `description.trim().length > 300` khi submit | `src/frontend/src/components/playlist/PlaylistDialogs.jsx` | Frontend suite `460/460` + `vite build` |
| 11 | `070` · `PA5-TC-070-001-09`, `070-002-10`, `070-004-10` | Lỗi ghi `recordPlay` hiện toast lỗi (UC-070-001 §9.2 cấm hiện lỗi); lỗi tải lịch sử khi danh sách rỗng rơi về `EmptyState`; `historyController.clear()` chưa trả message UC-070-004 EF-01 | `recordPlay` rollback im lặng khi lỗi; `HistoryPage` hiện `ErrorState` kèm `Thử lại` khi `historyFailed && eligibleHistory.length === 0`; `clear()` trả `503 history_storage_failed` với `"Không thể xóa sạch lịch sử. Vui lòng thử lại sau."` | `src/frontend/src/context/AppStore.jsx`, `src/frontend/src/pages/History/HistoryPage.jsx`, `src/backend/controllers/historyController.js` | `pa5-20-auth-playlist-history.test.js` + frontend `460/460` |
| 12 | `064` · `PA5-TC-060-016-04` | `textarea` có `maxLength={200}` nên dán 201 ký tự bị cắt âm thầm không cảnh báo | Bỏ `maxLength={200}`, hiển thị bộ đếm `{prompt.length}/200`, cảnh báo `role="alert"` và khóa nút submit khi `> 200` | `src/frontend/src/pages/AIPlaylist/AIPlaylistPage.jsx` | Frontend suite `460/460` + `vite build` |
| 13 | `064` · `064-FR-009` / `SC-002` | `playlist_generator.py` chưa lọc `admin_restricted` / `artist_preference` cho bài managed và đọc thẳng `songs`; `aiPlaylistService.js` chưa gọi `isCatalogPlaybackEligible` nên có thể trả bài managed không phát được (`9300052`) | AI service ưu tiên đọc `playable_catalog_songs` (fallback `songs` khi 400/404) và lọc đủ điều kiện trong `_is_playable()`; backend lọc qua `isCatalogPlaybackEligible(song, managedMediaReady)` | `src/ai-service/playlist_generator.py`, `src/backend/services/aiPlaylistService.js`, `src/backend/services/playlistService.js`, `src/backend/controllers/playlistController.js` | `pytest test_playlist_generator.py` (`24/24`) + `pa5-20-auth-playlist-history.test.js` (pass) |

---

## 2. Đối chiếu Feature 064 (`FR-008`, `SC-001` và phương án Fallback cho Nhựt)

### 2.1 Khác biệt với `FR-008` (chờ nhóm quyết định, chưa sửa đặc tả)
- Đặc tả `specs/060-playlist-management/064-ai-playlist-generation/spec.md` (`FR-008`) yêu cầu dùng semantic/vector search để ánh xạ prompt sang thư viện nhạc.
- Hiện trạng trong `src/ai-service/playlist_generator.py`: tải tối đa `MAX_CATALOG_SONGS = 300` bài phát được từ Supabase (`playable_catalog_songs`) và gửi thẳng vào prompt Gemini (structured JSON output), **không** truy vấn ChromaDB/vector index. (Ghi chú cũ trong `specs/060-playlist-management/064-ai-playlist-generation/research.md` cũng xác nhận hành vi này phù hợp khi catalog nhỏ.)
- **Đề xuất bàn giao cho Nhựt**: giữ nguyên implementation hiện tại cho bản demo PA5; chỉ bổ sung bước retrieval từ 030/100 khi catalog vượt ngưỡng 300 bài hoặc nhóm duyệt đổi đặc tả `FR-008`.

### 2.2 Đo độ trễ thực tế so với `SC-001` (≤ 5 giây)
- Cấu hình hiện tại: `GEMINI_PLAYLIST_MODEL = "gemini-3.1-flash-lite,gemini-flash-lite-latest"`, `MODEL_TIMEOUT_SECONDS = 15.0` (AI service), `AI_PLAYLIST_TIMEOUT_MS = 20000` (backend).
- Đã chạy probe chỉ-đọc với Gemini thật (`GEMINI_API_KEY` từ `src/.env`, không in khóa) trên 54 bài non-managed phát được từ `pa5-catalog-seed.sql`:

| Mã ca | Prompt | Thời gian (ms) | Đạt `SC-001` (≤ 5000 ms) | Số bài (duy nhất) | Toàn bộ trong catalog | Có lý do | Phân bố thể loại | Tỷ lệ study / workout | 5 ID đầu |
| --- | --- | ---: | --- | ---: | --- | --- | --- | --- | --- |
| `PA5-TC-060-016-01` | `"nhạc không lời để học"` | `2340` | **Pass** | `20` (`20`) | Yes | Yes | `lofi: 9, ambient: 6, chill: 5` | `0.75` / `0.00` | `9300001, 9300002, 9300004, 9300006, 9300009` |
| `PA5-TC-060-016-02` | `"nhạc tập gym sôi động để chạy bộ"` | `992` | **Pass** | `11` (`11`) | Yes | Yes | `workout: 6, edm: 5` | `0.00` / `1.00` | `9300003, 9300014, 9300023, 9300032, 9300042` |

- Lưu ý: khi gọi `gemini-3.1-flash-lite` trong thực tế nếu mạng chậm hoặc lỗi `503`/`429`, `MODEL_TIMEOUT_SECONDS = 15 s` sẽ chờ tối đa 15 s trước khi trả `503 AI_SERVICE_UNAVAILABLE`. Do đó phía frontend (`AIPlaylistPage.jsx`) hiển thị banner fallback rõ ràng với nút **“Tạo thủ công”** mở hộp tạo playlist thông thường (`064-FR-010`).

---

## 3. Các quyết định còn mở (không tự ý sửa trước khi nhóm chốt)

| Quyết định | Trạng thái | Ghi chú trong code |
| --- | --- | --- |
| Quyết định 4: Google sau khi hủy liên kết (`PA5-TC-010-009-07` vs `010-004-05/06`) | Chờ Nhựt xác nhận | Giữ nguyên hành vi tự nối theo email trong `firebaseExchangeController.js` (dòng 134–138) cho tới khi Nhựt chốt |
| Quyết định 1: Mời cộng tác cần chấp nhận (`065-FR-065-03`) | Huy và Khoa đã đồng ý, chờ Nhựt xác nhận để cập nhật spec | Ứng dụng hiện đã yêu cầu chấp nhận lời mời trước khi có quyền sửa |
| Quyết định 2: Danh sách phiên đăng nhập API-only (`UC-010-007`) | Huy và Khoa đã đồng ý, chờ Nhựt xác nhận để cập nhật spec | Đợt này chỉ kiểm `GET /api/v1/auth/sessions` |
| `FR-008` của `064` (direct catalog vs vector pre-filter) | Chờ Nhựt xác nhận | Ghi nhận ở mục 2.1 |

---

## 4. Kết quả kiểm thử tự động & probe DB

| Bộ kiểm thử | Kết quả |
| --- | --- |
| Backend targeted PA5-20 (`12` tệp: auth, profile, refresh, playlist, history, AI playlist) | **91 pass, 0 fail** |
| Backend full suite (`offline-env.mjs`, `NODE_ENV=test`, offline Supabase/AI) | **573 pass, 0 fail, 31 skipped** (DB-container & offline supabase skip) |
| Backend `tests/pa5-20-auth-playlist-history.test.js` (với `src/.env` nạp Supabase client) | **9 pass, 0 fail** |
| Database PA5 migration suite (`node --test src/database/tests/pa5MigrationCatalog.test.mjs`) | **5 pass, 0 fail** |
| Frontend unit tests (`npm test`) | **460 pass, 0 fail** |
| Frontend production build (`npx vite build`) | **Pass** |
| AI service (`py -3.13 -m pytest tests/test_playlist_generator.py`) | **24 pass, 0 fail** |
| PGlite probe (41 migration + `pa5-catalog-seed.sql`) | **Pass tất cả** — `23505` duplicate email; rollback nguyên tử `logoutAll` giữ 3/3 phiên active khi trigger lỗi phiên #2; concurrent refresh `[200, 200]` + post-grace reuse `401`/revoked; invite/accept/add/reorder/remove/disable collab; `030` `create_playlist_with_songs` idempotent (`[true, false]`, cùng ID và thứ tự `[9300003, 9300001, 9300002]`); `024` replay `eventId` sau khi xóa không tăng thêm `total_plays`; `010` `purge_expired_listening_history()` xóa đúng 1 dòng `366d`, giữ `365d` và `364d`, không đổi `public_play_events`; `playable_catalog_songs` trả `56/62` (54 non-managed), loại đủ 6 control |
| Live Gemini SC-001 probe (`gemini-3.1-flash-lite,gemini-flash-lite-latest`, 54 bài) | **Pass** (`2340 ms` study, `992 ms` workout; đều ≤ 5000 ms) |

---

## 5. Thứ tự migration & bàn giao cho PA5-26 / Huy / Nhựt

- **Thứ tự migration quan trọng cho nhóm 010/060/070** (theo [PA5-11](../database/pa5-11-migration-and-catalog.md)):
  1. `001_auth_tables.sql`, `007_listening_history.sql`, `002_listening_history_index.sql`, `008_playlist_schema_alignment.sql`, `009_playlist_collaboration_preserve_visibility.sql`, `010_listening_history_retention_pagination.sql`
  2. `012_playlist_collaboration_reorder_serialization.sql`, `012_playlist_workflows.sql` *(cần áp dụng nếu môi trường thiếu — xem thêm fallback tạm ở PR #158)*
  3. `016_playlist_rpc_text_ids.sql`, `019_playable_catalog.sql`
  4. `021_listening_history_event_idempotency.sql`, `021_playlist_idempotent_saves.sql`, `022_public_play_count_events.sql`, `023_playlist_invitations.sql`
  5. `024_playlist_invitation_and_history_retry_fixes.sql`, `029_song_total_plays.sql`, `030_playlist_save_with_songs.sql`
- **Tài khoản và dữ liệu bàn giao**: dùng bộ alias từ [PA5-12](../audit/pa5-12-khoa-demo-accounts-and-roles.md) (`pa5-listener-a`, `pa5-listener-b`, `pa5-artist-public`, `pa5-admin-demo`, `pa5-lockout-demo`); không chia sẻ mật khẩu qua Git.
- **Còn chờ chạy trên môi trường tích hợp**:
  - **E2 (`start.mjs` + trình duyệt hai profile)**: máy thực hiện lượt này chưa tải sẵn `~/.auratune-pa5` (PostgreSQL/PostgREST), nên lượt chạy thủ công hai profile A/B (`QA-26` + PR #150) và reload trình duyệt thực tế được bàn giao cho bước E2 / PA5-29.
  - **E3 (nhà cung cấp thật)**: kiểm thử OAuth Google/Facebook thật và email Resend thật vẫn `Blocked` chờ cấu hình staging được duyệt.
