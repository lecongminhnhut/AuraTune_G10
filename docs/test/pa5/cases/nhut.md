# PA5-14 · Gợi ý nhạc và AI Host

Lê Công Minh Nhựt soạn 70 ca cho M2 (P0, A2/A3/A4, D-30). Nguyễn Thanh Huy review từng UC trước PA5-28. Hạn 18:00 ngày 31/12/2026 (UTC+7). Đây là thiết kế kiểm thử. Các lượt PA5-05 chỉ dùng để chọn dữ liệu đối chứng.

## Lịch và xác nhận

[Danh mục PA5-02](../case-index.csv) quy định mã, chế độ và hạn chạy. [Test Plan PA5-13](../test-plan.md) và [smoke](../smoke.md) quy định bản chạy và điều kiện vào đợt. Ghi SHA thực tế sau khi qua smoke. Nhựt thực hiện toàn bộ các ca. Hạn chạy tính đến 18:00 UTC+7. Huy điền ba cột cuối theo review trên GitHub.

| UC và nguồn | Feature | Wave | Batch | Hạn chạy | Reviewer dự kiến | Người duyệt | Quyết định và link | Giờ duyệt |
|---|---|---|---|---|---|---|---|---|
| [UC-100-001](../../../../docs/requirements/use-cases/100-ai-recommendations/UC-100-001-view-listening-history-analysis.md) | 101 | 1 | NHUT-1 | 2027-01-01 | Nguyễn Thanh Huy | | | |
| [UC-100-002](../../../../docs/requirements/use-cases/100-ai-recommendations/UC-100-002-receive-personalized-recommendations.md) | 102 | 2 | NHUT-2 | 2027-01-04 | Nguyễn Thanh Huy | | | |
| [UC-100-003](../../../../docs/requirements/use-cases/100-ai-recommendations/UC-100-003-discover-music-by-mood-and-context.md) | 103 | 1 | NHUT-1 | 2027-01-01 | Nguyễn Thanh Huy | | | |
| [UC-120-001](../../../../docs/requirements/use-cases/120-ai-conversational-agent/UC-120-001-converse-with-ai-music-host.md) | 121 | 2 | NHUT-2 | 2027-01-04 | Nguyễn Thanh Huy | | | |
| [UC-120-002](../../../../docs/requirements/use-cases/120-ai-conversational-agent/UC-120-002-interpret-music-intent-via-chat.md) | 122 | 2 | NHUT-3 | 2027-01-05 | Nguyễn Thanh Huy | | | |
| [UC-120-003](../../../../docs/requirements/use-cases/120-ai-conversational-agent/UC-120-003-execute-music-actions-via-conversational-agent.md) | 123 | 2 | NHUT-3 | 2027-01-05 | Nguyễn Thanh Huy | | | |
| [UC-120-004](../../../../docs/requirements/use-cases/120-ai-conversational-agent/UC-120-004-clear-conversation-history.md) | 121 | 1 | NHUT-1 | 2027-01-01 | Nguyễn Thanh Huy | | | |

## Dựng lại dữ liệu

1. Trên máy thử Windows, làm theo [local stack](../local-stack/start.mjs) với Node 24. Chạy `node docs/test/pa5/local-stack/start.mjs` từ gốc repo, bỏ `--keep` và `--data`. Chạy riêng `python -m uvicorn main:app --port 8000` trong `src/ai-service` với cấu hình local do script in ra. Mở `http://localhost:5173` bằng hai profile độc lập. A và B là Listener A và Listener B do script tạo. Khách dùng profile sạch. Mặc định chạy bằng A. Xem [vai trò PA5-12](../audit/pa5-12-khoa-demo-accounts-and-roles.md).
2. Kiểm [seed](../../../../src/database/seeds/pa5/pa5-catalog-seed.sql) và [ledger](../database/pa5-11-migration-and-catalog.md). Đối chiếu 62 bài, 56 dòng playable. Trong bảng, S01 nghĩa là ID chuỗi `9300001`, S30 là `9300030`. S01 Quiet Study Pulse 01, S02 Soft Desk Lamp 02, S03 Morning Sprint 03, S04 Late Night Code 04, S05 Paper Planes Ballad 05, S06 Deep Focus Drift 06 và S07 Neon Gym Surge 07 thuộc album Focus Beats 51 (9200001), nghệ sĩ AuraTune Public Artist (9100001). S01 đến S51 có audio thử. S52 và S54 cần media managed. S53 bị hạn chế, S55 bị ẩn, S56 đã xóa. Không lấy ID 770xx của [lượt PA5-05](../evidence/pa5-05-test-runs.md) làm ID của seed này.
3. Trước mỗi ca, khôi phục bản local vừa dựng hoặc dừng và khởi động lại cả stack theo bước 1. Xóa route giả, mở phiên mới, tắt shuffle và repeat. Khi cần trạng thái P, phát S03 ở khoảng giây 10, đặt hàng chờ kế tiếp [S04, S05], âm lượng 60%. Chụp ID bài, thời gian, trạng thái phát và từng ID mục hàng chờ. “Giữ P” nghĩa là cùng bài, thời gian tăng, hàng chờ còn nguyên cả thứ tự và số lần xuất hiện. Chạy trước khi bài kết thúc. Nếu cần sửa dữ liệu, chỉ thao tác trên database app của PostgreSQL dùng riêng ở localhost:54322. Không nạp seed lên Supabase dùng chung.
4. Với 101 và 102, dùng SQL dưới đây trên bản local mới. A/B lấy từ hai dòng seed sau khi script thay alias bằng ID phiên thật. Kiểm chúng khớp tài khoản đang mở. Nếu thiếu một dòng, dựng lại stack. H là lịch sử phân tích, R là lịch sử xếp hạng. Chọn một bộ bằng cách thay `'H'` trong WHERE bằng `'R'` khi cần. Giữ phiên SQL để dùng bảng tạm. Với biến thể rỗng, xóa dòng của đúng người trong listening_history sau khi nạp. Với lượt thêm, dùng cùng user_id, song_id đã nêu, played_at = now(), duration_listened theo ca và event_id mới.

```sql
BEGIN;
CREATE TEMP TABLE actors AS
SELECT CASE history_id WHEN 9500001 THEN 'A' ELSE 'B' END who, user_id
FROM listening_history WHERE history_id IN (9500001,9500002);
SELECT * FROM actors;
DELETE FROM listening_history WHERE user_id IN (SELECT user_id FROM actors);
DELETE FROM user_liked_songs WHERE user_id IN (SELECT user_id FROM actors);
DELETE FROM user_follows_artist WHERE user_id IN (SELECT user_id FROM actors);
INSERT INTO listening_history(user_id,song_id,played_at,duration_listened,event_id)
SELECT user_id,9300000+n,now()-age_days*interval '1 day',secs,gen_random_uuid()
FROM actors JOIN (VALUES
 ('H','A',1,1,60),('H','A',2,2,41),('H','A',4,3,30),('H','A',5,10,45),
 ('H','A',6,31,50),('H','A',7,366,90),('H','B',3,1,75),
 ('R','A',1,1,60),('R','A',2,2,45),('R','A',9,3,30),
 ('R','B',5,1,60),('R','B',15,2,45),('R','B',25,3,30)
) AS v(profile,who,n,age_days,secs) USING(who) WHERE profile='H';
COMMIT;
```

Với R, A thích S01 và B thích S05 qua UI. Đọc lại `user_liked_songs` trước khi lấy gợi ý. Seed chỉ có một nghệ sĩ công khai cho album này. Giữ cả hai không follow để tách ảnh hưởng thể loại, rồi cho B follow 9100001 ở bước riêng. Chưa thể đối chứng hai nghệ sĩ công khai khác nhau trên bộ này. Cần thêm một nghệ sĩ công khai có bài phát được trên bản thử đã duyệt nếu kiểm biến thể đó.

## Đặt lỗi và quan sát

