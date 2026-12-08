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

T085 và T086 còn mở. Migration `012_playlist_workflows.sql` đã chạy trong PGlite. Nghiệm thu phát hành dùng Supabase kiểm thử và các phiên người nghe riêng theo quickstart.

## T085 · Bằng chứng bộ lọc catalog

Catalog owner đã xác nhận hai nguồn sau trong lượt xử lý T085. Migration `013_catalog_workflow_filters.sql` bổ sung cột, bảng tag và hàm đọc theo `song_id`. API `GET /api/v1/songs/:id?view=workflow` trả `filterEvidence` cho bài catalog phát được.

| Bộ lọc | Nguồn đã xác nhận | Cách đọc |
| --- | --- | --- |
| Không lời | `songs.is_instrumental` | `true` là đạt, `false` là có lời, `NULL` là chưa phân loại. |
| Indie Việt | `song_catalog_tags` với `tag_key = 'indie-viet'` | `matches = true` là đạt, `false` là đã duyệt và không thuộc nhóm. Thiếu bản ghi là chưa phân loại. |

Backend chỉ trả các thuộc tính có giá trị boolean từ hai nguồn này. Khi không đọc được nguồn hoặc cả hai giá trị đều chưa có, `filterEvidence` là `null`. Thông tin `genre`, lời bài hát trống và điểm xếp hạng không cấp bằng chứng. Workflow giữ bộ lọc ở trạng thái không khả dụng khi không có bằng chứng để xác minh kết quả.

| Môi trường đã chạy | Bằng chứng |
| --- | --- |
| Node 24, `workflowCatalogEvidence.test.js`, `songStream.test.js`, `songLyrics.test.js` | 25 ca qua. PGlite chạy migration và truy vấn với vai trò backend. Kiểm tra cả giá trị đạt, không đạt, chưa phân loại và lỗi đọc nguồn. |
| Chromium và audio từ fixture | 5 ca qua, gồm bốn luồng tương ứng quickstart 1, 3, 6, 25 và ca lỗi khi audio đang phát. Fixture xác minh thứ tự queue, bài đang phát và Retry trên cùng ID playlist. |

### Bộ dữ liệu đề xuất cho Supabase kiểm thử

Dùng Supabase cục bộ tách biệt theo thiết lập trong `src/backend/tests/integration/services/run-local.sh`, áp dụng thêm migration `012` và `013` trong môi trường đó. Dùng một tài khoản người nghe thử, media phát được và chỉ nạp các bản ghi catalog owner duyệt. Các ID dưới đây là mã đề xuất để đối chiếu khi chuẩn bị dữ liệu. Cần ghi ID thực tế nếu dùng bản ghi có sẵn.

| ID đề xuất | Dữ liệu cần chuẩn bị |
| --- | --- |
| `85101` (A), `85102` (B), `85103` (V) | Ba ứng viên cho nhạc học. A và B có `is_instrumental = true`, V có `false`. Catalog trả cả ba làm ứng viên và A xếp trước B. |
| `85104` (C), `85105` (Q) | C là bài đang phát đầu ca. Q có sẵn trong hàng chờ của ca 1. |
| `85111`–`85115` (I1–I5), `85116`, `85117` | Ứng viên cho Indie Việt. I1–I5 có `indie-viet` với `matches = true` theo thứ tự I1 đến I5. `85116` có `matches = false`, `85117` chưa có tag. Cả hai phải có mặt trong tập ứng viên để kiểm được việc loại trừ. |
| `85201` | Playlist nguồn `Học bài` mà người nghe thử được đọc, theo thứ tự `[85102, 85103, 85101]`. |

