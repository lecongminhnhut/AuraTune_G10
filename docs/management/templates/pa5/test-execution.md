# Mẫu ghi lượt chạy kiểm thử PA5

Ghi một dòng cho mỗi lần thực thi. Giữ `Mã ca` theo [danh mục ca](test-case.md) và cấp `Mã lượt chạy` riêng cho từng lần, kể cả retest. Ghi ngày theo `dd/mm/yyyy` và giờ `HH:mm` nếu có, theo giờ Việt Nam (UTC+7).

## Lượt đã chạy

| Mã ca | Mã lượt chạy | Ngày chạy | Người thực hiện | SHA / Bản build | Phiên bản dữ liệu | Chế độ | Trạng thái | Kết quả thực tế | Minh chứng | Bug ID |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |  |  |

Ghi `Pass` hoặc `Fail` theo kết quả quan sát được. Ghi chế độ đã dùng là `Dịch vụ thật`, `Fixture` hoặc `Fallback`. Với ca AI, lưu cả đầu ra cần so với tiêu chí và trạng thái ứng dụng liên quan. Mỗi `Fail` phải dẫn ít nhất một [Bug ID](bug-report.md).

<a id="ca-chua-chay-hoac-bi-chan"></a>

## Ca chưa chạy hoặc bị chặn

Dùng `Chưa chạy` cho ca còn chờ thực hiện và `Bị chặn` khi thiếu điều kiện để chạy. Ghi một dòng hiện tại cho mỗi mã ca đang chờ, kèm lý do và đầu mối xử lý. Chỉ cấp mã lượt khi đã thực thi ca.

| Mã ca | Trạng thái | Lý do | Điều kiện để chạy | Người thực hiện | Mốc dự kiến |
| --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |

<a id="cach-dan-minh-chung"></a>

## Cách dẫn minh chứng

Đặt tên liên kết theo `Mã lượt chạy` hoặc tên phép kiểm. Dẫn đến đoạn log, ảnh hoặc báo cáo thể hiện kết quả thực tế. Nếu chạy tự động, trỏ đến assertion của từng mã ca. Lược thông tin đăng nhập, token và dữ liệu riêng tư trước khi lưu minh chứng.

## Ví dụ minh họa

Ngày, SHA, seed, lỗi và kết quả dưới đây đều là dữ liệu minh họa.

| Mã ca | Mã lượt chạy | Ngày chạy | Người thực hiện | SHA / Bản build | Phiên bản dữ liệu | Chế độ | Trạng thái | Kết quả thực tế | Minh chứng | Bug ID |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [PA5-TC-010-002-01](test-case.md#pa5-tc-010-002-01) | <a id="pa5-run-010-002-01-01"></a>`PA5-RUN-010-002-01-01` | 31/12/2026 14:00 | Mai Đăng Khoa | `0000001` | `auth-mh-v1` | Dịch vụ thật | Fail | Trang chủ hiện đúng tài khoản. Mở Thư viện thì bị đưa về trang Đăng nhập. | [Phép kiểm phiên ở Thư viện](#minh-chung-run-01) | [PA5-BUG-010-001](bug-report.md#pa5-bug-010-001) |
| [PA5-TC-010-002-01](test-case.md#pa5-tc-010-002-01) | <a id="pa5-run-010-002-01-02"></a>`PA5-RUN-010-002-01-02` | 06/01/2027 14:00 | Mai Đăng Khoa | `0000002` | `auth-mh-v1` | Dịch vụ thật | Pass | Trang chủ hiện đúng tài khoản và Thư viện mở được với cùng tài khoản. | [Phép kiểm phiên sau khi sửa](#minh-chung-run-02) | [PA5-BUG-010-001](bug-report.md#pa5-bug-010-001) |

### Dấu vết phép kiểm giả lập

| Mã lượt chạy | Phép kiểm tài khoản ở Trang chủ | Phép kiểm phiên ở Thư viện |
| --- | --- | --- |
| <a id="minh-chung-run-01"></a>`PA5-RUN-010-002-01-01` | Pass | Fail. Thư viện chuyển về trang Đăng nhập. |
| <a id="minh-chung-run-02"></a>`PA5-RUN-010-002-01-02` | Pass | Pass. Thư viện mở dưới đúng tài khoản người nghe. |