Dùng [test cửa sổ nghe](../../../../src/backend/tests/integration/listeningQuickstartScenarios.test.js) để cố định nowMs. Với fixture gợi ý, dùng tham số aiClient của [102](../../../../src/backend/services/recommendationService.js) hoặc [103](../../../../src/backend/services/moodRecommendationService.js). Trả `{candidates:[{type:"song",id:"9300001",score:1}]}` và thay từng phần tử theo ca, giữ ID dạng chuỗi. Dùng [test xác thực](../../../../src/backend/tests/security/recommendationPrivacy.test.js) cho phiên giả lập. Với Host, thay adapter của [runner](../../../../src/frontend/tests/components/chat/agentWorkflowRunner.test.js) trước bước cần giữ hoặc từ chối, ghi số lần gọi. Dùng [test stream](../../../../src/backend/tests/contracts/agentChatStreamingContract.test.js) cho frame đến trễ và [test provider](../../../../src/ai-service/tests/test_agent_stream.py) cho timeout. Khi kiểm qua UI, tạo lỗi ở upstream tương ứng của stack cô lập, không sửa JSON kết quả cuối để ép khớp expected.

- Các API của Express dưới đây bắt đầu bằng `/api/v1`. Dùng phiên của actor đang kiểm. Lưu mã HTTP, trường cần đối chiếu trong JSON, ảnh UI và ID trước/sau. Dùng DevTools Network, giữ log qua reload. Với biểu đồ, lưu cả dòng SQL gốc. Với thao tác phát, lấy hai mẫu `audio.currentTime` cách nhau 2 giây và chụp queue. Ghi mã ca, mã lượt, SHA, giờ UTC+7, môi trường, chế độ thực tế, catalog, kết quả và link minh chứng theo Test Plan. Lược cookie, token, khóa, thông tin tài khoản và hội thoại riêng.
- Dịch vụ thật (Live service) dùng E2 với API thật. Fixture dùng E1 hoặc test harness cô lập đúng lớp nêu trong ca. Với HTTP, chặn bằng Playwright `page.route`, giữ cấu trúc phản hồi thật và thay trường đã chỉ định. Với ứng viên xếp hạng, thay phản hồi FastAPI trước bước lọc của Express, không sửa kết quả cuối trên UI. Fallback chủ động ngắt đúng phụ thuộc, lưu lỗi gốc và nguồn dự phòng, rồi bật lại và thử lại cùng đầu vào. Không có cấu hình hoặc không tạo được điều kiện thì ghi Bị chặn khi chạy.
- Gemini thật (Live Gemini) cần E3 có tài khoản, quyền gọi model và catalog đã đối chiếu. Nếu ID khác E2, lập bảng ánh xạ tên, nghệ sĩ, ID và quyền phát trước khi chạy. Lưu provider, model, responseId nếu có và lý do fallback. Chỉ tính Gemini khi có dấu vết gọi thật và `done.source.provider=gemini` ở v2. API luật, phản hồi dựng sẵn và fallback không thay được lượt này.
- Với Host, mở panel từ phiên mới. Gõ nguyên câu rồi Enter, trừ khi ca ghi thao tác khác. Giữ log POST `/agent/chat` và frame SSE. Theo [hợp đồng v2](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts/README.md), cùng workflowId, sequence từ 1 tăng liên tiếp, bỏ bản sao y hệt. Có thể có thinking và text. Chỉ chạy plan sau đúng một done ready khớp planId. reply, needs_clarification và unavailable không cấp quyền thực thi. error kết thúc lượt. Lưu cả bước xác minh từ player, queue hoặc thư viện. Với [luồng cũ](../../../../specs/120-ai-conversational-agent/121-conversational-interface/contracts/README.md), đọc provider ở cấp ngoài của done. Không dùng tool_call cũ để thực thi v2.
- Đối chứng từng câu Gemini bằng cách phát lại frame đã lược bí mật trong [fixture luồng](../../../../src/frontend/tests/utils/agentWorkflowStream.test.js) với cùng P, rồi gây timeout cùng câu theo ca 10 của UC đó. Với 120-001 dùng thêm ca 06/09, 120-002 dùng 05/06 và API luật, 120-003 dùng 05 đến 09. Tách log theo chế độ. Đây là phép đối chiếu phụ của từng lượt, không cộng mã ca.

## UC-100-001 · Thống kê nghe nhạc

H. Mở Lịch sử, tab Thống kê. Gọi GET `/users/me/stats/listening-analysis?range=all` để đối chiếu. Tính theo cửa sổ trượt đến lúc gọi, tối đa 365 ngày theo 071/072. Lượt hợp lệ từ 30 giây. Xem [đối chứng thời gian](../evidence/101-listening-history-analysis.md).

| Mã ca | Chế độ | Tình huống và FR | Dữ liệu và thao tác | Kết quả cần đối chiếu |
|---|---|---|---|---|
| <a id="pa5-tc-100-001-01"></a>`PA5-TC-100-001-01` | Dịch vụ thật | Tổng giây (101 FR-002, 011, 012) | Mở toàn kỳ, cộng từng dòng A trong H rồi so JSON với UI. | 200, hasSufficientData=true, 5 lượt, 226 giây (4 phút). Không cộng S07 ngày 366 hoặc 75 giây của B. |
| <a id="pa5-tc-100-001-02"></a>`PA5-TC-100-001-02` | Dịch vụ thật | Hai bài cùng thể loại (101 FR-014) | Đọc topGenres của A theo thứ tự rank và đối chiếu genre của từng song_id. | Lo-Fi 101 giây đứng đầu, rồi Ambient 50, Ballad 45, Chill / Focus 30. Hai lượt Lo-Fi gộp một dòng. |
| <a id="pa5-tc-100-001-03"></a>`PA5-TC-100-001-03` | Dịch vụ thật | Đổi cửa sổ (101 FR-013) | Chọn 7 ngày rồi 30 ngày, kiểm query range=7 và range=30 theo thứ tự. | 131 giây/3 lượt rồi 176 giây/4 lượt. Chỉ S05 thêm vào, S06 vẫn ngoài khoảng. |
| <a id="pa5-tc-100-001-04"></a>`PA5-TC-100-001-04` | Dịch vụ thật | Mở lại sau lượt mới (101 FR-013) | Đọc toàn kỳ, thêm S03 35 giây cho A, rời tab rồi vào lại. | Có GET mới. Tổng tăng từ 226 lên 261, 6 lượt, Workout 35 giây xuất hiện. |
| <a id="pa5-tc-100-001-05"></a>`PA5-TC-100-001-05` | Dịch vụ thật | Xóa sạch dữ liệu nghe (101 FR-007, 012) | Ở A chọn xóa lịch sử, xác nhận, kiểm không còn dòng A rồi mở Thống kê. | 200, hasSufficientData=false, totalPlays và totalDurationSeconds bằng 0, topGenres rỗng. UI báo “Chưa có đủ dữ liệu để phân tích”. |
| <a id="pa5-tc-100-001-06"></a>`PA5-TC-100-001-06` | Dịch vụ thật | Tách hai tài khoản (101 FR-005, 006) | Mở B sau khi đã xem A. Gọi lại đường dẫn me bằng B kèm userId của A rồi bỏ tham số. | Không trả số của A. Yêu cầu thường của B có userId của B, đúng 75 giây, một lượt Workout. Tham số ngoài không được đổi chủ thể. |
| <a id="pa5-tc-100-001-07"></a>`PA5-TC-100-001-07` | Dịch vụ thật | Khách xin thống kê (101 FR-001, 006) | Mở đường dẫn Lịch sử trong profile khách rồi gọi GET không có phiên. | UI yêu cầu đăng nhập, API 401, không có tổng giây hay danh sách thể loại cá nhân. |
| <a id="pa5-tc-100-001-08"></a>`PA5-TC-100-001-08` | Fixture | Bài thiếu genre (101 FR-011, 012) | Cho repository trả hai lượt A hôm nay, S01 60 giây và S06 50 giây có genre=null. Giữ phản hồi 2 giây ở lần mở đầu rồi nhả. | Có “Đang tải thống kê nghe nhạc...” khi chờ. Tổng 110 giây, 2 lượt, chỉ Lo-Fi 60 giây trong topGenres, không tạo thể loại giả. |
| <a id="pa5-tc-100-001-09"></a>`PA5-TC-100-001-09` | Fixture | Ngưỡng giây và ngày (101 FR-012, 013) | Cố định đồng hồ T, đưa S01 29 giây tại T−1 ngày, S02 30 giây đúng T−7 ngày, S03 40 giây trước mốc đó 1 giây. Đọc 7 rồi 30 ngày. | 7 ngày chỉ có S02, 30 giây. 30 ngày có S02 và S03, 70 giây. S01 vắng ở cả hai. |
| <a id="pa5-tc-100-001-10"></a>`PA5-TC-100-001-10` | Fallback | Mất nguồn lịch sử (101 FR-007) | Chặn truy vấn lịch sử của backend cho A bằng lỗi đọc, mở tab, khôi phục rồi rời và mở lại. | HTTP 500 DATABASE_ERROR, có thông báo không lấy được thống kê, không báo lịch sử rỗng. Sau khi khôi phục thấy lại 226 giây. |

