# Mẫu kế hoạch cá nhân PA5

AuraTune, Nhóm 10. Mỗi thành viên dùng một bản. Các mốc theo giờ Việt Nam (UTC+7).

| Họ tên | MSSV | Vai trò | Phạm vi |
| --- | --- | --- | --- |
|  | Chờ xác nhận |  |  |

## Phạm vi theo thành viên

| Thành viên | Nhóm chức năng | Tệp kế hoạch cá nhân |
| --- | --- | --- |
| Lê Công Minh Nhựt | `100`, `120` | `nhut.md` |
| Mai Đăng Khoa | `010`, `060`, `070` | `khoa.md` |
| Nguyễn Khánh Đăng | `030`, `080` | `dang.md` |
| Thái Hoàng | `090`, `110` | `hoang.md` |
| Nguyễn Thanh Huy | `020`, `040`, `050` | `huy.md` |

Tra các tệp kế hoạch cá nhân trong thư mục cục bộ `docs/management/pa5/ke-hoach/`. Đối chiếu vai trò và phạm vi trước khi điền. [Team Contract, mục 1](../../team-contract.md#1-team-roles-and-responsibilities).

## Lịch công việc

Lấy mã, mốc, hạn và việc tiên quyết từ kế hoạch tổng thể cục bộ `docs/management/pa5/ke-hoach.md`. Tra đầu ra ở [bảng đối chiếu trách nhiệm](responsibility-crosswalk.md).

| Mã PA5 | Mã đầu ra | Đầu ra | Người phụ trách | Người duyệt | Mốc | Ngày tạo | Ngày giao | Hạn bàn giao | Việc tiên quyết | Mã Jira | Trạng thái | Nguồn | Ngày hoàn tất | Minh chứng | Người nhận bàn giao |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
|  |  |  |  |  |  |  |  |  |  | Chờ xác nhận | Dự kiến |  |  |  |  |

## Chi tiết từng việc

Sao chép phần này cho từng mã trong lịch. Ở cột `Người nhận bàn giao`, ghi người nhận và việc tiếp theo nếu đã có phân công.

| Nội dung | Gợi ý điền | Kế hoạch |
| --- | --- | --- |
| Mã PA5 | Dùng mã đã ghi ở bảng lịch. |  |
| Phạm vi | Ghi mã nhóm chức năng, use case và phần việc cần làm. |  |
| Nguồn cần đọc | Dẫn đến tệp hoặc mục cần đọc, kèm nội dung cần đối chiếu. |  |
| Lịch | Ghi thời điểm dự kiến bắt đầu, mốc kiểm tra và mốc gửi duyệt. |  |
| Việc tiên quyết | Ghi đầu vào cần nhận và điều kiện để bắt đầu. |  |
| Cách thực hiện | Ghi các bước, công cụ và môi trường cần dùng. |  |
| Tiêu chí nghiệm thu | Ghi từng điều kiện, cách kiểm và kết quả cần thấy. |  |

## Quy ước chung

- Ghi một dòng cho mỗi mã `PA5-XX`, với một `Người phụ trách` và một `Người duyệt` khác người. Nếu nhiều người góp cùng đầu ra, ghi phần của từng người theo mã việc đã giao. Nếu một việc phục vụ nhiều đầu ra, ghi đủ các mã ở `Mã đầu ra`.
- Việc chính chưa bắt đầu ghi `Dự kiến`. Việc dự phòng chưa kích hoạt ghi `Dự phòng`. Khi bắt đầu, dùng `Đang làm`, kể cả lúc chờ duyệt. Ghi `Bị chặn` khi thiếu điều kiện để tiếp tục và `Quá hạn` nếu việc đã qua hạn mà còn mở. Dùng `Hoàn thành` khi người duyệt xác nhận minh chứng.
- Với mã chưa xác minh, ghi `Chờ xác nhận`. Dùng `Mã PA5` và `Nguồn` để tra việc. Thái Hoàng cập nhật `Mã Jira` ở `PA5-04`.
- Ghi `Ngày tạo` và `Ngày giao` theo Jira hoặc hồ sơ phân công. Dùng ngày `dd/mm/yyyy`, thêm giờ `HH:mm` khi có. Dẫn `Nguồn` đến mục kế hoạch hoặc tài liệu đối chiếu. Điền `Minh chứng` khi có PR, kết quả kiểm thử hoặc biên bản để dẫn. Ghi `Ngày hoàn tất` khi người duyệt xác nhận minh chứng.

Quy tắc phân công và duyệt việc theo [Team Contract, mục 5](../../team-contract.md#5-accountability-and-performance) và [Constitution, nguyên tắc III và IV](../../../../.specify/memory/constitution.md).
