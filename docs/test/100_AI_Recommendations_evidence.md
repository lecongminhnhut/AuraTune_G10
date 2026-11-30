# Kết quả kiểm thử AI Recommendations 100

Nhánh `fix/100-recommendations-real-catalog`, ngày 30-11-2026. Các ca chạy thật dùng API Express, trình duyệt Chromium và Supabase qua PostgREST. Các ca 102–103 chạy với FastAPI đang phục vụ, sau đó dùng một backend trỏ đến cổng AI không có dịch vụ để kiểm tra fallback. Supabase cục bộ chạy PostgreSQL và PostgREST bằng CLI với các migration của repo và dữ liệu kiểm thử. Hai tài khoản tạm dùng trên Supabase dùng chung đã được dọn sau khi chạy.

## 101 · Phân tích lịch sử nghe

| Ca kiểm thử | Môi trường | Kết quả |
| --- | --- | --- |
| Đối chiếu lịch sử tài khoản A bằng truy vấn dữ liệu, API và tab Thống kê tại `/history` | Supabase dùng chung và Supabase cục bộ | **Qua.** Ba lượt nghe cộng thành 240 giây. API trả Soundtrack hạng 1 với 150 giây và Soul-RnB hạng 2 với 90 giây. UI hiện 4 phút và cùng thứ hạng. |
| Mở lại tab sau khi ghi thêm một lượt Soul-RnB 135 giây qua API lịch sử | Supabase dùng chung và Supabase cục bộ | **Qua.** 375 giây, UI hiện 6 phút. Soul-RnB lên hạng 1 với 225 giây, Soundtrack hạng 2 với 150 giây. |
| Tài khoản B có lịch sử trống và gửi kèm `user_id` của A. Gọi API khi chưa đăng nhập | Supabase dùng chung và Supabase cục bộ | **Qua.** B nhận số liệu rỗng và thấy thông báo chưa đủ dữ liệu. Khách nhận HTTP 401. |
| Contract, tổng hợp lịch sử, quickstart và component HistoryPage | Mock | **Qua.** Nằm trong các bộ kiểm thử tự động bên dưới. |

## 102 · Đề xuất cá nhân hóa

| Ca kiểm thử | Môi trường | Kết quả |
| --- | --- | --- |
| Xếp hạng catalog theo lượt nghe từ 30 giây, bài thích và nghệ sĩ theo dõi | Supabase cục bộ và FastAPI | **Qua.** Hai tài khoản có dữ liệu khác nhau nhận thứ tự khác nhau. Kiểm tra mốc 29/30 giây, `limit=50`, bốn loại thực thể và lọc theo loại. Thử gửi `user_id` của tài khoản kia vẫn nhận kết quả của người gọi. Khách nhận HTTP 401. |
| Kiểm tra ID duy nhất, bài ẩn, bài đã xóa, bài bị quản trị hạn chế và playlist riêng tư | Supabase cục bộ và FastAPI | **Qua.** Mục không khả dụng bị loại khỏi kết quả. API chi tiết mở được album và nghệ sĩ được đề xuất. Ca ID thiếu trong catalog và ID lặp từ dịch vụ xếp hạng cũng qua với mock. |
| Xếp hạng bài hát và album từ schema đang dùng | Supabase dùng chung và FastAPI | **Qua.** API trả ID catalog thật và đánh dấu kết quả là cá nhân hóa. |
| Tài khoản mới, xóa lịch sử và dịch vụ AI không kết nối được | Supabase dùng chung và Supabase cục bộ | **Qua.** Tài khoản trống hoặc vừa xóa nhận `COLD_START`. Ca cục bộ xác nhận lượt thích và theo dõi vẫn còn sau khi xóa, và tài khoản B vẫn nhận đề xuất cá nhân hóa. Khi AI mất kết nối, API trả `AI_SERVICE_UNAVAILABLE` cùng các bài phổ biến và Home hiện banner. |
| Contract, cách ly tài khoản, hydrate catalog, timeout và lỗi HTTP 500 từ AI | Mock | **Qua.** Gồm cả hai ca hỏng dịch vụ được mô phỏng. |