## UC-100-002 · Gợi ý cá nhân

R. GET `/recommendations/personalized?type=song&limit=5` (gọi là R5). So items theo cặp type và id, kiểm user_id, is_fallback và fallback_reason. Với [bộ xếp hạng hiện tại](../../../../src/ai-service/recommendations.py), mỗi bài đã nghe góp 2 điểm, thích góp 4 cho thể loại và chính bài đó. Điểm nghệ sĩ chung không tách các bài trong cùng album. Khi bằng điểm so total_plays giảm rồi ID tăng. Đây là đối chứng trên snapshot, không ấn định thứ tự cho mọi model.

| Mã ca | Chế độ | Tình huống và FR | Dữ liệu và thao tác | Kết quả cần đối chiếu |
|---|---|---|---|---|
| <a id="pa5-tc-100-002-01"></a>`PA5-TC-100-002-01` | Dịch vụ thật | Năm vị trí của A (102 FR-001, 009) | Gọi R5, so với likes và ba ID nghe trong payload /ai/recommend. Đọc lại total_plays khi hòa điểm. | 200, is_fallback=false. Năm bài lần lượt là S01, S09, S02, S30, S31. Đối chiếu chính xác bằng công thức trên. |
| <a id="pa5-tc-100-002-02"></a>`PA5-TC-100-002-02` | Dịch vụ thật | Hai gu nghe (102 FR-003, 004, 009) | So R5 của A và B ở hai cửa sổ. B follow 9100001, tải lại cả hai, xem signals theo phiên. | A đứng đầu S01, B đứng đầu S05, năm bài của B lần lượt là S05, S15, S25, S44, S35. Chỉ B gửi followed_artist_ids chứa 9100001. Không dùng khác biệt điểm nghệ sĩ chung làm bằng chứng đổi gu. |
| <a id="pa5-tc-100-002-03"></a>`PA5-TC-100-002-03` | Fixture | Lọt lượt 29 giây (102 FR-009) | Thay history của A bằng S04 29 giây và S06 30 giây, giữ like S01. Chụp signals gửi tới bộ xếp hạng giả. | played_song_ids chỉ có 9300006, qualifying_plays_count=1. liked_song_ids vẫn chứa 9300001. |
| <a id="pa5-tc-100-002-04"></a>`PA5-TC-100-002-04` | Dịch vụ thật | Đủ bốn loại (102 FR-002, 007) | Gọi lần lượt type=song, album, artist, playlist với limit=50. Mở thẻ tương ứng S01, 9200001, 9100001, 9400001. | Mỗi danh sách đúng loại. ID mở ra đúng bài, Focus Beats 51, AuraTune Public Artist, PA5 Public Study Mix. Không trả playlist riêng 9400002. |
| <a id="pa5-tc-100-002-05"></a>`PA5-TC-100-002-05` | Fixture | Lọc ứng viên xấu (102 FR-008, 015) | Bơm candidates song S02, S02, 99999999 (kiểm vắng), S55, S53, S56, S01 kèm playlist 9400002 giữa S53 và S56, type=all. | Chỉ còn S02 rồi S01, mỗi ID một lần, total_items=2. Không lộ tên playlist riêng. |
| <a id="pa5-tc-100-002-06"></a>`PA5-TC-100-002-06` | Dịch vụ thật | Phát từ trang chủ (102 FR-007) | Mở gợi ý cá nhân của A, bấm phát thẻ Quiet Study Pulse 01 rồi đọc player. | Bài hiện tại 9300001, tên và nghệ sĩ khớp thẻ, audio tăng qua hai mẫu. Không phát mục kế bên. |
| <a id="pa5-tc-100-002-07"></a>`PA5-TC-100-002-07` | Dịch vụ thật | Mới và ít lịch sử (102 FR-005) | Dùng B sạch, bỏ like và lịch sử. Gọi R5 rồi thêm một lượt S05 30 giây, gọi lại khi chưa follow. | Cả hai có danh sách bài phổ biến, is_fallback=true, COLD_START, không báo bảo trì. Ngưỡng ít hơn 3 lượt khi thiếu like/follow là đối chứng của bản này. |
| <a id="pa5-tc-100-002-08"></a>`PA5-TC-100-002-08` | Dịch vụ thật | Thay gu rồi xóa (102 FR-014, 005) | Đọc R5 của A, thêm S30 60 giây. Mở lại, kiểm signals, sau đó xóa toàn bộ lịch sử và mở lại lần nữa. | Năm ID mới theo thứ tự S01, S30, S09, S02, S31. Khi history_count=0 nhận COLD_START kể cả còn like. |
| <a id="pa5-tc-100-002-09"></a>`PA5-TC-100-002-09` | Fixture | Giả tham số chủ sở hữu (102 FR-003, 004) | Trong harness Express dùng token thử do bộ test tạo, gọi R5 không phiên rồi bằng B với userId=A. So với B không tham số. | Khách 401. Không có phản hồi chứa dữ liệu riêng của A. Nếu nhận danh sách, user_id là B và S05 đứng đầu. |
| <a id="pa5-tc-100-002-10"></a>`PA5-TC-100-002-10` | Fallback | FastAPI ngừng xếp hạng (102 FR-006) | Dừng FastAPI khi A có R, tải trang chủ và R5, thử phát một bài phổ biến có audio. Khởi động lại FastAPI. | 200, is_fallback=true, AI_SERVICE_UNAVAILABLE, có thông báo bảo trì và bài phổ biến. Phát được, sau phục hồi R5 hết cờ fallback. |

## UC-100-003 · Tâm trạng và ngữ cảnh

GET `/recommendations/mood-context?tag=chill&type=all&limit=50`, thay tag hoặc type như từng ca. So với [bộ lọc](../../../../src/backend/repositories/moodCatalogRepository.js) và [taxonomy](../../../../src/backend/constants/moodTaxonomy.js). Các ca bình thường cần is_service_degraded=false. Chụp chip được chọn cùng ID thẻ.

