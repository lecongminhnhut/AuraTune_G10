# Mẫu kế hoạch kiểm thử PA5

AuraTune, Nhóm 10. Lê Công Minh Nhựt soạn mẫu ở `PA5-02`. Nguyễn Thanh Huy duyệt trước 12:00 ngày 28/12/2026, giờ Việt Nam (UTC+7).

## Mục tiêu và phạm vi

| Trường | Nội dung |
| --- | --- |
| Mục tiêu |  |
| Phạm vi |  |
| Người phụ trách |  |
| Người duyệt |  |

Phần A của đề `docs/PA/PA5-2026.pdf` yêu cầu tối thiểu 5 UC, mỗi UC ít nhất 10 ca. Kế hoạch nhóm dự kiến 84 UC và 840 ca. Tra `PA5-13` trong kế hoạch cục bộ `docs/management/pa5/ke-hoach.md`. Ghi rõ phần việc được kiểm, cách rà ca Spec Kit và tiêu chí kiểm đúng chức năng AI. [Mô hình use case](../../../requirements/use-case-model.md).

## Tính năng và phân công

| Mã nhóm chức năng | Mã tính năng | Mã UC | Số ca dự kiến | Người thực hiện | Nguồn |
| --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |

Chủ tính năng soạn và chạy ca của mình. Nguyễn Thanh Huy tổng hợp. Dẫn danh mục UC và ca đã duyệt ở cột `Nguồn`. [Mẫu ca kiểm thử](test-case.md).

## Môi trường và công cụ

| Môi trường | SHA / Bản build | Phiên bản dữ liệu | Chế độ | Công cụ và phiên bản | Cách chạy hoặc lệnh | Minh chứng |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |

Ghi hệ điều hành, trình duyệt, phiên bản runtime và các dịch vụ cần chạy. Ở `Phiên bản dữ liệu`, ghi seed, catalog hoặc bộ dữ liệu đã chốt. Với ca AI, ghi thêm model khi áp dụng. Có thể chạy thủ công hoặc dùng test tự động có phép kiểm và kết quả theo từng mã ca. [Báo cáo chạy cục bộ ngày 16/12/2026](../../../test/local-validation-2026-12-16.md).

## Lịch chạy

| Đợt | Lịch chạy (UTC+7) | Mã UC | Người thực hiện | Người duyệt | Mốc chạy lại |
| --- | --- | --- | --- | --- | --- |
| 1 |  |  |  |  |  |
| 2 |  |  |  |  |  |

## Điều kiện bắt đầu và kết thúc

| Trường | Điều kiện cần xác nhận | Minh chứng |
| --- | --- | --- |
| Điều kiện bắt đầu | Bộ ca đã được duyệt. Chốt bản build, dữ liệu, tài khoản thử và quyền cần dùng. Đợt 2 có kết quả kiểm tra nhanh ứng viên theo `PA5-27`. |  |
| Điều kiện kết thúc | Đối chiếu kết quả của từng mã ca, bug của mọi lượt Fail và các lượt retest. Ghi riêng ca Chưa chạy, Bị chặn và việc cần xử lý. Xác nhận sẵn sàng theo tiêu chí `PA5-38`. |  |

Ghi kết quả và dẫn minh chứng theo [mẫu lượt chạy](test-execution.md#cach-dan-minh-chung). Nối các lượt Fail với [mẫu báo cáo lỗi](bug-report.md) và chốt số liệu bằng [mẫu tổng hợp](test-summary.md).
