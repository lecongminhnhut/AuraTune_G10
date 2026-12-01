# Kết quả kiểm thử AI Host 120

Nhánh `fix/120-gemini-chat-streaming`, ngày 30-11-2026. Các ca UI dùng Chromium, Express, FastAPI, một tài khoản thử và các bài hát trong Supabase dùng chung. Kịch bản dọn tài khoản cùng dữ liệu phát sinh sau mỗi lượt chạy.

## Model Gemini

Key đang cấu hình trả thành công với `gemini-2.5-flash` và `gemini-3.1-flash-lite`. Cả hai trả function call `playback` với `action: "pause"` trong phép thử gọi Gemini trực tiếp. Lỗi 404 ghi ở PA4 không tái hiện với model mặc định và key này. AI Host giữ mặc định `gemini-2.5-flash`, hỗ trợ đổi qua `GEMINI_MODEL` và giới hạn chờ Gemini bằng `GEMINI_CHAT_TIMEOUT_SECONDS` (mặc định 8 giây).

## 121 · Chat và SSE

Gửi “Xin chào AuraTune, hãy cho mình ba gợi ý để khám phá nhạc mới và giải thích ngắn từng gợi ý.” từ UI. API trả HTTP 200 với `text/event-stream`, 70 frame `text` và một frame `done`. Nội dung hiện dần trong khung chat trước khi UI báo hoàn tất. Lượt chào hỏi không phát sinh `tool_call`.

Frame kết thúc của lượt này có `provider: "gemini"`, `model: "gemini-2.5-flash"`, `responseId: "GDMNa5XZL66HjuMP9KC9uQY"` và `totalDurationMs: 6033`. Model trả nội dung cho FastAPI, sau đó FastAPI chia nội dung thành các frame SSE gửi ra UI.

## 122 · Nhận diện ý định

Gọi API đã xác thực `POST /api/v1/agent/intent/analyze` bằng bộ phân tích theo luật của 122. Nguồn này độc lập với Gemini dùng cho chat và function calling.

| Câu thử | Kết quả |
| --- | --- |
| bật bài Glad To Be Stuck Inside của HoliznaCC0 | `play_music`, `songTitle: "Glad To Be Stuck Inside"`, `artistName: "HoliznaCC0"` |
| bật nhạc lên | `play_music`, `missing_parameters`, mặc định `personalized_or_trending` |
| chào bạn | `general_chitchat`, không có dữ liệu bài hát hay thao tác, `dialogue_response`. Lượt chào trên UI trong ca 121 cũng trả 0 lệnh. |

## 123 · Điều khiển nhạc từ UI

| Ca | Nguồn | Kết quả |
| --- | --- | --- |
| Phát Glad To Be Stuck Inside của HoliznaCC0 | Gemini thật | `play_tracks` trả ID 2. Player chuyển bài và thời gian audio tăng. Response ID `ITMNa5WqAf6Wz7sP467XgAE`. |
| Tạm dừng rồi phát tiếp | Gemini thật | Mỗi lượt trả một lệnh `playback`. Audio dừng ở lượt đầu, sau đó player hiện nút Tạm dừng khi phát tiếp. |
| Thêm Morning Coffee của HoliznaCC0 | Gemini thật | `queue_add` trả ID 3. Danh sách chờ hiện Morning Coffee đúng một lần. |
| Thích bài đang phát | Gemini thật | `like_track` trả ID 2. UI bật nút Bỏ thích, API `PUT /songs/2/like` thành công và Supabase có đúng một bản ghi lượt thích. |
| Xóa hàng chờ, chọn Hủy rồi thử lại và chọn Đồng ý | Fallback cục bộ sau khi cấu hình model thử trả 404 | Hộp `[y/N]` xuất hiện trước khi hàng chờ đổi. Hủy giữ nguyên bài đang chờ. Đồng ý mới xóa bài khỏi hàng chờ. Mỗi lượt có một `clear_queue`. |
| Nhận hai sự kiện cùng ID rồi gặp lỗi giữa luồng | Mock SSE trên trình duyệt | UI xử lý lệnh một lần, hàng chờ có đúng một bản của bài vừa thêm và lượt lỗi đã thực thi lệnh không có nút Thử lại. |

## Mất kết nối với Gemini

