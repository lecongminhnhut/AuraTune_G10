# Mẫu ca kiểm thử PA5

Dùng một hồ sơ cho mỗi `Mã ca` trong danh mục PA5. Giữ mã qua các lượt chạy lại. Lấy `Mã nhóm chức năng` và `Mã tính năng` từ đặc tả UC. Khi rà ca Spec Kit, dẫn đến kịch bản hoặc phép kiểm gốc và ghi phần giữ lại, sửa hoặc bổ sung.

## Thông tin ca

| Trường | Nội dung |
| --- | --- |
| Mã UC |  |
| Mã ca |  |
| Mã nhóm chức năng |  |
| Mã tính năng |  |
| Tên ca |  |
| Người thực hiện |  |
| Điều kiện |  |
| Dữ liệu |  |
| Chế độ |  |
| Ca Spec Kit gốc |  |
| Phần đã sửa hoặc bổ sung |  |

| Bước chạy | Kết quả mong đợi |
| --- | --- |
|  |  |

## Trường bổ sung cho ca AI

| Trường | Nội dung |
| --- | --- |
| Đầu vào AI | Ghi truy vấn, trạng thái đầu vào và dữ liệu dùng để đánh giá. |
| Tiêu chí đánh giá đầu ra | Ghi điều cần kiểm theo ca, chẳng hạn ID hợp lệ, thứ hạng, ý định, hành động hoặc trạng thái ứng dụng. Ghi ngưỡng đạt nếu tiêu chí có ngưỡng. |

Dùng `Dịch vụ thật` khi chạy dịch vụ cần nghiệm thu trên môi trường thử. Dùng `Fixture` khi mô phỏng phần dịch vụ cần kiểm bằng dữ liệu hoặc phản hồi định trước. Dùng `Fallback` khi kiểm hành vi dự phòng. Lượt chạy cần ghi chế độ thực tế để đối chiếu với ca. [Mẫu lượt chạy](test-execution.md).

## Ví dụ minh họa

Mã ca lấy từ kế hoạch cục bộ của Mai Đăng Khoa tại `docs/management/pa5/ke-hoach/khoa.md`. Dữ liệu kiểm thử dưới đây là giả lập.

<a id="pa5-tc-010-002-01"></a>

### PA5-TC-010-002-01

| Trường | Nội dung |
| --- | --- |
| Mã UC | [UC-010-002](../../../requirements/use-cases/010-authentication/UC-010-002-login-with-email.md) |
| Mã ca | `PA5-TC-010-002-01` |
| Mã nhóm chức năng | `010` |
| Mã tính năng | `011` |
| Tên ca | Đăng nhập bằng email hợp lệ và mở Thư viện. |
| Người thực hiện | Mai Đăng Khoa |
| Điều kiện | Trình duyệt đang ở trang Đăng nhập, chưa có phiên. Cơ sở dữ liệu thử có tài khoản người nghe đã đăng ký. |
| Dữ liệu | Tài khoản người nghe mẫu từ seed `auth-mh-v1`. Dùng thông tin đăng nhập của môi trường thử. |
| Chế độ | Dịch vụ thật |
| Ca Spec Kit gốc | [Spec Kit 011, User Story 2, kịch bản 1](../../../../specs/010-authentication/011-local-authentication/spec.md#user-story-2---user-login-priority-p1) |
| Phần đã sửa hoặc bổ sung | Bổ sung bước mở Thư viện và kiểm phiên giữ đúng tài khoản sau khi đăng nhập. |

| Bước chạy | Kết quả mong đợi |
| --- | --- |
| 1. Nhập email và mật khẩu đúng của tài khoản mẫu rồi gửi biểu mẫu đăng nhập. | Trang chủ hiển thị đúng tài khoản người nghe. |
| 2. Mở Thư viện từ Trang chủ. | Thư viện mở được với cùng tài khoản. |

Xem [lượt Fail](test-execution.md#pa5-run-010-002-01-01) và [lượt retest Pass](test-execution.md#pa5-run-010-002-01-02) của cùng mã ca.
