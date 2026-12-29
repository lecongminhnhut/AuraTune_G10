# PA5-27 · Kiểm tra nhanh bản ghép trước đợt 2

Nguyễn Thanh Huy thực hiện, Lê Công Minh Nhựt duyệt. Dự kiến 03/01/2027 trước 15:00 UTC+7 sau PA5-13, PA5-24 và PA5-26. Chưa có kết luận về ứng viên.

## Trước khi chạy

1. Ghi SHA ứng viên, SHA triển khai thực tế của từng dịch vụ và SHA main nếu dùng staging. Ghi ngày giờ, máy, OS, trình duyệt, đầu ra âm thanh, cấu hình autoplay, seed, catalog, index, model và trạng thái nhà cung cấp. Đối chiếu `git diff --name-only <sha-dot-1> <sha-ung-vien>` cùng thay đổi cấu hình.
2. Từ backend ứng viên, ghi HTTP và phản hồi đã lọc của `GET /api/health`. Kiểm profile và quyền với hai listener độc lập, artist và admin thử. Mở media có quyền sử dụng và kiểm đoạn tải, âm thanh, thời gian. Chỉ dùng môi trường và tài khoản thử đã cấp.
3. Ghi từng dòng bằng URL bằng chứng, SHA, mode, giờ và actual. Với lỗi, ghi UC bị tác động, mã bug, người gỡ và mốc retest. Chuyển sự cố chặn cho Hoàng để theo dõi Jira. Bảo vệ thông tin đăng nhập và URL ký số trong ảnh, log.

| Nhóm | Chủ | Luồng chính và dấu hiệu kiểm chứng | Kết quả và bằng chứng |
| --- | --- | --- | --- |
| 010 | Khoa | Đăng nhập A, tải lại, đối chiếu profile, đăng xuất và thử vào trang riêng. | Chưa chạy |
| 020 | Huy | Mở Home, lọc Charts theo tuần và thể loại, so ID và thứ hạng, bấm Play trên thẻ. | Chưa chạy |
| 030 | Đăng | Tìm tiêu đề có dấu rồi truy vấn ngữ nghĩa, xác minh ID, mode và trang đích. | Chưa chạy |
| 040 | Huy | Phát, pause, phát tiếp, tua vùng mới, so HTTP 206, lời, đồng hồ và đầu ra loa. | Chưa chạy |
| 050 | Huy | Ghim lượt kế, đổi thứ tự, lưu playlist, tải lại và đọc đúng thứ tự ID. | Chưa chạy |
| 060 | Khoa | Tạo playlist thử, thêm bài và đối chiếu quyền đọc bằng B sau tải lại. | Chưa chạy |
| 070 | Khoa | Nghe đủ ngưỡng, kiểm đúng một lượt của A và không lộ qua B. | Chưa chạy |
| 080 | Đăng | Mở album từ URL, so danh sách và thứ tự phát thực tế với catalog. | Chưa chạy |
| 090 | Hoàng | Mở Studio bằng artist thử, đối chiếu bài công khai và quyền sửa với listener. | Chưa chạy |
| 100 | Nhựt | Xem gợi ý A và B, đổi mood, so ID khả dụng và kiểm nguồn trả về. | Chưa chạy |
| 110 | Hoàng | Mở chức năng quản trị bằng admin thử, kiểm listener bị từ chối cùng chức năng. | Chưa chạy |
| 120 | Nhựt | Gửi yêu cầu thêm bài, ghi stream đến sự kiện kết thúc, kiểm đúng một ID mới trong hàng. | Chưa chạy |

## Quyết định theo UC

Đối chiếu [danh mục](case-index.csv) và [điều kiện](test-plan.md). Ghi từng UC đủ điều kiện, UC bị chặn, ID đợt 1 phải retest và lý do. Đổi xác thực cần kiểm lại quyền ở 040, 060, 090 và 110. Đổi player cần kiểm lại 020, 040, 050, 070, 080 và hành động 120. Nếu đổi catalog hoặc index, kiểm lại tìm kiếm và gợi ý. Nếu provider lỗi, cô lập những ca phụ thuộc và tiếp tục các ca còn đủ điều kiện. Chờ Nhựt duyệt trước khi mở đợt 2.