| Ca quickstart | Trạng thái cần đọc lại khi chạy trên Supabase kiểm thử |
| --- | --- |
| 1 | Kết quả hợp lệ theo thứ tự `[85101, 85102]`. Player phát `85101` và thời gian phát tăng. Hàng chờ còn `[85105, 85102]`. |
| 3 | Hàng chờ có `[85101, 85102]`, mỗi bài một lần. Chat báo thêm 2 trên mặc định 5 bài. `85104` vẫn phát, thời gian tăng và không về đầu bài. |
| 6 | Tạo một playlist riêng tư `Đi làm`. Trong bộ kiểm thử, ghi `85111` qua API playlist rồi mô phỏng lỗi ở phần thêm bài. Đọc lại và ghi ID playlist cùng danh sách `[85111]`. Sau Retry, cùng ID đó chứa `[85111, 85112, 85113, 85114, 85115]` đúng một lần mỗi bài. `85104` vẫn phát. |
| 25 | Đọc playlist nguồn qua phiên người nghe. Hàng chờ có `[85102, 85101]` theo thứ tự playlist, đã loại `85103`. `85104` vẫn phát. |

### Supabase kiểm thử · 2026-12-01

| Kiểm tra | Kết quả thực tế |
| --- | --- |
| Docker và Supabase CLI | Docker Desktop chạy Linux engine `29.4.3`. `npx --yes supabase@2.76.17` dùng đúng phiên bản CI. Stack `auratune-t085-20261201044101-9503` đang chạy tại `http://127.0.0.1:54351`, với workspace `%TEMP%\auratune-t085-20261201044101-9503`. |
| Migration và baseline | Đã áp dụng đúng thứ tự trong `run-local.sh`, tiếp theo là `012_playlist_workflows.sql` và `013_catalog_workflow_filters.sql`. Lịch sử migration của database ghi hai bản này ở `0014` và `0015`. Baseline thử nghiệm được bổ sung riêng `songs.lyrics` và identity của `playlists.playlist_id` để chạy truy vấn semantic và API tạo playlist. |
| Tích hợp phiên người nghe | `src/backend/tests/integration/services/local.integration.mjs` chạy với Supabase thật và Firebase Auth Emulator `15.37.0`. Qua 5/5, gồm exchange token, xác minh phiên, đọc qua PostgREST và kiểm tra ranh giới quyền. |
| Nguồn lọc qua PostgREST | RPC `song_workflow_filter_evidence` trả `200` và `null` cho ID đề xuất `85101` vì bài chưa có trong stack. Vai trò `anon` nhận `401`, lỗi PostgreSQL `42501`. |
| Smoke UI và API | Phiên người nghe nhận `204` từ `/agent/session`. Tìm kiếm semantic qua API trả `200` với danh sách trống ở nhánh keyword fallback. Chromium gửi `$focus` và hiển thị nội dung chưa tìm được bài có bằng chứng catalog. API tạo playlist riêng tư rỗng trả cùng ID `4` khi gửi lại khóa, biên nhận và API đọc playlist cùng trả ID đó. API đọc có `ETag`. |

Tại lần kiểm tra, stack có 0 bài, 0 bản ghi tag và 0 playlist `Học bài`. Xác nhận của catalog owner hiện áp dụng cho hai nguồn phân loại. Chưa có danh sách bản ghi, giá trị phân loại và media đã duyệt để nạp. Các kết quả trên xác minh môi trường và đường xử lý khi thiếu dữ liệu.

| Ca quickstart | Trạng thái nghiệm thu | Điều kiện còn thiếu |
| --- | --- | --- |
| 1 | Chưa chạy | Cần ID và media đã duyệt cho A, B, V và hai bài C, Q để đo bài đang phát, thứ tự queue và thời gian phát trước/sau. |
| 3 | Chưa chạy | Cần A, B đã duyệt đạt `is_instrumental`, V không đạt và C phát được. Smoke catalog trống chỉ xác minh thông báo thiếu bằng chứng. |
| 6 | Chưa chạy | Cần I1–I5 có tag `indie-viet` đạt, ứng viên không đạt, ứng viên chưa phân loại và C phát được. Cần đọc playlist sau khi lưu I1 và sau Retry để ghi cùng ID và thứ tự từng bài. |
| 25 | Chưa chạy | Cần playlist `Học bài` mà người nghe thử được quyền đọc, với B, V, A theo thứ tự, cùng phân loại và media đã duyệt. Cần C phát được để đo trước/sau. |

Giữ stack hoạt động để nạp dữ liệu và tiếp tục nghiệm thu. T085 còn mở. T086 dùng lại bằng chứng từng ca sau khi cả bốn ca đạt trên Supabase kiểm thử.