Lịch sử trống dùng danh sách phổ biến, kể cả khi tài khoản còn lượt thích hoặc theo dõi. Với tài khoản đã có lịch sử, lượt dưới 30 giây không được gửi cho bộ xếp hạng. Home yêu cầu loại bài hát với giới hạn 5 theo luồng Home hiện có. API hỗ trợ cả bốn loại.

## 103 · Đề xuất theo tâm trạng và ngữ cảnh

| Ca kiểm thử | Môi trường | Kết quả |
| --- | --- | --- |
| Đổi `chill` sang `focus`, chọn `workout` và bấm chip thay thế | Supabase dùng chung và Supabase cục bộ, API và UI | **Qua.** Danh sách đổi theo tag. `workout` trả 0 mục và 3 tag thay thế. Bấm `#focus` mở lại kết quả phù hợp. Khách nhận HTTP 401. Hai tài khoản nhận kết quả catalog theo tag mình gửi. |
| Playlist phù hợp và đổi tag khi yêu cầu trước đang chờ | Supabase cục bộ, FastAPI và Chromium | **Qua.** API trả bài hát và playlist công khai phù hợp. Card mở trang chi tiết playlist. Khi yêu cầu `study_work` bị giữ lại để mô phỏng mạng chậm, kết quả cũ không thay thế trạng thái `workout` đang chọn. |
| Dịch vụ AI không kết nối được | Supabase dùng chung và Supabase cục bộ, API và UI | **Qua.** API đánh dấu `is_service_degraded` và lấy kết quả khớp từ catalog. UI hiện thông báo, tag thay thế và lối tắt khám phá. |
| Contract, taxonomy, cách ly cache theo phiên, mục trùng hoặc không khả dụng, timeout và lỗi HTTP 500 từ AI | Mock | **Qua.** Nằm trong các bộ kiểm thử tự động bên dưới. |

Catalog hiện có dùng thể loại để khớp tag. Với playlist chưa gắn tag trực tiếp, ít nhất một nửa số bài khả dụng phải khớp. Bản ghi có tag trực tiếp dùng các tag đó. Hai bộ xếp hạng 102–103 chạy trong FastAPI bằng metadata catalog, nên các ca này không cần Gemini.

## Các bộ kiểm thử tự động

| Bộ kiểm thử | Kết quả |
| --- | --- |
| Backend liên quan 101–103, gồm API contract, quickstart, dịch vụ, bảo mật và lỗi dịch vụ | 77 qua với mock. |
| Frontend liên quan 101–103, gồm HistoryPage, RecommendationFeed, MoodChipBar và MoodDiscoverySection | 20 qua với mock. |
| Backend toàn bộ, chạy cô lập Supabase và AI | 280 qua, 5 ca concurrency của tính năng follow bỏ qua vì lệnh này chưa cấu hình PostgreSQL riêng cho suite đó. |
| Frontend toàn bộ bằng `npm test` | 154 qua. |
| `py -3.13 -m pytest -q src/ai-service/tests` | 26 qua, gồm 2 ca mới kiểm tra 102 và 103 với dữ liệu đầu vào kiểm thử. |
| Frontend `npm run build` | Thành công. Vite báo một bundle JS lớn hơn 500 kB. |

## Điều kiện trên Supabase dùng chung

- View `artist_profile_public` dùng cho trang chi tiết nghệ sĩ chưa có. Ca 102 trả và mở nghệ sĩ đã qua trên Supabase cục bộ khi có migration 003–004 và dữ liệu công khai.
- Tại thời điểm kiểm tra, Supabase dùng chung chỉ có playlist riêng tư và chưa có playlist chính thức công khai để đối chiếu. Các ca playlist của 102–103 và lọc playlist riêng tư đã qua với dữ liệu kiểm thử trên Supabase cục bộ.
