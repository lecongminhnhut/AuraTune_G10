# PA5-19 | Kiểm tra gợi ý nhạc và AI Host

Lê Công Minh Nhựt phụ trách. Nguyễn Thanh Huy review dự kiến. M2, P0, A4 và B1 (D-32).

## Đối chiếu trước khi sửa

Baseline `b0c659b9ce7cd73814b33696ba6022a6b1cb42c2`. Mã ca dưới đây bỏ tiền tố PA5-TC. Cột quan sát phân biệt kết quả đọc mã với lượt chạy.

| Feature, UC và ca | Điều cần kiểm tra | Quan sát ban đầu và môi trường | Ảnh hưởng, phân loại và xử lý |
|---|---|---|---|
| 101 UC-100-001-01, FR-002 | Tổng giây chỉ tính lịch sử hợp lệ | Repository lọc từ 30 giây, all xét 365 ngày | Sai thống kê nếu lệch biên. Chạy SQL đối chứng E2 |
| 102 UC-100-002-01/10, FR-006 | Phân biệt xếp hạng và dự phòng | Backend kiểm tra lịch sử và tín hiệu trước khi gọi AI | Dễ nhầm nguồn. So sánh A/B trên E2 |
| 103 UC-100-003-05/10, FR-015/004 | Giữ focus khi chill về muộn, có nhãn khác khi lỗi | Component kiểm tra abort và key, có banner khi còn bài local | Có thể chọn nhầm bài. Thử trên Chromium |
| 121 UC-120-001-10, FR-009 | Khóa nhập và gửi khi tạm ngưng | Chromium v2, nhập "xem hàng chờ", đặt aiAvailable=false. Có cảnh báo nhưng disabled trả [false,false] thay vì [true,true] | Confirmed bug. Người nghe vẫn gửi được. Sửa kiểm tra trạng thái khi nhập và gửi |
| 121 UC-120-004, FR-008 | Xóa log, giữ lịch sử phím lên | /clear đặt lại banner và runner trong frontend | Kiểm tra lại trong phiên đang nghe |
| 122 UC-120-002, FR-002/005 | Phân loại và hỏi lại khi thiếu dữ liệu | API phân tích tách khỏi planner v2 | Dễ ghi nhầm nguồn. Đối chiếu API và SSE |
| 123 UC-120-003-04, FR-005/014/016 | I1 phát sau khi thêm, giữ [S04,I2] | PA5-11 chưa có I1/I2 và đối chứng | Missing test data. Blocked trên catalog chính thức, chạy fixture riêng |
| 122 UC-120-002, FR-003/005/006, mở rộng ca 05 | Thiếu tên sau "của" phải hỏi lại | E2 API luật nhận "mở nhạc của" trả complete, artistName="của" | Confirmed bug. Không chuyển tên giả sang phát nhạc |
| 123 UC-120-002-03, FR-002/005 | Thêm S02 vào cuối, giữ bài đang phát | E2 Gemini trả needs_clarification. Bộ phân tích dùng chung không nhận "vào cuối hàng chờ" | Confirmed bug. Thử lại cùng tên và nghệ sĩ, kiểm tra bước queue.add |
| 102/103 UC-100-002-01, FR-008, SC-005 | Chỉ đề xuất bài truy cập được | E2 không có Studio adapter. B nhận 9300052 thứ ba nhưng stream trả 503 | Confirmed bug. Dùng điều kiện phát của catalog trước khi xếp hạng |
﻿﻿
## Lượt chạy ngày 31/12/2026, 09:07 đến 09:32 UTC+7