## Tái kiểm thử FE120 · 2026-12-08

Commit `6504c07` trên nhánh `fix/120-gemini-chat-streaming`. Dùng tài khoản A trên Supabase cục bộ riêng, Chromium, Express và FastAPI. AI Host chạy giao thức v2 và gọi Gemini thật. Catalog thử có Glad To Be Stuck Inside `2` và Morning Coffee `3` của HoliznaCC0, đều phát được bằng tệp nhạc gốc của bộ seed. Trạng thái phát được đo từ audio trong Chromium và đối chiếu với panel hàng chờ và phản hồi SSE.

Lượt đầu có các yêu cầu Gemini chạm giới hạn chờ mặc định 8 giây. Lượt đối chiếu tăng giới hạn lên 18 giây trong tiến trình FastAPI thử. Health báo model cấu hình `gemini-2.5-flash`. Trong các lượt Gemini trả lời thành công, `done.source.model` là `gemini-3.5-flash-lite`.

| Ca kiểm thử | Trạng thái | Kết quả thực tế |
| --- | --- | --- |
| 121 · “Chào bạn, bạn giúp mình làm gì khi nghe nhạc?” | **Lỗi** | HTTP 200 `text/event-stream` có `thinking` → **một** `text` → `done` với `outcome: reply` và `provider: gemini`. Chromium ghi nhận câu trả lời đầy đủ xuất hiện trong một lần cập nhật. SSE không có thao tác. Bài `9` tiếp tục phát từ 0,461 đến 2,541 giây và hàng chờ `[17]` giữ nguyên. |
| 122 · “Bật bài Glad To Be Stuck Inside của HoliznaCC0” | **Đạt** | `POST /api/v1/agent/intent/analyze` trả HTTP 200, `intentType: play_music`, `completenessStatus: complete`. `extractedEntities.songTitle` là `Glad To Be Stuck Inside` và `artistName` là `HoliznaCC0`. |
| 122 · “Bật nhạc lên” | **Đạt** | Cùng API trả HTTP 200, `intentType: play_music`, `completenessStatus: missing_parameters` và `inferredDefaults.default_source: personalized_or_trending`. |
| 123 · “Phát bài Glad To Be Stuck Inside của HoliznaCC0” | **Lỗi** | FastAPI đề xuất tìm `Glad To Be Stuck Inside HoliznaCC0` rồi phát kết quả đầu. API tới Chromium kết thúc bằng `done` với `needs_clarification` và không gửi kế hoạch thực thi. UI yêu cầu nói rõ thao tác. Bài `9` tiếp tục từ 0,341 đến 12,790 giây, còn bài `2` chưa phát. |
| 123 · “Tạm dừng nhạc” | **Đạt** | Với bài `2` đã mở từ trình phát, API gửi `player.setPlayback` với `state: paused`. UI xác minh đã tạm dừng. Hai lần đo cách nhau 620 ms đều ở 7,887 giây. |
| 123 · “Phát tiếp” | **Đạt** | API gửi `player.setPlayback` với `state: playing`. Cùng bài `2` phát tiếp từ vị trí tạm dừng 7,887 giây. Hai lần đo khi phát lại là 7,950 và 8,169 giây. |
| 123 · “Thêm Morning Coffee của HoliznaCC0 vào hàng chờ” | **Lỗi** | Lượt đầu kết thúc với `needs_clarification`. Ở lượt tái hiện, FastAPI đề xuất tìm rồi thêm bài, còn API tới Chromium gửi `thinking` → `error`. UI báo “Không nhận được kế hoạch hoàn chỉnh từ AI Host”. Hàng chờ `[]` vẫn rỗng sau lệnh. |
| 123 · “Xóa hàng chờ”, chọn Hủy | **Đạt** | Bắt đầu với Morning Coffee `3` được chuẩn bị sẵn trong hàng chờ. Kế hoạch `queue.clear` mở bản xem trước có tên bài và trạng thái sau khi xóa. Hàng chờ giữ đúng một mục `3` với cùng ID lần xuất hiện cả khi chờ và sau khi chọn Hủy. |
| 123 · Gửi lại “Xóa hàng chờ”, chọn Xác nhận | **Đạt** | Bản xem trước mới vẫn có mục `3` trước khi xác nhận. Hàng chờ chuyển từ `[3]` sang `[]` sau Xác nhận và UI hiện thông báo hàng chờ trống. Bài `2` vẫn phát. |
| 123 · “Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu” | **Đạt** | API tìm kiếm trả HTTP 200, `search_mode: semantic`, thứ tự `[85101, 85102, 85103]`. API chi tiết xác nhận hai bản ghi thử đầu có `instrumental: true`, bản đối chứng `85103` có `false`. Chat hiện kết quả `[85101, 85102]` theo thứ tự đó và xác minh thêm hai bài. Player phát `85101`, với audio tại `/api/v1/songs/85101/stream` và đồng hồ chạy. Panel hàng chờ còn `[17, 85102]`, tương ứng With You rồi bài không lời thứ hai. |
| 123 · “Bài đang phát là gì?” khi Gemini timeout | **Đạt** | Chuyển sang tiến trình FastAPI riêng có `GEMINI_CHAT_TIMEOUT_SECONDS=0.01`. HTTP 200 SSE kết thúc với `done.source` là `local_fallback`, `reason: timeout` và không có kế hoạch thực thi. Chat báo “AI Host chưa thể lập kế hoạch cho yêu cầu này”. Bài `2` tiếp tục từ 0,482 đến 1,143 giây, hàng chờ `[3]` và ID lần xuất hiện giữ nguyên. |