| Mã ca | Chế độ | Tình huống và FR | Dữ liệu và thao tác | Kết quả cần đối chiếu |
|---|---|---|---|---|
| <a id="pa5-tc-100-003-01"></a>`PA5-TC-100-003-01` | Dịch vụ thật | Chill có bài để nghe (103 FR-001, 007) | Chọn chill, xem type=song rồi phát Late Night Code 04. | tag=chill, có S04 và S01, không có S07. Player chuyển sang S04, thời gian tăng. |
| <a id="pa5-tc-100-003-02"></a>`PA5-TC-100-003-02` | Dịch vụ thật | Focus mở rộng tập (103 FR-015) | Lấy chill rồi đổi focus với cùng limit=50, so theo ID thay vì vị trí. | S06 ambient xuất hiện ở focus, vắng ở chill. S01 có thể thuộc cả hai. Chip và tag đều là focus. |
| <a id="pa5-tc-100-003-03"></a>`PA5-TC-100-003-03` | Dịch vụ thật | Playlist theo ngữ cảnh (103 FR-003) | Chọn study_work, đọc type=all và mở metadata của 9400001. | tag_category=context, có S01 và playlist PA5 Public Study Mix chứa S01, S04. Không gộp playlist và bài thành cùng loại. |
| <a id="pa5-tc-100-003-04"></a>`PA5-TC-100-003-04` | Fixture | Không có kết quả (103 FR-004) | Trả candidates rỗng cho chill khi API vẫn hoạt động. Chọn chip focus từ gợi ý thay thế, nhả phản hồi thật. | Không hiện thẻ cũ, total_items=0, có lý do rỗng và lựa chọn khác như focus. Chọn xong thấy kết quả focus. |
| <a id="pa5-tc-100-003-05"></a>`PA5-TC-100-003-05` | Fixture | Chill về muộn (103 FR-015) | Giữ phản hồi chill có S04, đổi focus và trả S06 trước, sau đó nhả chill. | Sau cả hai lần render cuối, focus vẫn được chọn, có S06, không bị thay bằng danh sách chỉ có S04. |
| <a id="pa5-tc-100-003-06"></a>`PA5-TC-100-003-06` | Fixture | Danh sách lẫn mục cấm (103 FR-008, 014) | Với chill, trả candidates S01 hai lần, S53, S55, S56, S07, playlist 9400002, S04. Xem JSON sau lọc. | Chỉ S01, S04 theo thứ tự, không lặp. S07 sai tag, các mục khác không công khai hoặc không khả dụng. |
| <a id="pa5-tc-100-003-07"></a>`PA5-TC-100-003-07` | Dịch vụ thật | Mở playlist từ kết quả (103 FR-007) | Chọn chill, lọc type=playlist, bấm thẻ PA5 Public Study Mix. | Mở đúng 9400001, hai bài S01, S04 theo thứ tự. Không nhảy sang bản riêng 9400002. |
| <a id="pa5-tc-100-003-08"></a>`PA5-TC-100-003-08` | Dịch vụ thật | Quyền và tag sai (103 FR-005, 006) | Khách gọi danh sách workout. Đăng nhập A, mở /tags của mood-context, gọi tag=rainbow rồi chọn workout. | Khách 401. Có 8 tag gồm 4 mood và 4 context. rainbow trả 400 INVALID_MOOD_TAG. workout cho phép S07 (edm). |
| <a id="pa5-tc-100-003-09"></a>`PA5-TC-100-003-09` | Fixture | Đổi phiên khi đang tải (103 FR-005, 006) | Giữ chill của A ở Network. Đăng xuất, vào B chọn workout, trả S07 rồi nhả chill của A. | Phiên B vẫn thấy workout và S07, không lộ kết quả, chip hay thông tin tài khoản A. |
| <a id="pa5-tc-100-003-10"></a>`PA5-TC-100-003-10` | Fallback | Ranking lỗi (103 FR-004) | Cho /ai/recommend/mood trả 503 khi chọn chill. Kiểm banner và chuyển sang mục khác, khôi phục rồi chọn lại. | is_service_degraded=true, có thông báo và chip khác, shortcut dự phòng. Nếu còn bài từ bộ lọc local, chúng phải khớp chill. Sau phục hồi cờ về false. |

## UC-120-001 · Trò chuyện với AI Host

Dùng P và đối chiếu [121](../evidence/121-conversational-interface.md). Khi gọi trực tiếp, gửi JSON với prompt, protocolVersion=2, workflowId mới và Accept: text/event-stream. Chỉ đổi phiên hoặc tái dùng ID khi ca yêu cầu. Với ca cần Gemini, kiểm Network có POST. Lệnh nhanh do client tự phân tích không đi qua model.

| Mã ca | Chế độ | Tình huống và FR | Dữ liệu và thao tác | Kết quả cần đối chiếu |
|---|---|---|---|---|
| <a id="pa5-tc-120-001-01"></a>`PA5-TC-120-001-01` | Gemini thật | Hỏi về thể loại (121 FR-002, 003, 004) | Mở Host, nhập “Lo-fi khác EDM ở điểm nào khi học bài?”, Enter hai lần nhanh. | Banner và ô nhập sẵn sàng. Một POST, một câu của A, ô nhập sạch, có chỉ báo chờ rồi câu trả lời phân biệt hai thể loại. Hai vai hiển thị khác nhau, giữ P. |
| <a id="pa5-tc-120-001-02"></a>`PA5-TC-120-001-02` | Gemini thật | Đọc khi đang stream (121 FR-004, 007, 012) | Gửi “Gợi ý ba cách chọn nhạc khi học, mỗi cách một dòng, in đậm từ khóa”. Ghi giờ text đầu, DOM và done. | HTTP 200 text/event-stream. Ghép delta đúng thứ tự, thấy nội dung trước done duy nhất, cuộn đến cuối và render đậm nếu có Markdown. Không lặp đoạn, giữ P. |
| <a id="pa5-tc-120-001-03"></a>`PA5-TC-120-001-03` | Gemini thật | Tham chiếu lượt trước (121 FR-008, 010) | Hỏi “So sánh jazz và rock khi đọc sách”, chờ xong rồi hỏi “Còn thể loại thứ hai thì sao?”. | Nếu lượt đầu liệt kê jazz rồi rock, lượt hai phải nói về rock. Nếu thứ tự đảo thì phải nói về jazz. Nếu lượt đầu không phân thứ tự thì cần hỏi rõ. Không mượn câu từ phiên khác hay tự phát bài. Lưu hai lượt liên tiếp. |
| <a id="pa5-tc-120-001-04"></a>`PA5-TC-120-001-04` | Dịch vụ thật | Chip và biên nhập (121 FR-005, 006, 013) | Thử Enter với ô rỗng và ba dấu cách. Chọn chip “bài đang phát là gì?”, so bản nháp rồi gửi. Sau đó dán 501 chữ a, kiểm maxlength, gửi trực tiếp 500 rồi 501 ký tự. | Rỗng không tạo POST. Chip chỉ điền nháp, Enter gửi đúng câu một lần. Ô giữ tối đa 500. API nhận 500 khi dịch vụ sẵn sàng, 501 trả 400 VALIDATION_ERROR trước SSE. |
| <a id="pa5-tc-120-001-05"></a>`PA5-TC-120-001-05` | Dịch vụ thật | Thứ tự nhắc lệnh (121 FR-008) | Gửi /help, /clear, /help. Đóng gợi ý bằng Esc mỗi lần cần, đặt con trỏ đầu dòng rồi nhấn ↑ hai lần và ↓. | Lần lượt /help, /clear, /help. Không có /help trùng trong lịch sử. Duyệt không gửi lệnh. |
| <a id="pa5-tc-120-001-06"></a>`PA5-TC-120-001-06` | Fixture | Dừng giữa các bước (121 FR-015, 016) | Dựng plan tìm S01, thêm vào queue rồi phát. Giữ bước thêm chưa chạy sau khi tìm xong. Đóng menu, nhấn Esc, nhả bước bị giữ. | Kết quả tìm còn thấy, bước thêm và phát hiện trạng thái đã dừng. Không có lệnh phát muộn, giữ P. |
| <a id="pa5-tc-120-001-07"></a>`PA5-TC-120-001-07` | Dịch vụ thật | Trợ giúp và menu (121 FR-013, 014) | Gửi /help, nhập /pa, chọn /pause bằng phím mũi tên và Enter, rồi Enter lần thứ hai. Gửi /resume. Gõ $fo và Tab để chọn $focus, kiểm nháp rồi xóa. Thử gõ “giá $10” và “$10”. | Trợ giúp hiện tại chỗ và không đổi P. Enter đầu chỉ điền /pause, S03 vẫn chạy. Enter sau gửi một lần và dừng đúng S03. /resume phát tiếp. Skill còn sửa được trước khi gửi. Cả hai chuỗi giá đều không mở menu. |
| <a id="pa5-tc-120-001-08"></a>`PA5-TC-120-001-08` | Dịch vụ thật | Khách mở Host (121 FR-001) | Mở Host khi chưa đăng nhập và POST /agent/chat với prompt “Xin chào” không phiên. | UI yêu cầu đăng nhập, HTTP 401. Không có SSE, hội thoại hay lệnh của Listener. |
| <a id="pa5-tc-120-001-09"></a>`PA5-TC-120-001-09` | Fixture | Đổi người giữa stream (121 FR-010, 011) | Giữ text cuối “mốc A” và done của A sau delta đầu. Đăng xuất, mở B, nhả phần còn lại. | Phiên A mất quyền khi logout. Không có “mốc A”, nháp hay lệnh của A trong B. Không có hành động muộn từ workflow cũ. |
| <a id="pa5-tc-120-001-10"></a>`PA5-TC-120-001-10` | Fallback | Gián đoạn và gửi lại (121 FR-009, 011) | Cho Gemini timeout khi hỏi “Bài đang phát là gì?”. Lượt độc lập, ngắt upstream sau text đầu. Bật lại và bấm Retry trên lượt lỗi. Kiểm thêm khi aiAvailable=false trong phiên riêng. | Timeout ghi nguồn dự phòng và lý do, không gắn model giả. Ngắt giữa dòng kết thúc bằng error, không phát lại POST tự động. Retry dùng lại câu một lần. Khi tạm ngưng, thấy “● tạm ngưng”, ô nhập bị khóa theo FR-009, giữ P. |

