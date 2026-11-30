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