Đối chiếu thêm cho hai lệnh 123 theo tên bài và nghệ sĩ. `GET /api/v1/search` trả HTTP 200 và tìm thấy đúng ID `2` hoặc `3` khi truy vấn chỉ theo tên bài. Truy vấn nguyên cụm `<tên bài> của HoliznaCC0` trả danh sách rỗng cho cả hai. Ca nhạc không lời dùng các bản ghi và media thử với hai kết quả hợp lệ, một bản đối chứng và một bài chờ có sẵn, theo thứ tự kiểm tra trong quickstart. [Quickstart 123](../../specs/120-ai-conversational-agent/123-real-time-music-assistance/quickstart.md#validation-scenarios)

### Kết quả sau khi sửa · 2026-12-08

Chạy lại từ mã nguồn đã sửa với Express, FastAPI, Chromium và Supabase cục bộ tách biệt. Hai bài ID `2` và `3` phát được bằng tệp nhạc gốc của bộ seed. Lượt API trực tiếp và lượt Chromium dùng hai phiên người nghe thử. FastAPI dùng giới hạn Gemini mặc định 8 giây và cấu hình `gemini-2.5-flash`. Các lượt Gemini thành công báo `done.source.model` là `gemini-3.5-flash-lite`. Ca timeout dùng tiến trình FastAPI riêng đặt giới hạn 0,01 giây.

| Ca kiểm thử | Trạng thái | Kết quả thực tế |
| --- | --- | --- |
| 121 · “Chào bạn, bạn giúp mình làm gì khi nghe nhạc?” | **Đạt** | Gọi trực tiếp `POST /api/v1/agent/chat` nhận HTTP 200 `text/event-stream`, 8 frame `text` và đúng một `done` với `outcome: reply`. Frame `text` đầu tới sau 2.147 ms, `done` tới sau 2.393 ms. Lượt Chromium nhận 4 frame `text` và một `done`. Nội dung hiển thị lần lượt dài 24, 49, 75 và 100 ký tự trong khi chưa hiện trạng thái hoàn tất. Cả hai lượt không có kế hoạch hay lệnh. Bài `9` tiếp tục từ 0,431 đến 2,137 giây. Hàng chờ giữ nguyên thứ tự `[17, 11]` và ID từng mục. |
| 122 · “Bật bài Glad To Be Stuck Inside của HoliznaCC0” | **Đạt** | `POST /api/v1/agent/intent/analyze` trả HTTP 200, `play_music` và `complete`, với `songTitle` là `Glad To Be Stuck Inside` và `artistName` là `HoliznaCC0`. |
| 122 · “Bật nhạc lên” | **Đạt** | Cùng API trả HTTP 200, `play_music`, `missing_parameters` và mặc định `personalized_or_trending`. |
| 123 · “Phát bài Glad To Be Stuck Inside của HoliznaCC0” | **Đạt** | API trực tiếp và Chromium nhận `thinking` → `plan` → `done` với `outcome: ready`. `catalog.search` giữ riêng tên bài và `artist: "HoliznaCC0"`. `player.play` lấy kết quả đã xác minh của bước tìm kiếm. Chromium chuyển từ bài `9` sang nguồn `/api/v1/songs/2/stream`. Đồng hồ bài `2` tăng từ 0,289 đến 0,638 giây. |
| 123 · “Tạm dừng nhạc” | **Đạt** | Kế hoạch gửi `player.setPlayback` với `state: paused`. Sau khi tạm dừng bài `2`, hai lần đo cách nhau 620 ms đều ở 2,931 giây. |
| 123 · “Phát tiếp” | **Đạt** | Kế hoạch gửi `player.setPlayback` với `state: playing`. Bài `2` phát tiếp từ vị trí 2,931 giây. Hai lần đo khi phát lại là 3,020 và 3,221 giây. |
| 123 · “Thêm Morning Coffee của HoliznaCC0 vào hàng chờ” | **Đạt** | API trực tiếp và Chromium nhận `thinking` → `plan` → `done` với `outcome: ready`. `queue.add` dùng kết quả `catalog.search` theo tên bài và nghệ sĩ. Hàng chờ từ `[]` thành `[3]`. Panel hiện đúng một mục Morning Coffee và bài `2` vẫn phát. |
| 123 · “Xóa hàng chờ”, chọn Hủy | **Đạt** | `queue.clear` mở bản xem trước có Morning Coffee và trạng thái hàng chờ trống sau khi xóa. Hàng chờ giữ `[3]` và cùng ID mục trong lúc chờ và sau khi bấm Hủy. |
| 123 · Gửi lại “Xóa hàng chờ”, chọn Xác nhận | **Đạt** | Hàng chờ vẫn là `[3]` khi bản xem trước mở. Sau Xác nhận, hàng chờ thành `[]` và panel báo trống. Bài `2` vẫn phát ở 10,971 giây. |
| 123 · “Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu” | **Đạt** | API tìm kiếm trả HTTP 200, `search_mode: semantic`, thứ tự `[85101, 85102, 85103]`. Catalog xác nhận hai bài đầu có `instrumental: true` và bài đối chứng có `false`. UI xác minh thêm `[85101, 85102]`, phát bài `85101` từ `/api/v1/songs/85101/stream` và đồng hồ tăng từ 0,820 đến 1,110 giây. Hàng chờ còn `[17, 85102]`. |
| 123 · “Bài đang phát là gì?” khi Gemini timeout | **Đạt** | HTTP 200 SSE kết thúc bằng đúng một `done` với `outcome: unavailable`, `provider: local_fallback` và `reason: timeout`. Luồng không gửi kế hoạch. UI báo AI Host chưa thể lập kế hoạch. Bài `2` tiếp tục từ 0,494 đến 1,174 giây. Hàng chờ `[3]` và ID mục giữ nguyên. |

- Ca hồi quy catalog dùng hai bài trùng tên của Hoa và Hòa. Bước kiểm tra bỏ qua bài của Hoa và bản ghi không phát được của Hòa, rồi chọn đúng bản phát được của Hòa ở trang kế tiếp cho cả `player.play` và `queue.add`. Test hợp đồng cũng xác minh đề xuất sai nghệ sĩ bị từ chối.
- Ca hồi quy Chromium giữ luồng mở cho đến khi từng phần trả lời đã hiện. Trong lúc luồng còn mở, đồng hồ bài đang phát tiếp tục tăng. Thứ tự và ID từng mục của hàng chờ giữ nguyên sau `done`.
- Kiểm thử tự động đạt 34 ca Python, 294 ca backend, 166 ca frontend và 26 ca Chromium dùng fixture. Backend bỏ qua 5 ca tích hợp PostgreSQL cần cấu hình riêng. Frontend build thành công.