| Ca | Kiểm tra trên UI |
| --- | --- |
| 404 từ Gemini với `GEMINI_MODEL=gemini-auratune-test-missing` | Lượt hỏi thông tin kết thúc với `provider: "local_fallback"`, `reason: "model_not_found"` và 0 lệnh. Audio giữ nguyên nguồn, thời gian phát tăng và hàng chờ giữ nguyên. |
| Timeout với `GEMINI_CHAT_TIMEOUT_SECONDS=0.01` | Lượt hỏi thông tin kết thúc với `provider: "local_fallback"`, `reason: "timeout"` và 0 lệnh. Audio vẫn phát và hàng chờ giữ nguyên. |

## Kiểm thử tự động

- 95 ca backend liên quan chat, intent, assistance và lọc PII qua với mock hoặc dịch vụ cô lập. Có ca stream upstream ngắt sau một lệnh, backend kết thúc bằng lỗi mà không phát lại lệnh qua fallback.
- 37 ca frontend liên quan qua. Có ca render lệnh thực nhận từ SSE khi payload chỉ có cờ xác nhận và thiếu nhãn của mock.
- `py -3.13 -m pytest -q src/ai-service/tests` qua 30 ca. Ca mới kiểm tra function call trả từ Gemini SDK giả, lệnh trùng và việc bỏ lệnh đã ghi nhận khi provider trả 404 hoặc timeout.
- Frontend build thành công.

## Workflow v2 · 2026-12-01

| Lệnh hoặc môi trường | Kết quả |
| --- | --- |
| `npm --prefix src/frontend test` trên Node 24.23.0 | 165 ca qua. |
| `npm --prefix src/backend test` trên Node 24.23.0, cấu hình test cô lập | 291 ca qua. 5 ca hồi quy Group 092 dùng PostgreSQL qua Docker được bỏ qua vì Docker daemon chưa chạy. |
| `py -3.13 -m pytest -q src/ai-service/tests` | 33 ca qua. |
| `npm --prefix src/frontend run test:agent-workflow:browser` trên Node 24.23.0 | 25 ca qua. Chromium phát audio thật từ fixture, dùng phản hồi API có kiểm soát cho planner và tính năng sở hữu dữ liệu. |
| `npm --prefix src/frontend run build` | Build thành công. |

- Chromium xác minh chọn lệnh chỉ điền draft, pause/resume giữ đúng bài và vị trí, tìm rồi xếp hàng và phát bài đầu, và “bài thứ hai” lấy từ thứ tự đã hiển thị. Cả Hủy lẫn Xác nhận của `$clean-queue` được kiểm bằng ID từng lần xuất hiện. Preview xóa hàng chờ đã cũ phải được duyệt lại.
- Ca playlist có mất phản hồi tạo hoặc thêm bài, chỉnh sửa tay tương thích và xung đột, chèn bài giữa, 412 khi revision cũ, và 404 không đủ bằng chứng sau khi mất phản hồi xóa. Test Express/PGlite dùng hai yêu cầu tạo cùng khóa, bỏ phản hồi đầu và kiểm lại biên nhận, ID và quyền của phiên.
- Chat lỗi, catalog lỗi, frame trùng, stream thiếu `done` và plan vượt ý định đều được kiểm khi audio đang phát. Hai cohort SC-004 trên fixture đạt 10/10 cá nhân hóa và 10/10 thịnh hành. Ca lịch sử xác minh một lượt phát đủ ngưỡng tạo đúng một bản ghi theo luồng 071.
- Planner Python gọi Gemini thật cho luồng tìm → xếp hàng → phát. Lượt `gemini-3.1-flash-lite` trả `responseId` `_0kOa7rkB4nj4t4PhYqXwAI` và kế hoạch qua kiểm tra của backend. Lượt thử model không tồn tại và timeout trả `local_fallback` với `model_not_found` và `timeout`, không kèm kế hoạch cho câu hỏi bài đang phát. Lượt chạy lại bằng model mặc định gặp HTTP 429.

T085 và T086 còn mở. Fixture đã chứng minh các bộ lọc và đường từ chối khi thiếu bằng chứng. Cần nhóm catalog xác nhận trường hoặc tag cho “không lời” và “indie Việt” rồi chạy các ca 1, 3, 6 và 25 bằng dữ liệu đã duyệt. Migration `012_playlist_workflows.sql` đã chạy trong PGlite. Nghiệm thu phát hành dùng Supabase kiểm thử và các phiên người nghe riêng theo quickstart.
