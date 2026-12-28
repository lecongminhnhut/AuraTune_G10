# Mẫu checklist gói nộp PA5

AuraTune, Nhóm 10. Gói nộp duy nhất là `PA5-Group10.zip`. Thái Hoàng dùng mẫu ở `PA5-25` trong kế hoạch cục bộ `docs/management/pa5/ke-hoach.md`. Khi lập danh mục, đối chiếu phần D của đề `docs/PA/PA5-2026.pdf`. [Project Plan, D-36](../../../proposal/project_plan.md).

| Trường | Giá trị |
| --- | --- |
| Hạn nộp chính thức (UTC+7) | Chờ xác nhận |
| Kênh nộp chính thức | Chờ xác nhận |
| Giới hạn dung lượng | Chờ xác nhận |
| Nguồn thông báo môn | Chờ xác nhận |
| SHA bản demo |  |
| Revision hồ sơ |  |

## Danh mục nguồn

Mở rộng từng dòng thành danh mục tệp khi chốt gói. Ghi đường dẫn nguồn, revision và vị trí trong ZIP nếu vị trí thay đổi. Mỗi tệp có một người chuẩn bị và một người kiểm khác người. Điền minh chứng sau khi kiểm.

| Hạng mục | Đường dẫn nguồn | Người chuẩn bị | Người kiểm | Cách nghiệm thu | Minh chứng nghiệm thu |
| --- | --- | --- | --- | --- | --- |
| Tài liệu PA1 đến PA5 bản cuối | `docs/proposal/`, `docs/requirements/`, `docs/analysis-and-design/`, `docs/design/`, `docs/Changes.md`, `docs/management/team-contract.md`, `docs/weekly-reports/Weekly_Report.md` và các nguồn đã nộp trước đây. | Chủ từng tài liệu | Người duyệt theo từng việc PA5-41 đến PA5-45 | So với danh mục PA1 đến PA4 rồi bổ sung PA5. Kiểm Vision, Proposal, Survey, Project Plan, tài liệu UC, kiến trúc, báo cáo và tài nguyên đi kèm. |  |
| Cặp Markdown/PDF | Từng tệp `.md` và bản `.pdf` tương ứng trong danh mục. | Mai Đăng Khoa | Nguyễn Thanh Huy | Mở cả hai bản. So revision, tiêu đề, ghi công, sơ đồ, ảnh và liên kết. `PA5-47`. |  |
| Kiến trúc và triển khai | `docs/design/architecture/system-architecture.md` và PDF cùng nguồn. | Lê Công Minh Nhựt | Nguyễn Khánh Đăng | So sơ đồ C4, sơ đồ triển khai và dịch vụ với SHA bản demo. `PA5-41`. |  |
| Mã nguồn | `src/`, script, lockfile, migration và các đường dẫn trong danh mục PA5-48. | Nguyễn Khánh Đăng | Lê Công Minh Nhựt | Đủ mã và tệp cấu hình cần thiết để dựng bản đã chốt. Đối chiếu SHA với Git log. |  |
| Artifact Spec Kit và test sinh ra | `specs/`, phần cấu hình Spec Kit cần thiết trong `.specify/` và các test theo đường dẫn trong PA5-48. | Nguyễn Khánh Đăng | Lê Công Minh Nhựt | Đủ spec, plan, tasks và test sinh ra. Đối chiếu danh mục test với từng nhóm chức năng. |  |
| Hồ sơ kiểm thử | `docs/test/pa5/` gồm `test-plan.md`, `test-cases.md`, `test-execution.md`, `bug-report.md`, `test-summary.md` và các PDF cùng tên. | Nguyễn Thanh Huy | Thái Hoàng | Kiểm liên kết UC, ca, lượt Fail, bug và retest. Đối chiếu số liệu và SHA với kết quả chạy. `PA5-39`. |  |
| Reflective Report | `docs/management/pa5/reflective-report.md` và `docs/management/pa5/reflective-report.pdf` đã duyệt, lấy trực tiếp từ thư mục cục bộ. | Thái Hoàng | Lê Công Minh Nhựt | Đủ bốn mục chung và năm phần cá nhân. Mỗi phần cá nhân có 3 đến 5 câu và ví dụ kiểm được. `PA5-40`. |  |
| AI Usage Report | `docs/ai-log/ai-usage-report.md` và `docs/ai-log/ai-usage-report.pdf`, đối chiếu `docs/ai-log/AI_log_1.md` đến `docs/ai-log/AI_log_5.md`. | Thái Hoàng | Lê Công Minh Nhựt | Bao quát cả dự án, có ví dụ về phần AI hỗ trợ và cách kiểm chứng. [Hướng dẫn ghi sử dụng AI](../../../ai-log/README.md). |  |
| Git log | `git-log.txt` hoặc đường dẫn ảnh Git log trong danh mục PA5-48. | Nguyễn Khánh Đăng | Lê Công Minh Nhựt | Lịch sử đọc được đến commit demo. SHA trùng với mã nguồn đóng gói. `PA5-48`. |  |
| Gói nộp | `PA5-Group10.zip` | Thái Hoàng | Mai Đăng Khoa | Giải nén độc lập, so danh mục và mục loại trừ. Ghi checksum của bản đã kiểm. `PA5-49`, `PA5-50`. |  |