Bản sửa cuối `62fb7ced50251d87c2c8d7a1fd5b9a9161fc00ea`. [Dữ liệu SQL, ID theo thứ tự, SSE và hàng chờ](runs/2026-12-31-pa5-19.json). Các dòng trong bảng dùng số UC kèm số ca cuối, ví dụ UC-100-003-05 ứng với PA5-TC-100-003-05 trong [bản ca #151](https://github.com/lecongminhnhut/AuraTune_G10/blob/6a7ab75/docs/test/pa5/cases/nhut.md).

Khi fetch, GitHub chưa có develop. [PA5-10 #143](https://github.com/lecongminhnhut/AuraTune_G10/pull/143) chọn gốc dự kiến 6dd50cf và còn chờ người tích hợp. PR này nhắm main theo luồng đang dùng. Main đã có #133, #136, #142, #144, #145 và #149. Các PR #140 (PA5-23), #141, #143, #151 còn mở. Kết quả ghép thử bên dưới tách riêng.

Máy Windows chạy Node 24.13.1, npm 11.8.0, Python 3.13.3, Chromium 156.0.8078.4, Vite 5.4.21. Cài npm ci theo lockfile. Môi trường Python riêng có FastAPI 0.170.8, Uvicorn 0.58.0, google-genai 3.12.0 và torch 2.16.0+cpu. Python hệ thống thiếu torch, test semantic rơi vào keyword_fallback. Chạy lại với đủ dependency đã qua.

PA5-13 --check qua 16 kiểm tra có dòng ok. PostgreSQL nhúng 17.12, PostgREST 14.1, [41 migration và baseline](../database/pa5-11-migration-and-catalog.md), pa5-fixture-v1 và test-audio.sql. DB có 62 bài, 56 bài thuộc view phát được, ứng dụng liệt kê 54. Backend /api/health trả 200. Chromium đăng nhập A, mở album 9200001, stream 9300001 trả 206, thời lượng 155 giây, đồng hồ chạy. FastAPI /health báo online và có khóa. Số 10 bài và 6 playlist trong health là catalog nội bộ AI. API gợi ý nhận catalog do backend gửi.

## Kết quả theo tính năng

### 101 và 102

Giữ một lượt seed sẵn của mỗi listener. Thêm sáu dòng vào listening_history cho từng người với event_id riêng. Theo thứ tự, số ngày trước lúc nạp là 1, 2, 3, 4, 364, 366 và duration_listened là 29, 30, 31, 42, 55, 65. A lặp ba ID 9300001 đến 9300003, B lặp 9300016 đến 9300018. Dùng ON CONFLICT DO NOTHING. Hai bên đều có ít nhất ba lượt đủ 30 giây.

- SQL theo user_id và GET /api/v1/users/me/stats/listening-analysis?range=all cùng cho A 278 giây/5 lượt (Lo-Fi 247, Workout 31), B 338/5 (Ballad 180, Pop 85, Lo-Fi 42, Indie Pop 31). Nghệ sĩ 9100001 có tổng 278 và 338 tương ứng. Lịch sử B vẫn tính 180 giây của 9300052.
- Fixture findListeningAnalysis cố định now ở 00:00 UTC ngày 31/12. 29/30/31 giây cho 0/30/31. Lượt 30 giây tại mốc now trừ 365 ngày, lệch -1/0/+1 ms cho 0/30/30. Sau now 1 ms và listener rỗng cho 0. Không tái hiện lỗi cửa sổ hay lẫn dữ liệu.
- GET /api/v1/recommendations/personalized?type=song&limit=5 trả is_fallback=false. A bắt đầu bằng 9300001, B bằng 9300017. Khi ngắt FastAPI cả hai bắt đầu bằng 9300003 và có AI_SERVICE_UNAVAILABLE. B trước khi nạp thêm nhận COLD_START.
- Lỗi 102 tái hiện trước 62fb7ce. Catalog kiểm tra công khai nhưng bỏ qua khả năng đọc audio Studio. B nhận 9300052 ở vị trí 3, stream 503. [Test catalog](../../../../src/backend/tests/services/recommendationService.test.js) ban đầu nhận true thay vì false. Nay 102/103 gọi isCatalogPlaybackEligible trên bài đã chuẩn hóa trước khi tạo danh sách. Giữ đường phát cũ hợp lệ và adapter thật. Sau sửa, B có 9300016 ở vị trí 3 và 9300038 ở cuối. Cả 10 ID A/B và 6 ID còn lại trong hai danh sách mood trả Range 206, đối chứng 9300052 vẫn 503.

### 103

Chromium giữ phản hồi chill chỉ có 9300004, trả focus chỉ có 9300013 trước rồi nhả chill. Thấy skeleton và nhãn Tập trung. Cả trước lẫn sau khi nhả đều thấy Calm Breath Focus 13. Bấm phát mở đúng /api/v1/songs/9300013/stream. Không tái hiện lỗi FR-015. Khi FastAPI tắt, chill vẫn có năm bài local, is_service_degraded=true và ba lựa chọn focus, late_night, study_work. Component đã có banner và MoodSuggestions cho trường hợp còn bài. Lượt UI bổ sung bên dưới dùng phản hồi HTTP giả lập để kiểm tra các trạng thái lỗi.

### 121 đến 123

- [Regression 121](../../../../src/frontend/e2e/agentSuspension.spec.js) trên Chromium dùng setter của AppStore trong fixture. Điều kiện cũ loại v2 khỏi kiểm tra tạm ngưng. Sau 3d607a9, cả ô nhập và Gửi đều khóa, submit trực tiếp giữ bản nháp, audio chạy tiếp, bật lại gửi được. Đây là trạng thái store. Mất mạng riêng một lượt không tự đặt cờ này. Khi đang chạy vẫn soạn được, nút gửi khóa. Khoảng trắng không gửi được. /clear xóa phần hội thoại, ArrowUp lần đầu nhớ /clear và 9300013 tiếp tục phát.
- [Regression 122](../../../../src/backend/tests/services/intentPlaybackExtraction.test.js) có hai lỗi trước 8554a8e. Mẫu bắt tên chung nhận "của" là nghệ sĩ và "nhạc" là tên bài trong "mở nhạc của ca sĩ Trịnh". Tách ràng buộc nghệ sĩ trước mẫu tên bài. API trả missing_parameters, không có artistName khi thiếu, test giữ Trịnh khi đủ. Nhóm intent qua 24/24. POST /api/v1/agent/intent/analyze dùng rawPrompt. Với localhost:8000 hoặc 127.0.0.1:8000, analyzeIntent đi thẳng vào luật. URL ngoài hai địa chỉ này mới thử /analyze với timeout mặc định 1200 ms. FastAPI trong repo không có route /analyze. "phát bài Nắng ấm xa dần" cho play_music, "thời tiết hôm nay" cho general_chitchat.
- Chat v2 gửi prompt và workflowId qua Express đến /ai/agent/stream. Backend đối chiếu plan với resolveMusicIntent. SSE ready kết thúc lập kế hoạch. Runner ở trình duyệt mới gọi adapter và đọc lại kết quả. Không có frame tool riêng trong các lượt này. Health cấu hình gemini-2.5-flash, done.source trả gemini và gemini-3.5-flash-lite. Chromium hỏi bài hiện tại, nhận player.read và hiển thị đúng Calm Breath Focus 13.
- [Regression 123](../../../../src/backend/tests/contracts/agentWorkflowV2.contract.test.js) trước 8d77e62. Câu "Thêm Soft Desk Lamp 02 của AuraTune Public Artist vào cuối hàng chờ" không khớp mẫu "vào hàng chờ", intent không có steps, UI yêu cầu làm rõ. Bổ sung từ tùy chọn "cuối". Test hợp đồng từ 9 đạt, 1 lỗi sang 10 đạt. Lần chạy sau sửa gặp local_fallback/provider_error sau 3647 ms, không đổi queue. Lượt độc lập 2668 ms nhận catalog.search rồi queue.add, UI xác minh thêm một bài. Player vẫn ở 9300013, giữ đủ 18 bài sắp phát và thêm đúng một 9300002 sau 9300041. Bộ nhớ 50 phần tử bỏ 9300058 ở phần đã phát. Lượt này dùng bài hiện tại khác S03 của ca chính thức.
- [Chromium fixture](../../../../src/frontend/e2e/agentWorkflowPlayback.spec.js) từ C, chờ Q, tìm nhạc học không lời rồi thêm và phát. Kết quả A phát, còn Q,B. [Kiểm tra phân loại và thứ tự](../../../../src/frontend/e2e/agentWorkflowQueue.spec.js) và [lỗi stream, retry](../../../../src/frontend/e2e/agentWorkflowResilience.spec.js) chạy riêng. Gemini thật trả kế hoạch ba bước sau 4201 ms. SQL đếm 0/62 bài có is_instrumental khác NULL, 0 nhãn indie-viet. Chưa có cặp I1/I2 theo thứ tự, bài có lời đối chứng và năm bài Indie Việt kèm true/false/thiếu dòng. Không gán ID 851xx. T085 bị chặn, T086 chưa đủ bằng chứng.

## Kiểm tra UI trên 62fb7ce lúc 09:30 đến 09:32

Bật lại backend và Vite trên cổng 5020 và 5200 với cùng DB riêng. Hai phiên Chromium độc lập hiển thị đúng năm ID đầu của A và B trong JSON trước và sau reload. Bấm thẻ đầu, stream lần lượt trả 206 cho 9300001 và 9300017. Dán 501 ký tự vào AI Host chỉ giữ 500. Chưa kiểm tra đăng xuất rồi đổi tài khoản ngay trong một tab.

Ở /history, giữ phản hồi 900 ms rồi trả HTTP 500 DATABASE_ERROR bằng Playwright. UI hiện "Đang tải thống kê nghe nhạc..." rồi "Không thể tải thống kê." Chuyển tab và mở lại với hasSufficientData=false thấy hướng dẫn nghe thêm. Lượt thứ ba bỏ lỗi, UI hiện lại ba bài của A. Ở trang chủ, trả 503 cho chill thấy banner, trả items rỗng cho focus thấy trạng thái trống. Bấm Năng lượng tải được thẻ bài. Đây là đối chứng UI, không thay cho lỗi DB thật.

[CI 926b588](https://github.com/lecongminhnhut/AuraTune_G10/actions/runs/52886698778) qua cả bốn job frontend, backend, AI service và tích hợp Supabase/Firebase. [Kiểm tra GitHub theo commit của PR #152](https://github.com/lecongminhnhut/AuraTune_G10/pull/152/checks).

## Hồi quy PA5-19

| Bộ chạy | Đạt | Lỗi | Bỏ qua | Bị chặn |
|---|---:|---:|---:|---:|
| frontend npm test | 413 | 0 | 0 | 0 |
| backend npm test | 558 | 0 | 30 | 0 |
| python -m pytest -ra tests | 88 | 0 | 1 | 0 |
| python test_agent.py, thiếu khóa trong tiến trình riêng | 1 | 0 | 0 | 0 |
| Chromium agent*.spec.js, trừ SC-004 | 28 | 0 | 0 | 0 |
| Ghép thử #140, playback và queue | 10 | 0 | 0 | 0 |
| Nghiệm thu catalog T085 | 0 | 0 | 0 | 1 |

Frontend build qua. Không có script lint/type-check riêng trong hai package. Backend chạy NODE_ENV=test và AI_SERVICE_URL trỏ cổng local không có dịch vụ. Khi dùng mặc định 8000 lúc FastAPI đang chạy, hai test outage 102/103 nhận dịch vụ thật và lỗi. Các skip backend gồm kiểm tra DB cần môi trường riêng. Pytest bỏ qua GROUP090_POSTGREST_URL. Backend đã gồm benchmark intent. Không cộng lại các nhóm con. Chromium chạy node --test --test-concurrency=1 e2e/agent*.spec.js sau sửa 121. SC-004 bị hủy sau 120 giây khi chạy chung, chạy riêng --test-name-pattern=SC-004 qua 10/10 cá nhân và 10/10 thịnh hành. Bản ghép thử dùng git merge-tree của baseline với e621ea7e083adb7bb2ba81fe9c8a5258a9448b58, tree dca09b47d8747a2d55f24b1cd4be2109d196fe2b, không có sửa PA5-19. Không cộng các lượt này vào [17 ca PA5-05](pa5-05-test-runs.md) hay 70 ca PA5-28.

## Bàn giao PA5-26

1. Ghim SHA, cài npm ci ở src/database, src/backend, src/frontend. Tạo venv theo CI, cài torch CPU, requirements.txt và pytest. Đặt PA5_STACK_DIR ở thư mục mới riêng. Chạy `node docs/test/pa5/local-stack/start.mjs --check` rồi chạy lại với `--keep` thay cho --check. Launcher khởi động DB, PostgREST, backend và Vite. Không chạy lại thiếu --keep trên thư mục có dữ liệu cần giữ.
2. Trong src/ai-service, truyền SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, INTERNAL_API_KEY và CHROMA_PATH của lượt hiện tại qua môi trường riêng. Dùng GEMINI_API_KEY và GEMINI_MODEL nếu có. Chạy `python -m uvicorn main:app --host 127.0.0.1 --port 8000`. Launcher đặt AI_SERVICE_URL, AI_AGENT_SERVICE_URL, AI_INTENT_SERVICE_URL và VITE_API_BASE_URL. Không lưu đầu ra launcher vào Git.
3. Kiểm tra /api/health, /ai/health và stream Range. Đăng nhập A/B theo PA5-12. Đổi mood, phát, hỏi bài đang nghe, thử thêm S02. So done.source.provider, model, ID đang phát và phần queue phía sau con trỏ. Khi thử mất AI chỉ dừng FastAPI riêng, kiểm tra fallback rồi bật lại. Nếu lỗi, dừng các tiến trình riêng, khởi động --keep và lấy lại biến môi trường. Muốn lặp seed sạch, chọn thư mục mới.
4. Với “phát nhạc của Vũ”, kiểm chat v2 tạo `catalog.collection` cho nghệ sĩ và xác minh catalog có Vũ trước khi demo. API `/agent/intent/analyze` dùng luật riêng. Test phân tích câu không chứng minh Gemini hoặc audio đã chạy. Huy kiểm tra hành vi tạm ngưng, thiếu nghệ sĩ và hàng chờ trên SHA ghép. Đăng xác nhận migration 013, catalog T085 và nguồn audio Studio. Khoa xác nhận tài khoản, quyền và cấu hình trên môi trường demo. Chạy lại 101 loading/empty/error/retry, 102 đổi tài khoản và reload, 103 empty/retry, hội thoại nhiều lượt và cách ly trên trình duyệt của bản ghép. Chưa chốt bản demo hoặc nghiệm thu T086.

## Kiểm lại sau review của Huy

Các thay đổi sau lượt đo ở trên được kiểm bằng test cục bộ. Chưa có lượt Gemini mới cho các câu này.

- “Vào cuối hàng chờ” giữ loại album, playlist hoặc nghệ sĩ, kể cả khi thao tác thêm đi sau bước tìm. Với bài trùng tên, khung chat chờ chọn bản thu trước khi phát.
- API 122 bỏ dấu câu cuối, giữ tên bài có chữ “của” và hỏi lại khi thiếu nghệ sĩ. Chat v2 phân biệt yêu cầu theo nghệ sĩ với tên bài, dùng tìm kiếm ngữ nghĩa cho gợi ý theo hoạt động. Chọn gợi ý chỉ điền ô nhập. Khi tạm ngưng, không gửi lại yêu cầu lập kế hoạch.
- Gợi ý loại bài ngoài Studio thiếu nguồn phát. Kiểm lại catalog và quyền phát trên bản ghép trước khi demo.
