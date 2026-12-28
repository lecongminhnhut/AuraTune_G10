# Mẫu báo cáo lỗi PA5

Lưu một hồ sơ cho mỗi `Bug ID`, gồm cả lỗi đã sửa. Giữ liên kết tới lượt Fail phát hiện lỗi và bổ sung các lượt retest. Thái Hoàng điền `Mã Jira` sau khi xác nhận ticket. Dẫn bằng chứng theo [quy ước minh chứng](test-execution.md#cach-dan-minh-chung).

## Hồ sơ lỗi

| Trường | Nội dung |
| --- | --- |
| Bug ID |  |
| Mã Jira | Chờ xác nhận |
| Mã ca |  |
| Mã lượt chạy |  |
| Mô tả |  |
| Điều kiện |  |
| Bước tái hiện |  |
| Kết quả mong đợi |  |
| Kết quả thực tế |  |
| Mức độ (severity) |  |
| Trạng thái lỗi |  |
| Minh chứng |  |
| SHA bản sửa |  |

Ghi mức độ theo ảnh hưởng. Cập nhật trạng thái khi có bản sửa và sau mỗi lần retest. Xác nhận đã sửa khi ca liên quan Pass trên bản có phần sửa. Giữ các lần thay đổi và kết quả trong nhật ký.

## Nhật ký bản sửa và retest

| Ngày | Thay đổi | SHA / Bản build | Mã lượt chạy | Minh chứng |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |

## Ví dụ minh họa

Lỗi, ngày, SHA và kết quả retest dưới đây là dữ liệu minh họa.

<a id="pa5-bug-010-001"></a>

### PA5-BUG-010-001

| Trường | Nội dung |
| --- | --- |
| Bug ID | `PA5-BUG-010-001` |
| Mã Jira | Chờ xác nhận |
| Mã ca | [PA5-TC-010-002-01](test-case.md#pa5-tc-010-002-01) |
| Mã lượt chạy | [PA5-RUN-010-002-01-01](test-execution.md#pa5-run-010-002-01-01) |
| Mô tả | Thư viện yêu cầu đăng nhập lại ngay sau khi người nghe đã đăng nhập bằng email. |
| Điều kiện | SHA `0000001`, seed `auth-mh-v1`, trình duyệt chưa có phiên. |
| Bước tái hiện | Nhập thông tin đúng của người nghe mẫu và đăng nhập. Từ Trang chủ, mở Thư viện. |
| Kết quả mong đợi | Trang chủ hiển thị đúng tài khoản người nghe. Thư viện mở được với cùng tài khoản. |
| Kết quả thực tế | Trang chủ hiện đúng tài khoản. Mở Thư viện thì bị đưa về trang Đăng nhập. |
| Mức độ (severity) | High |
| Trạng thái lỗi | Đã xác nhận sửa qua retest. |
| Minh chứng | [Phép kiểm phiên ở Thư viện](test-execution.md#minh-chung-run-01) |
| SHA bản sửa | `0000002` |

| Ngày | Thay đổi | SHA / Bản build | Mã lượt chạy | Minh chứng |
| --- | --- | --- | --- | --- |
| 31/12/2026 | Mở bug sau khi ca Fail. | `0000001` | [PA5-RUN-010-002-01-01](test-execution.md#pa5-run-010-002-01-01) | [Phép kiểm thất bại](test-execution.md#minh-chung-run-01) |
| 06/01/2027 | Retest Pass trên bản sửa. Thư viện giữ đúng phiên người nghe. | `0000002` | [PA5-RUN-010-002-01-02](test-execution.md#pa5-run-010-002-01-02) | [Phép kiểm sau khi sửa](test-execution.md#minh-chung-run-02) |