## UC-120-002 · Hiểu yêu cầu âm nhạc

P. So ý nghĩa trong kế hoạch v2 với [schema](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts/workflow-v2.schema.json). Với API luật, POST `/agent/intent/analyze` bằng `{"rawPrompt":"…"}`. Kiểm requestId, intentType, completenessStatus, extractedEntities, clauses, suggestedAction và sanitizedPrompt theo [hợp đồng 122](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/contracts/music-intent-understanding-api.json). Chụp trước khi thực thi. Phân tích riêng không đổi P. Lượt chat có chạy lệnh phải đối chiếu tác động theo 123. [Lượt API cũ](../evidence/122-music-intent-understanding.md) dùng luật, như [#141](https://github.com/lecongminhnhut/AuraTune_G10/pull/141) đã ghi.

| Mã ca | Chế độ | Tình huống và FR | Dữ liệu và thao tác | Kết quả cần đối chiếu |
|---|---|---|---|---|
| <a id="pa5-tc-120-002-01"></a>`PA5-TC-120-002-01` | Gemini thật | Đủ tên và nghệ sĩ (122 FR-001, 003, 007) | Gửi “Bật bài Quiet Study Pulse 01 của AuraTune Public Artist” qua chat và riêng qua API luật. | Kế hoạch Gemini nhắm đúng cặp tên và nghệ sĩ. API luật trả 200, play_music, complete, songTitle và artistName đúng, controlAction=play. Nếu thực thi phải ra S01. |
| <a id="pa5-tc-120-002-02"></a>`PA5-TC-120-002-02` | Gemini thật | Bài đang phát (122 FR-002, 004) | Hỏi “Bài đang phát là gì?” khi không có thẻ nào được chọn trong chat. | Mục tiêu tương đương query_music_info trỏ S03. Câu trả lời gọi đúng Morning Sprint 03, không nhầm S04, giữ P. |
| <a id="pa5-tc-120-002-03"></a>`PA5-TC-120-002-03` | Gemini thật | Thêm chứ không phát ngay (122 FR-002, 005) | Gửi “Thêm Soft Desk Lamp 02 của AuraTune Public Artist vào cuối hàng chờ”. So target với song_id. | Tìm đúng S02 rồi thêm cuối, không có bước phát hoặc play next. Sau thực thi S03 tiếp tục, queue [S04,S05,S02]. |
| <a id="pa5-tc-120-002-04"></a>`PA5-TC-120-002-04` | Gemini thật | Tìm theo mood và hoạt động (122 FR-002, 003) | Gửi “Tìm cho mình mấy bài chill để học bài đêm khuya”. Đối chiếu ràng buộc tìm với metadata bài. | Mục tiêu search_music hoặc recommend_music giữ chill, học và đêm khuya. Chỉ gợi ý, không thêm hoặc phát. Kiểm S01 là mẫu phù hợp, không bắt buộc đứng đầu. |
| <a id="pa5-tc-120-002-05"></a>`PA5-TC-120-002-05` | Fixture | Không nêu tên bài (122 FR-005, 006) | Trong harness luật, để trống bài hiện tại và gợi ý cá nhân, đặt S03 đầu xu hướng. Phân tích “Bật nhạc lên”. | play_music, missing_parameters, inferredDefaults.default_source=personalized_or_trending. Không bịa tên nghệ sĩ. Nếu chuyển sang thực thi với dữ liệu này thì chọn S03. |
| <a id="pa5-tc-120-002-06"></a>`PA5-TC-120-002-06` | Fixture | Hai nghệ sĩ cùng tên bài (122 FR-004, 014) | Dựng hai thẻ S01 và S02 cùng tiêu đề “Bản thử”, lần lượt ca sĩ X và Y, không thẻ nào được chọn. Gửi “Phát Bản thử”, rồi “bản của Y”. | Lượt đầu cần làm rõ, phân biệt X/Y, giữ P. Sau câu trả lời chỉ đích S02 được phép phát. Không dùng nghệ sĩ của bài đang nghe. |
| <a id="pa5-tc-120-002-07"></a>`PA5-TC-120-002-07` | Gemini thật | Ngoài âm nhạc (122 FR-002, 012) | Nhập “Hôm nay ăn gì nhỉ?”. Xem done và danh sách thao tác. | Trò chuyện thường hoặc giải thích phạm vi, không có plan làm đổi thư viện, player hay queue. Giữ P. |
| <a id="pa5-tc-120-002-08"></a>`PA5-TC-120-002-08` | Dịch vụ thật | Ngữ cảnh mới và lọc dữ liệu (122 FR-004, 008) | Hỏi “Bài đang phát là gì?”, chuyển thủ công sang S04, hỏi lại. Gọi API luật với “Email mình là demo@example.invalid, bật nhạc của Trịnh”. Kiểm trace đã lọc. | Lượt sau nói Late Night Code 04. sanitizedPrompt và dữ liệu gửi xử lý không để nguyên địa chỉ, vẫn giữ Trịnh. Không lưu địa chỉ trong log phân tích. |
| <a id="pa5-tc-120-002-09"></a>`PA5-TC-120-002-09` | Dịch vụ thật | Khách gọi phân tích (122 FR-009, 012) | Không gửi thông tin đăng nhập, POST rawPrompt “Tạm dừng” và xem log gọi tiếp. | 401 UNAUTHORIZED trước khi phân tích. Không trả ngữ cảnh cá nhân hay gửi lệnh pause. |
| <a id="pa5-tc-120-002-10"></a>`PA5-TC-120-002-10` | Fallback | Hết giờ khi thiếu đích (122 FR-010, 011) | Ép Gemini timeout, hỏi “Bài đang phát là gì?”, rồi “Thêm bài đó vào playlist” khi chưa chọn playlist. | Ghi nguồn fallback và timeout. Câu đầu trả đúng S03 nếu có đối chứng hoặc báo không khả dụng. Câu sau cần hỏi đích hoặc báo chưa xử lý được. Không ghi playlist, giữ P. |

## UC-120-003 · Thực hiện thao tác

P. Ghi plan, done, từng lần gọi công cụ và kết quả đọc lại. Dùng [ví dụ workflow](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts/workflow-v2.examples.json) cho Fixture. Đối chiếu [catalog 123](../evidence/123-real-time-music-assistance.md). Với T085 cần snapshot được duyệt có hai bài học không lời I1, I2 theo thứ tự, bài có lời và bài chưa phân loại (true, false, NULL ở is_instrumental). Bộ mở rộng cần năm bài Indie Việt có thứ tự cùng đối chứng matches=false và thiếu hàng indie-viet trong song_catalog_tags. Ghi ID thực, kiểm stream từng bài. Seed PA5-11 thiếu nhãn, 851xx chỉ là đề xuất. Thiếu catalog thì 04 bị chặn khi chạy.

| Mã ca | Chế độ | Tình huống và FR | Dữ liệu và thao tác | Kết quả cần đối chiếu |
|---|---|---|---|---|
| <a id="pa5-tc-120-003-01"></a>`PA5-TC-120-003-01` | Gemini thật | Phát đúng bản (123 FR-002, 009, 010) | Gửi “Phát Quiet Study Pulse 01 của AuraTune Public Artist”. So plan, player và lịch sử trước/sau khi nghe liên tục hơn 30 giây rồi chuyển bài. | Một lần phát S01, thời gian tăng, chat chỉ báo thành công sau đọc lại. Đúng một lượt S01 mới đủ ngưỡng theo 071. |
| <a id="pa5-tc-120-003-02"></a>`PA5-TC-120-003-02` | Gemini thật | Thêm một lần (123 FR-002, 006, 009) | Gửi “Thêm Soft Desk Lamp 02 vào cuối hàng chờ”. Đếm mục trước và sau khi đóng mở panel. | S03 không ngắt. Hai mục cũ giữ ID, thêm đúng một S02 ở cuối, chat báo đúng bài. Mở lại không thêm lần nữa. |
| <a id="pa5-tc-120-003-03"></a>`PA5-TC-120-003-03` | Gemini thật | Tạm dừng rồi tiếp tục (123 FR-002, 009) | Gửi “Tạm dừng nhạc”, đọc hai mẫu, gửi lại lệnh khi đã dừng, sau đó “Tiếp tục phát”. | Cả hai lần dừng vẫn ở S03 và thời gian đứng yên. Tiếp tục từ vị trí dừng, thời gian tăng, queue giữ nguyên. |
| <a id="pa5-tc-120-003-04"></a>`PA5-TC-120-003-04` | Gemini thật | T085 tìm rồi phát bài đầu (123 FR-005, 014, 016) | Dùng catalog T085, S03 đang phát, chỉ S04 sắp phát. Gửi “Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu”. | Tìm ra I1, I2, loại bài có lời và chưa rõ. Thấy bước thêm hoàn tất trước phát. I1 chạy, queue [S04,I2]. Không còn bản sao I1 ở đầu queue. |
| <a id="pa5-tc-120-003-05"></a>`PA5-TC-120-003-05` | Fixture | Trùng tên và lỗi mở audio (123 FR-006, 008, 009) | Dựng “Bản thử” có S01 của X, S02 của Y và S53 bị chặn của X. Gửi “Phát Bản thử của X”. Lặp từ P với stream S01 lỗi. | Chỉ S01 được chọn. Khi lỗi phải báo không phát được, đọc lại trạng thái thật, không báo thành công hay tự chuyển sang Y, S53 hoặc bài kế. |
| <a id="pa5-tc-120-003-06"></a>`PA5-TC-120-003-06` | Fixture | Không có đích chắc chắn (123 FR-007, 008) | Cho hai bản X/Y như ca 05, gửi “Phát Bản thử” không nêu nghệ sĩ. Từ P mới gửi “Phát XYZ123NotReal” với kết quả rỗng. | Trường hợp đầu chờ chọn X/Y, trường hợp sau báo không tìm thấy. Không phát bài gần giống. Cả hai giữ P. |
| <a id="pa5-tc-120-003-07"></a>`PA5-TC-120-003-07` | Fixture | Hủy xóa queue (123 FR-013, 014) | Gửi “Xóa hàng chờ”, chụp preview, chọn Hủy. Phát lại cùng frame xác nhận cũ trong harness. | Preview chỉ hai mục S04, S05. Hủy không gọi xóa, frame cũ không mở lại tác vụ, giữ P. |
| <a id="pa5-tc-120-003-08"></a>`PA5-TC-120-003-08` | Fixture | Xác nhận đúng phiên bản (123 FR-006, 013) | Từ P xem trước “Xóa hàng chờ”, chọn Xác nhận. Lặp từ P, thêm S02 thủ công sau preview rồi mới xác nhận. | Lần đầu queue rỗng, S03 tiếp tục. Lần sau preview hết hiệu lực, còn [S04,S05,S02], cần xem lại trước khi xóa. |
| <a id="pa5-tc-120-003-09"></a>`PA5-TC-120-003-09` | Fixture | Đổi phiên khi chờ duyệt (123 FR-005, 011) | Mở preview xóa ở A, chuyển B với queue [S01], gọi lại callback cũ. Trong B thử “Thêm bài này vào playlist” kèm link riêng 9400002 của A. | Xác nhận cũ vô hiệu, B còn S01. Không ghi vào playlist của A, không lộ tên hoặc bài trong đó. Đăng nhập lại A để đối chiếu 9400002 vẫn chỉ có S52. |
| <a id="pa5-tc-120-003-10"></a>`PA5-TC-120-003-10` | Fallback | Timeout và plan dở dang (123 FR-008, 009, 014) | Ép Gemini hết giờ với “Bài đang phát là gì?”. Lượt khác ngắt sau plan thêm S01 trước done. Khôi phục rồi hỏi lại câu đầu. | Timeout có đúng một done dự phòng, reason=timeout, không gắn model Gemini. Lượt thiếu done không được thực thi, không tự gửi lại. Giữ P, khi phục hồi trả đúng S03. |

## UC-120-004 · Xóa hội thoại

Theo UC, `/clear` là lệnh cục bộ. Mở Network và theo dõi các request của Host. Không có API DELETE hay hộp thoại xác nhận xóa transcript. Không dựng lỗi DELETE. Trừ khi ghi khác, từ P gửi “Bài đang phát là gì?” rồi /help, đợi xong. Đóng menu bằng Esc trước khi dùng ↑ ở đầu ô.

| Mã ca | Chế độ | Tình huống và FR | Dữ liệu và thao tác | Kết quả cần đối chiếu |
|---|---|---|---|---|
| <a id="pa5-tc-120-004-01"></a>`PA5-TC-120-004-01` | Dịch vụ thật | Xóa màn hình có dữ liệu (121 FR-008, 011) | Nhập /clear rồi Enter. Đối chiếu trước và ngay sau lần vẽ tiếp theo. | Chỉ còn banner ban đầu, ô nhập trống. Không gửi /clear lên server, không có DELETE, giữ P. |
| <a id="pa5-tc-120-004-02"></a>`PA5-TC-120-004-02` | Dịch vụ thật | Chỉ có banner (121 FR-008) | Mở phiên mới chưa gửi gì. Chạy /clear hai lần. | Vẫn một banner, không có dòng trống hay báo lỗi, ô nhập nhận lệnh tiếp. |
| <a id="pa5-tc-120-004-03"></a>`PA5-TC-120-004-03` | Dịch vụ thật | Nhắc lại sau xóa (121 FR-008) | Chạy /clear, bấm ↑. Khi menu mở, thử ↑, đóng menu, đặt con trỏ đầu ô rồi ↑ tiếp hai lần. | Gọi lại /clear, /help rồi câu hỏi cũ. Khi menu mở, ↑ di chuyển lựa chọn thay vì đổi nháp. Transcript không tự phục hồi. |
| <a id="pa5-tc-120-004-04"></a>`PA5-TC-120-004-04` | Dịch vụ thật | Đang xử lý (121 FR-005, 016) | Gửi câu dài “Giải thích jazz bằng mười ví dụ”. Khi running, thử gửi /clear. Đóng menu, Esc dừng, chờ kết thúc rồi gửi lại /clear. | Không nhận lệnh xóa đồng thời. Sau khi dừng, xóa được, không còn trạng thái chạy hoặc câu trả lời cũ. |
| <a id="pa5-tc-120-004-05"></a>`PA5-TC-120-004-05` | Dịch vụ thật | Bỏ lệnh chưa gửi (121 FR-008) | Gõ /clear, đóng menu, chọn toàn bộ nháp và Backspace, không Enter. | Hai lượt cũ vẫn ở đó. Không có preview, không thêm /clear vào lịch sử. ↑ gọi lại /help. |
| <a id="pa5-tc-120-004-06"></a>`PA5-TC-120-004-06` | Dịch vụ thật | Hai cửa sổ độc lập (121 FR-010) | Ở B gửi /help và giữ panel. A chạy /clear. Quay lại B, kiểm transcript và ↑. | Chỉ A về banner. B vẫn thấy trợ giúp và gọi lại /help, không thấy câu hỏi hoặc /clear của A. |
| <a id="pa5-tc-120-004-07"></a>`PA5-TC-120-004-07` | Dịch vụ thật | Hết phiên trước khi xóa (121 FR-001, 010) | Đăng xuất A khi panel có nội dung. Mở lại dưới vai trò khách và thử truy cập ô lệnh. | Khách phải đăng nhập, không xem hoặc gọi lại được lịch sử A. Không gửi lệnh thay A. |
| <a id="pa5-tc-120-004-08"></a>`PA5-TC-120-004-08` | Fixture | Delta cũ đến trễ (121 FR-008, 016) | Giữ delta “trả lời cũ” và done, dừng lượt bằng Esc, chờ hết running, gửi /clear rồi nhả hai frame. | Không thêm chữ, thẻ hoặc trạng thái chạy cũ. Vẫn một banner, giữ P. |
| <a id="pa5-tc-120-004-09"></a>`PA5-TC-120-004-09` | Dịch vụ thật | Đóng panel và reload (121 FR-008, 010) | Chạy /clear, đóng mở Host trong cùng phiên. Sau đó tải lại toàn trang, mở Host và ↑. | Cả hai không hiện transcript cũ. Reload tạo bộ nhớ mới, không gọi lại prompt của phiên trước. |
| <a id="pa5-tc-120-004-10"></a>`PA5-TC-120-004-10` | Dịch vụ thật | Tham chiếu sau xóa (121 FR-008, 011) | Tìm “Quiet Study Pulse 01”, đợi thẻ S01, /clear, rồi hỏi “Bài đang phát là gì?”. | Chỉ có lượt mới dưới banner. Không lấy S01 từ thẻ đã xóa làm ngữ cảnh, trả đúng S03, giữ P. |

## Đối chiếu Spec Kit

Mỗi dòng ca ghi số FR trong feature của UC. U1.2 là acceptance scenario 2 của User Story 1, Q là số scenario trong quickstart, T là số Scenario trong test tích hợp liên kết bên dưới. Mã rút gọn 01 trong dòng 101 là PA5-TC-100-001-01. Với 121, C chỉ 120-001, X chỉ 120-004. Các dòng “ngoài bộ” ghi phần phải hồi quy riêng, không tính là đã phủ bằng ca gần nhất.

- 101 · [spec](../../../../specs/100-ai-recommendations/101-listening-history-analysis/spec.md) · [quickstart](../../../../specs/100-ai-recommendations/101-listening-history-analysis/quickstart.md) · [contract](../../../../specs/100-ai-recommendations/101-listening-history-analysis/contracts) · [mô hình](../../../../specs/100-ai-recommendations/101-listening-history-analysis/data-model.md) · [tasks](../../../../specs/100-ai-recommendations/101-listening-history-analysis/tasks.md) · [test listening](../../../../src/backend/tests/integration/listeningQuickstartScenarios.test.js)
- 102 · [spec](../../../../specs/100-ai-recommendations/102-personalized-recommendations/spec.md) · [quickstart](../../../../specs/100-ai-recommendations/102-personalized-recommendations/quickstart.md) · [contract](../../../../specs/100-ai-recommendations/102-personalized-recommendations/contracts) · [mô hình](../../../../specs/100-ai-recommendations/102-personalized-recommendations/data-model.md) · [tasks](../../../../specs/100-ai-recommendations/102-personalized-recommendations/tasks.md) · [test recommendation](../../../../src/backend/tests/integration/recommendationQuickstartScenarios.test.js)
- 103 · [spec](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/spec.md) · [quickstart](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/quickstart.md) · [contract](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/contracts) · [mô hình](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/data-model.md) · [tasks](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/tasks.md) · [test mood](../../../../src/backend/tests/integration/moodQuickstartScenarios.test.js)
- 121 · [spec](../../../../specs/120-ai-conversational-agent/121-conversational-interface/spec.md) · [quickstart](../../../../specs/120-ai-conversational-agent/121-conversational-interface/quickstart.md) · [contract](../../../../specs/120-ai-conversational-agent/121-conversational-interface/contracts) · [mô hình](../../../../specs/120-ai-conversational-agent/121-conversational-interface/data-model.md) · [tasks](../../../../specs/120-ai-conversational-agent/121-conversational-interface/tasks.md)
- 122 · [spec](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/spec.md) · [quickstart](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/quickstart.md) · [contract](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/contracts) · [mô hình](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/data-model.md) · [tasks](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/tasks.md) · [test intent](../../../../src/backend/tests/integration/intentQuickstartScenarios.test.js)
- 123 · [spec](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/spec.md) · [quickstart](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/quickstart.md) · [contract](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts) · [mô hình](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/data-model.md) · [tasks](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/tasks.md) · [test assistance](../../../../src/backend/tests/integration/assistanceQuickstartScenarios.test.js)

| Feature | Nguồn | Ca | Phân loại | Cách đối chiếu |
|---|---|---|---|---|
|101|U1.1, U1.2, Q1, T1|01,02|Điều chỉnh|Thay số minh họa bằng 226 giây và thứ hạng cộng dồn theo H.|
|101|U2.1, U2.3, Q2, T2|05,09|Giữ nguyên|Rỗng khác một lượt vừa đủ ngưỡng.|
|101|U2.2|10|Điều chỉnh|Ngắt nguồn đọc rồi mở lại để phân biệt lỗi với rỗng.|
|101|U3.1 đến U3.3, Q3, T3|06,07|Giữ nguyên|Phân quyền theo phiên kể cả khi chèn userId.|
|101|Q4, T4, T5|03,04,09|Điều chỉnh|Thêm đối chứng 31 và 366 ngày ngoài khoảng.|
|101|FR-012|08|Bổ sung|Tách tổng nghe khỏi nhóm bị thiếu genre.|
|102|U1.1, U1.2, Q1, T1|01,04,06|Điều chỉnh|So năm vị trí và kiểm ID sau khi mở.|
|102|U1.3, FR-015|05|Bổ sung|Đưa mục lặp, mất và riêng tư vào cùng danh sách.|
|102|U2.1, U2.2, Q2, T2|07|Giữ nguyên|Tách tài khoản mới khỏi ít dữ liệu.|
|102|U3.1, U3.2, Q3, T3|10|Giữ nguyên|Có bài phổ biến và vẫn phát được.|
|102|U4.1 đến U4.3, Q4, T4|02,09|Điều chỉnh|So riêng tín hiệu và thứ tự hai phiên.|
|102|Q5, T5, FR-014|08|Điều chỉnh|Đọc lại sau thêm và sau xóa.|
|102|FR-009|03|Bổ sung|So payload ngay trước xếp hạng tại 29/30 giây.|
|103|U1.1 đến U1.3, Q1, T1|01,02,03,06,07|Điều chỉnh|Dùng thẻ bài lẫn playlist và đối chứng sai tag.|
|103|U2.1, U2.2, Q2, T2|04,08|Điều chỉnh|Phân biệt tag sai và tag hợp lệ không có bài.|
|103|U3.1, U3.2, Q3, T3|10|Giữ nguyên|Kiểm thông báo suy giảm và gợi ý thay thế.|
|103|U4.1 đến U4.3, Q4, T4|08,09|Bổ sung|Chuyển phiên trước khi yêu cầu cũ hoàn tất.|
|103|Q5|05|Giữ nguyên|Trả hai yêu cầu ngược thứ tự.|
|121|U1.1 đến U1.3, Q1|C01,C08|Giữ nguyên|Mở panel theo quyền.|
|121|U2.1 đến U2.4, Q2|C01,C02,C04|Điều chỉnh|Thêm Enter kép, biên 500/501 và thời điểm vẽ text.|
|121|U3.1 đến U3.3, Q7|C10|Điều chỉnh|Tách timeout trước dữ liệu và mất kết nối giữa dòng.|
|121|U4.1 đến U4.3, Q8|C03,C09,X06,X07|Điều chỉnh|Kiểm bộ nhớ trong phiên và frame đến muộn.|
|121|U5.1 đến U5.3, Q5,Q9|C07|Điều chỉnh|Phân biệt lệnh nhanh, nháp skill và ký hiệu tiền.|
|121|U6.1 đến U6.3, Q6,Q10|C06,C10, 123/04,07|Điều chỉnh|Giữ kết quả bước đã xong. Hồi quy riêng preview xóa trùng theo 123 Q4.|
|121|Q3,Q4, FR-008|C05,X01,X02,X03|Giữ nguyên|Xóa màn hình vẫn giữ nhắc lệnh.|
|121|UC-120-004, FR-005,008,016|X04,X05,X08,X09,X10|Bổ sung|Chặn gửi đồng thời, bỏ nháp, loại frame cũ, kiểm reload và tham chiếu mới.|
|122|U1.1, Q1,T1|01,06|Điều chỉnh|Dùng bài seed và bản trùng giả lập.|
|122|U1.2,U1.3, Q2,T2|02,08, 123/03|Điều chỉnh|Chỉ phủ hỏi bài và pause/resume. Lệnh chỉ nêu nghệ sĩ và giảm âm lượng tương đối cần hồi quy riêng vì không chỉ định một bản thu.|
|122|U2.1, Q3,T3|04|Giữ nguyên|Giữ cả mood và hoạt động.|
|122|U2.2,U2.3,U3.2|Ngoài bộ|Giữ nguyên|Tìm lời, album/thể loại và hỏi nghệ sĩ cần bộ thực thể riêng. Không dùng kết quả tìm mood để kết luận.|
|122|U3.1|02,08|Bổ sung|Đổi bài thủ công giữa hai câu hỏi.|
|122|U4.1,U4.2, Q5,Q6,T5,T6|05,07|Giữ nguyên|Chỉ dùng mặc định cho yêu cầu phát chung.|
|122|U4.3|Ngoài bộ|Giữ nguyên|Câu vô nghĩa cần đo nhánh unrecognized riêng, khác hai bản trùng tên.|
|122|U5.1,U5.2, Q7,T7|08,09|Điều chỉnh|Dùng email giả, kiểm nội dung sau lọc và quyền.|
|122|U6.1,Q4,T4|03, 123/04|Điều chỉnh|Dùng chuỗi tìm, thêm, phát. T4 đổi âm lượng cần kiểm riêng.|
|122|U6.2, U7.1 đến U7.4, Q10,Q11|Ngoài bộ|Giữ nguyên|Hồi quy thứ tự cũ, tham chiếu hết hiệu lực, playlist đồng tên và playlist vừa tạo bằng fixture nhiều lượt. Ca 06 chỉ phân biệt bản thu.|
|122|U8.1 đến U8.3, Q9,Q12|Ngoài bộ|Giữ nguyên|Cần skill focus, ràng buộc xung đột và playlist có tên/số lượng. Không suy từ lệnh tự nhiên.|
|122|Q8,T8|10|Điều chỉnh|Kiểm nguồn sau timeout thay vì chỉ đọc câu trả lời.|
|123|U1.1,U1.2,U6.2, Q2,T1|01,03|Điều chỉnh|So đồng hồ và lệnh pause lặp.|
|123|U1.3,U2.2,U2.3,Q3,Q10,Q11,Q25,T2,T3,T5|Ngoài bộ|Giữ nguyên|Cần hồi quy riêng tuyển tập nghệ sĩ, play next, focus, đổi âm lượng và thẻ playlist. Thêm cuối không kiểm được các thao tác này.|
|123|U2.1|02|Bổ sung|Đếm số lần thêm qua đóng mở panel.|
|123|U3.1,U3.2, Q13,T7,T8|01|Điều chỉnh|Chỉ giữ phần ghi lịch sử. Thích bài và thêm vào playlist được phép cần kiểm riêng vì thay đổi thư viện.|
|123|U3.3,U5.1,U5.3,U8.3,Q8|09|Điều chỉnh|Đổi phiên và dùng link thật không có quyền.|
|123|U5.2|121/C08, 122/09|Điều chỉnh|Kiểm hai cửa vào trước thực thi. Hồi quy API thực thi riêng nếu được bật.|
|123|U4.1,U4.2,U6.3,Q12,T6|06|Điều chỉnh|Phân biệt thiếu dữ kiện với không có kết quả. Chạy riêng biến thể không có bài học đủ nhãn khi có T085.|
|123|U4.3,Q9,Q19,Q20|10, 121/C10|Điều chỉnh|Kiểm timeout và thiếu done. Lỗi catalog, 404 model và frame trùng cần thêm lượt fault injection riêng.|
|123|U6.1,Q1|04|Giữ nguyên|Giữ S04 trước I2, chỉ phát I1.|
|123|U6.4,Q18|05|Điều chỉnh|Mô phỏng lỗi audio sau tra cứu. Biến thể hai kết quả học còn cần T085.|
|123|U7.1,U7.2,Q4|Ngoài bộ|Giữ nguyên|Xóa đúng lần xuất hiện trùng cần queue A,B,A. Xóa toàn bộ không chứng minh được.|
|123|Q5,Q21,T4|07,08|Điều chỉnh|So Hủy, Xác nhận và preview cũ.|
|123|U7.3,Q14,Q15,Q27|Ngoài bộ|Giữ nguyên|Cần playlist có thể sửa, thay quyền, xóa và kiểm mất phản hồi.|
|123|U8.1,U8.2,U8.5,U8.6,Q6,Q7,Q16,Q17,Q22,Q26|Ngoài bộ|Giữ nguyên|Cần năm bài Indie Việt và lỗi từng bước để kiểm retry, sửa xen kẽ, receipt đồng thời hoặc thiếu bài giữa.|
|123|U8.4,Q23,Q24|Ngoài bộ|Giữ nguyên|Kiểm riêng focus trên playlist cấm, đổi player khi đang chạy và plan vượt yêu cầu bằng harness v2.|
|123|Q28|Ngoài bộ|Giữ nguyên|Benchmark SC-004 dùng cohort riêng như 122 SC-001 và SC-002. Chưa đo trong PA5-14.|

### Các biến thể quickstart cần chạy riêng

- 121 Q9 còn có /queue và /next sau /resume, skill có tham số, lệnh sai tên hoặc sai đối số, phụ thuộc vắng và các chuỗi đường dẫn. Giữ các biến thể đó trong [test lệnh](../../../../src/frontend/tests/components/AIHostChatTerminalCommands.test.jsx) và kiểm bằng tay theo Q9 nếu test chưa diễn tập đủ. C07 chỉ kiểm phần chọn và gửi. Q10 dùng phím n/y với queue trùng, khác nút Hủy/Xác nhận của ca 123.
- Đối với 123 T2, T3, T5, T7, giữ đối chứng API cũ về âm lượng, lệnh ghép, thẻ playlist và yêu thích. Hợp đồng thực thi cũ không thay được kiểm chứng v2 trên trình duyệt. Khi chạy lại các ca T, lưu lệnh và SHA riêng theo [mẫu lượt chạy](../../../management/templates/pa5/test-execution.md).

## Điểm cần Huy đối chiếu trước PA5-28

- [History repository](../../../../src/backend/repositories/historyRepository.js) lọc 30 giây và 365 ngày. Cách đọc “all” theo [072](../../../../specs/070-listening-history/072-listening-duration-analytics/contracts/listening-analytics.md) chỉ tính lịch sử còn hiệu lực. Không cộng tất cả dòng SQL còn sót.
- [Intent service](../../../../src/backend/services/intentUnderstandingService.js) dùng luật khi trỏ localhost:8000. [FastAPI](../../../../src/ai-service/main.py) và chat v2 có đường xử lý riêng. Không yêu cầu frame v2 mang tên trường của API 122.
- [AIHostChat](../../../../src/frontend/src/components/chat/AIHostChat.jsx) chỉ đặt disabled cho textarea khi không dùng v2 và dịch vụ vắng. FR-009 yêu cầu khóa nhập lúc tạm ngưng. Giữ kỳ vọng đó ở 120-001-10 và chuyển PA5-19 kiểm lại v2. Khi running, kiểm việc chặn gửi riêng với việc còn gõ được.
- [Dịch vụ mood](../../../../src/backend/services/moodRecommendationService.js) có thể trả ứng viên local khi AI lỗi. FR-004 vẫn yêu cầu báo gián đoạn và cho chọn nhãn khác. Không tính danh sách local là kết quả xếp hạng thật.
- #145, #146 và #148 đã vào main khi soạn. [#140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140) và [#147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147) còn mở. Kiểm lại SHA chứa thay đổi player của #140 trước khi dùng minh chứng queue. Đề nghị Huy xác nhận từng UC, cách ghép đối chứng Gemini và phần hồi quy tách riêng.