## Gom nguồn và kiểm cặp

- [ ] Đối chiếu danh mục với bản nộp PA1 đến PA4 và bổ sung PA5. Kiểm tệp nguồn, bản PDF và tài nguyên mà tài liệu dẫn tới.
- [ ] Thái Hoàng lấy trực tiếp cặp Reflective Report đã duyệt từ `docs/management/pa5/` trên máy. Chép đúng cặp vào cùng đường dẫn trong ZIP và mở lại hai bản.
- [ ] Hồ sơ nộp viết bằng tiếng Anh. Sơ đồ dùng Mermaid. Mỗi PDF xuất từ đúng nguồn Markdown đã duyệt và có bản `.md` đi kèm.
- [ ] Rà dòng Performed by / Reviewed by / Edited by ngay sau từng tiêu đề mục. Kiểm ảnh, sơ đồ, dấu, ngắt trang và liên kết trên PDF.

## Mục cần loại khỏi ZIP

- [ ] Thư mục phụ thuộc như `node_modules/`, môi trường ảo như `venv/` và `.venv/`, thư mục build như `dist/` và `build/`, cache và `.git/`.
- [ ] Bí mật như `.env` chứa cấu hình thật, `credentials.json`, khóa API, token và mật khẩu. Rà cả log, ảnh và bằng chứng đính kèm.
- [ ] Loại bộ mẫu ở `docs/management/templates/pa5/` và các tệp quản lý nội bộ như `ke-hoach.md`, `ke-hoach/` và `lo-trinh-pa5.html`. Trong `docs/management/pa5/`, giữ cặp Reflective Report đã duyệt theo danh mục.

## Giải nén và bàn giao

- [ ] Thái Hoàng đóng gói theo danh mục ở PA5-49 và giao ZIP cho Mai Đăng Khoa.
- [ ] Mai Đăng Khoa giải nén ZIP vào một thư mục mới ở PA5-50. So tên gói, các tệp đã giải nén, SHA mã nguồn, Git log và các mục cần loại. Mở lại các cặp Markdown/PDF và tài nguyên đi kèm, gồm Reflective Report, AI Usage Report và hồ sơ kiểm thử.
- [ ] Ghi ngày kiểm, thư mục giải nén, minh chứng và checksum. Nếu chỉnh ZIP, giải nén lại bản mới và cập nhật checksum.
- [ ] Đối chiếu nơi nộp, hạn và dung lượng với thông báo môn. Lưu biên nhận khi nộp đúng bản đã kiểm ở `PA5-52`.

| Ngày kiểm | Người kiểm độc lập | Thư mục giải nén | Checksum ZIP | Minh chứng kiểm | Biên nhận |
| --- | --- | --- | --- | --- | --- |
|  | Mai Đăng Khoa |  |  |  |  |
