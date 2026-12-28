# Mẫu tổng hợp kết quả kiểm thử PA5

## Phạm vi báo cáo

| Trường | Nội dung |
| --- | --- |
| Khoảng ngày chạy (UTC+7) |  |
| SHA / Bản build |  |
| Phiên bản dữ liệu |  |
| Chế độ |  |
| Người phụ trách |  |
| Nguồn |  |

1. Đếm `Tổng số ca` theo mã duy nhất. Mỗi mã thuộc một UC và một tính năng khi tổng hợp. [Danh mục ca](test-case.md).
2. Chốt trạng thái theo lượt hợp lệ gần nhất của mỗi mã. Đối chiếu bản build, dữ liệu và chế độ. Khi dùng kết quả từ bản build trước, ghi căn cứ theo phần thay đổi. Ca yêu cầu dịch vụ thật cần lượt chạy đúng chế độ.
3. Với ca chưa có lượt hợp lệ, lấy `Chưa chạy` hoặc `Bị chặn` từ [bảng theo dõi](test-execution.md#ca-chua-chay-hoac-bi-chan). Giữ hai số riêng. Tổng số ca bằng `Pass` cộng `Fail`, `Chưa chạy` và `Bị chặn`. Số tính năng đã kiểm là số mã tính năng có ít nhất một ca `Pass` hoặc `Fail` hợp lệ.
4. Trong khoảng ngày báo cáo, đếm riêng theo `Mã lượt chạy`, gồm cả lượt Fail và lượt retest. Dẫn [lịch sử chạy](test-execution.md) và [báo cáo lỗi](bug-report.md) để tra lại.

## Tổng quan

| Số tính năng đã kiểm | Tổng số ca | Pass | Fail | Chưa chạy | Bị chặn | Số lượt chạy |
| --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |

## Theo UC

| Mã nhóm chức năng | Mã tính năng | Mã UC | Tổng số ca | Pass | Fail | Chưa chạy | Bị chặn | Số lượt chạy |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |

## Theo tính năng

| Mã nhóm chức năng | Mã tính năng | Tổng số ca | Pass | Fail | Chưa chạy | Bị chặn | Số lượt chạy |
| --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |

## Ví dụ minh họa

Ca `PA5-TC-010-002-01` có hai lượt chạy trong ví dụ. Kết quả chốt lấy từ lượt retest trên SHA giả lập `0000002`, seed `auth-mh-v1`, chế độ `Dịch vụ thật`. Lượt Fail vẫn có trong lịch sử của bug. [Lượt Fail](test-execution.md#pa5-run-010-002-01-01), [bug](bug-report.md#pa5-bug-010-001), [lượt retest Pass](test-execution.md#pa5-run-010-002-01-02).

| Số tính năng đã kiểm | Tổng số ca | Pass | Fail | Chưa chạy | Bị chặn | Số lượt chạy |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 1 | 1 | 0 | 0 | 0 | 2 |

| Mã nhóm chức năng | Mã tính năng | Mã UC | Tổng số ca | Pass | Fail | Chưa chạy | Bị chặn | Số lượt chạy |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `010` | `011` | `UC-010-002` | 1 | 1 | 0 | 0 | 0 | 2 |

| Mã nhóm chức năng | Mã tính năng | Tổng số ca | Pass | Fail | Chưa chạy | Bị chặn | Số lượt chạy |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `010` | `011` | 1 | 1 | 0 | 0 | 0 | 2 |
