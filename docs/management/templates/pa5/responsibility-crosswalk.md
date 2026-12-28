# Mẫu bảng đối chiếu trách nhiệm PA5

AuraTune, Nhóm 10. Lê Công Minh Nhựt phụ trách mẫu ở `PA5-01`. Nguyễn Khánh Đăng duyệt trước 12:00 ngày 28/12/2026, giờ Việt Nam (UTC+7).

## Đầu ra và mã PA5

Tra mã PA5 và các việc hỗ trợ ở mục 6.4 và 6.5 của kế hoạch cục bộ `docs/management/pa5/ke-hoach.md`. Đối chiếu tên và phạm vi tám đầu ra với [Project Plan, mục 2.4.5](../../../proposal/project_plan.md).

`PA5-01` và `PA5-04` áp dụng cho cả tám đầu ra theo G1.

| Mã đầu ra | Đầu ra | Mã PA5 | Việc hỗ trợ theo rubric |
| --- | --- | --- | --- |
| D-29 | Test Plan có phạm vi, môi trường, lịch, phân công và điều kiện bắt đầu, kết thúc. | `PA5-02`, `PA5-11`, `PA5-13` | `PA5-12` |
| D-30 | Bộ ca kiểm thử. Kế hoạch nhóm đặt 840 ca cho 84 UC, có ca kiểm tính năng AI và phần rà ca Spec Kit. | `PA5-02`, `PA5-05` đến `PA5-09`, `PA5-14` đến `PA5-18`, `PA5-39` | `PA5-13`, `PA5-19` đến `PA5-21`, `PA5-23`, `PA5-28` đến `PA5-30`, `PA5-32`, `PA5-53` |
| D-31 | Kết quả chạy ca, báo cáo lỗi và tổng hợp Pass/Fail theo tính năng. | `PA5-02`, `PA5-28` đến `PA5-32`, `PA5-38`, `PA5-39` | `PA5-13` đến `PA5-16`, `PA5-18` đến `PA5-21`, `PA5-23`, `PA5-27`, `PA5-45`, `PA5-47`, `PA5-49`, `PA5-50`, `PA5-53` |
| D-32 | Sản phẩm cuối có đủ 12 nhóm chức năng triển khai theo Spec Kit và tích hợp trên `develop`. | `PA5-05` đến `PA5-12`, `PA5-19` đến `PA5-23`, `PA5-26`, `PA5-27`, `PA5-38`, `PA5-53` đến `PA5-56` |  |
| D-33 | Demo trực tiếp khoảng 15 phút, qua đủ 12 nhóm chức năng và có phần trình bày của năm thành viên. | `PA5-03`, `PA5-12`, `PA5-24`, `PA5-27`, `PA5-46`, `PA5-51`, `PA5-53` đến `PA5-56` | `PA5-26`, `PA5-38`, `PA5-41` |
| D-34 | Reflective Report có phần chung và năm đoạn tự đánh giá, mỗi đoạn 3 đến 5 câu. | `PA5-03`, `PA5-33` đến `PA5-37`, `PA5-40` | `PA5-44` |
| D-35 | Tài liệu PA1 đến PA5, gồm sơ đồ kiến trúc, khớp mã nguồn bản cuối. | `PA5-41` đến `PA5-45`, `PA5-47` | `PA5-40`, `PA5-50` |
| D-36 | `PA5-Group10.zip` có Markdown/PDF, mã nguồn, bộ tệp Spec Kit, hồ sơ kiểm thử, AI Usage Report và Git log. | `PA5-03`, `PA5-25`, `PA5-47` đến `PA5-50`, `PA5-52`, `PA5-57` | `PA5-13`, `PA5-39` đến `PA5-45` |

## Dòng mẫu D-29 / PA5-13

Sao chép cấu trúc dòng dưới đây khi lập bảng ở `PA5-04`. Khi nhiều người cùng góp cho một đầu ra, tra phân công từng mã PA5 và nhóm chức năng của từng người. [Phân công thành viên](personal-plan.md)

| Mã PA5 | Mã đầu ra | Đầu ra | Người phụ trách | Người duyệt | Mốc | Ngày tạo | Ngày giao | Hạn bàn giao | Việc tiên quyết | Mã Jira | Trạng thái | Nguồn | Ngày hoàn tất | Minh chứng | Người nhận bàn giao |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `PA5-13` | D-29 | `docs/test/pa5/test-plan.md`, danh mục 84 UC, phiên bản thử đợt 1 và lịch chạy hai đợt cho 840 ca. | Nguyễn Thanh Huy | Lê Công Minh Nhựt | M1 |  |  | 30/12/2026 12:00 | `PA5-02`, `PA5-05` đến `PA5-12` | Chờ xác nhận | Dự kiến | Mục `PA5-13` trong `docs/management/pa5/ke-hoach.md` và `docs/management/pa5/ke-hoach/huy.md`. [Project Plan, mục 2.4.5](../../../proposal/project_plan.md). |  |  | Các chủ tính năng nhận Test Plan để chốt bộ ca ở PA5-14 đến PA5-18 và chạy ca theo đợt. |

## Quy ước chung

- Ghi một dòng cho mỗi mã `PA5-XX`, với một `Người phụ trách` và một `Người duyệt` khác người. Nếu nhiều người góp cùng đầu ra, ghi phần của từng người theo mã việc đã giao. Nếu một việc phục vụ nhiều đầu ra, ghi đủ các mã ở `Mã đầu ra`.
- Việc chính chưa bắt đầu ghi `Dự kiến`. Việc dự phòng chưa kích hoạt ghi `Dự phòng`. Khi bắt đầu, dùng `Đang làm`, kể cả lúc chờ duyệt. Ghi `Bị chặn` khi thiếu điều kiện để tiếp tục và `Quá hạn` nếu việc đã qua hạn mà còn mở. Dùng `Hoàn thành` khi người duyệt xác nhận minh chứng.
- Với mã chưa xác minh, ghi `Chờ xác nhận`. Dùng `Mã PA5` và `Nguồn` để tra việc. Thái Hoàng cập nhật `Mã Jira` ở `PA5-04`.
- Ghi `Ngày tạo` và `Ngày giao` theo Jira hoặc hồ sơ phân công. Dùng ngày `dd/mm/yyyy`, thêm giờ `HH:mm` khi có. Dẫn `Nguồn` đến mục kế hoạch hoặc tài liệu đối chiếu. Điền `Minh chứng` khi có PR, kết quả kiểm thử hoặc biên bản để dẫn. Ghi `Ngày hoàn tất` khi người duyệt xác nhận minh chứng.

Quy tắc phân công và duyệt việc theo [Team Contract, mục 5](../../team-contract.md#5-accountability-and-performance) và [Constitution, nguyên tắc III và IV](../../../../.specify/memory/constitution.md).
