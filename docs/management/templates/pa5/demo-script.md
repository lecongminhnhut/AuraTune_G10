# Mẫu kịch bản demo PA5

AuraTune, Nhóm 10. Lê Công Minh Nhựt soạn mẫu ở `PA5-03`. Thái Hoàng duyệt trước 12:00 ngày 28/12/2026, giờ Việt Nam (UTC+7).

| Trường | Giá trị |
| --- | --- |
| Ngày và giờ demo chính thức (UTC+7) | Chờ xác nhận |
| Địa điểm hoặc liên kết demo | Chờ xác nhận |
| Nguồn thông báo môn | Chờ xác nhận |

## Kịch bản 15 phút

Phần B của đề `docs/PA/PA5-2026.pdf` dành 1 đến 2 phút cho giới thiệu, 10 đến 12 phút cho demo trực tiếp và 2 đến 3 phút cho kỹ thuật. Khung nhóm dùng lần lượt 1:30, 11:00 và 2:30 theo mục 6.10 của kế hoạch cục bộ `docs/management/pa5/ke-hoach.md`.

Các mốc trong bảng là phút và giây tính từ lúc bắt đầu. Chốt màn hình, bí danh và ID dữ liệu cho từng thao tác theo phân công. Trình bày trên ứng dụng, mở sơ đồ từ tài liệu khi giải thích C4. [Team Contract, mục 1](../../team-contract.md#1-team-roles-and-responsibilities).

| Phần | Bắt đầu | Kết thúc | Người trình bày | Mã UC hoặc nhóm chức năng | Thao tác | Kết quả mong đợi | Điểm chuyển vai |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Giới thiệu | 00:00 | 01:30 | Lê Công Minh Nhựt |  | Nêu vấn đề, định vị AuraTune và ba nhóm người dùng. | Người xem hiểu sản phẩm phục vụ ai và giải quyết việc gì. | Mai Đăng Khoa nhận màn hình Đăng nhập. |
| Nghe và lưu nhạc | 01:30 | 02:30 | Mai Đăng Khoa | `010`, `UC-010-002` | Đăng nhập bằng email của Listener A. | Trang chủ mở đúng phiên Listener A. | Nguyễn Thanh Huy nhận cửa sổ Listener A. |
| Nghe và lưu nhạc | 02:30 | 03:35 | Nguyễn Thanh Huy | `020`, `040` | Chọn một bài mẫu trên trang chủ, phát và chuyển màn hình. | Thanh phát giữ đúng bài và thời gian phát tiếp tục chạy. | Nguyễn Khánh Đăng mở Tìm kiếm trên cùng phiên. |
| Nghe và lưu nhạc | 03:35 | 05:05 | Nguyễn Khánh Đăng | `030`, `080`, `UC-030-003` | Tìm bằng mô tả ngữ nghĩa. Tìm album mẫu theo tên, mở danh sách bài và phát album. | Kết quả phù hợp dữ liệu mẫu. Hàng chờ giữ các bài trước đó sau album. | Nguyễn Thanh Huy nhận hàng chờ sau khi phát album. |
| Nghe và lưu nhạc | 05:05 | 06:10 | Nguyễn Thanh Huy | `040`, `050` | Dùng Play Next, đổi thứ tự hàng chờ và lưu thành playlist riêng. | Bản lưu đúng thứ tự, bài đang phát tiếp tục chạy. | Mai Đăng Khoa mở playlist vừa lưu. |
| Nghe và lưu nhạc | 06:10 | 06:45 | Mai Đăng Khoa | `060`, `070` | Mở playlist từ thư viện và xem một lượt nghe đủ điều kiện trong lịch sử. | Playlist và lượt nghe hiển thị đúng cho Listener A. | Lê Công Minh Nhựt nhận phiên Listener A. |
| Gợi ý AI và cộng tác | 06:45 | 08:15 | Lê Công Minh Nhựt | `100`, `120` | Mở gợi ý cá nhân, đổi mood rồi yêu cầu AI Host thêm bài mẫu vào hàng chờ. | Gợi ý đổi theo dữ liệu đã chốt, hàng chờ nhận đúng ID bài. | Mai Đăng Khoa nhận phiên A và mở sẵn phiên B. |
| Gợi ý AI và cộng tác | 08:15 | 10:00 | Mai Đăng Khoa | `060`, `UC-060-011`, `UC-060-012`, `UC-060-014`, `UC-060-016` | Tạo playlist từ prompt, lưu và bật cộng tác. Mời Listener B, thêm một bài bằng phiên B rồi đọc lại ở phiên A. | Listener A thấy playlist đã lưu và thay đổi từ Listener B. | Thái Hoàng chuyển sang cửa sổ Artist. |
| Đăng bài và kiểm duyệt | 10:00 | 11:10 | Thái Hoàng | `090`, `UC-090-005` | Mở hồ sơ nghệ sĩ và Studio, đăng bài mẫu có quyền sử dụng rồi kiểm từ phiên Listener. | Bài xuất hiện và phát được từ phía người nghe. | Thái Hoàng đổi từ Artist sang Admin, giữ ID bài để kiểm. |
| Đăng bài và kiểm duyệt | 11:10 | 12:30 | Thái Hoàng | `110`, `040`, `UC-110-005` | Hạn chế bài bằng phiên Admin, thử phát mới ở phiên Listener rồi khôi phục và kiểm lại. | Phiên Listener bị từ chối phát mới khi bài bị hạn chế và phát được sau khi khôi phục. | Lê Công Minh Nhựt mở sơ đồ C4. |
| Kỹ thuật | 12:30 | 14:10 | Lê Công Minh Nhựt |  | Dùng C4 để lần theo một yêu cầu vừa demo qua React/Vite, Express, FastAPI và các dịch vụ liên quan. | Sơ đồ, công nghệ và luồng dữ liệu khớp bản build. | Nguyễn Khánh Đăng mở hồ sơ Spec Kit của một thay đổi. |
| Kỹ thuật | 14:10 | 15:00 | Nguyễn Khánh Đăng |  | Lần theo một UC Search hoặc Album qua `spec.md`, `plan.md`, `tasks.md`, PR và ca kiểm thử. | Người xem thấy cách yêu cầu được chuyển thành thay đổi đã kiểm. | Chốt demo ở 15:00. |

| Chi tiết cần chốt trước buổi diễn tập | Nội dung |
| --- | --- |
| Lời giới thiệu |  |
| ID bài, album và kết quả tìm kiếm sẽ chỉ trên màn hình |  |
| Prompt, ID bài được thêm và thay đổi cần đọc lại giữa hai phiên |  |
| Sơ đồ C4, thành phần cần chỉ và ví dụ Spec Kit |  |

## Chuẩn bị môi trường

| Hạng mục | Cần ghi | Giá trị đã chốt |
| --- | --- | --- |
| Bản build | SHA, nhánh, môi trường, máy và trình duyệt. |  |
| Tài khoản thử | Bí danh và cửa sổ cho Guest, Listener A, Listener B, Artist và Admin. |  |
| Dữ liệu mẫu | Seed/catalog, ID bài và album, hàng chờ ban đầu, dữ liệu lịch sử và bài mẫu được phép dùng. |  |
| Dịch vụ ngoài | Bí danh môi trường của OAuth, Gemini và lưu trữ media. |  |
| Tài liệu kỹ thuật | Sơ đồ C4 đúng bản chạy và đường dẫn UC/Spec Kit/PR/ca kiểm thử. |  |

## Khi dịch vụ gián đoạn

Chốt dấu hiệu chuyển và điểm quay lại khi diễn tập. Khi đổi cách chạy, người trình bày nêu chế độ đang dùng và ghi lại bước bị ảnh hưởng. `PA5-46`.

| Sự cố | Người xử lý | Thao tác dự phòng | Dấu hiệu chuyển | Bản build, dữ liệu và điểm quay lại |
| --- | --- | --- | --- | --- |
| Gemini hoặc AI Host gián đoạn | Lê Công Minh Nhựt | Dùng fixture hoặc fallback đã diễn tập. Kiểm lại hàng chờ trước khi chuyển tiếp. `PA5-53`. |  |  |
| OAuth gián đoạn | Mai Đăng Khoa | Dùng tài khoản email thử đã chuẩn bị, giữ riêng hai phiên A/B. `PA5-54`. |  |  |
| Cloudinary hoặc phát media gián đoạn | Thái Hoàng | Dùng bản dự phòng cùng SHA với bài mẫu đã kiểm để tiếp tục luồng Listener và Admin. Ghi lại bước đăng bài nếu bị chặn. |  |  |
| Staging hoặc catalog gián đoạn | Nguyễn Khánh Đăng | Chuyển sang snapshot đã kiểm trên cùng SHA và đối chiếu lại ID dự kiến. `PA5-55`. |  |  |
| Máy hoặc âm thanh gặp sự cố | Nguyễn Thanh Huy | Chuyển sang máy hoặc hồ sơ trình duyệt dự phòng cùng SHA. `PA5-56`. |  |  |

Nguyễn Khánh Đăng dùng mẫu ở `PA5-24`. Bấm giờ cả năm người và kiểm đủ 12 nhóm qua ba hành trình. Hồ sơ nộp viết bằng tiếng Anh, dùng Mermaid cho sơ đồ và xuất PDF từ cùng nguồn Markdown.
