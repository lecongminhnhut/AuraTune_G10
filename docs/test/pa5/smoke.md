# PA5-27 · Kiểm tra nhanh bản ghép trước đợt 2

Nguyễn Thanh Huy thực hiện, Lê Công Minh Nhựt duyệt. Dự kiến 03/01/2027 trước 15:00 UTC+7 sau PA5-13, PA5-24 và PA5-26. Chưa có kết luận về ứng viên.

## Chạy bằng một lệnh

```sh
node docs/test/pa5/local-stack/start.mjs            # cửa sổ 1. Máy demo thêm --studio --cloudinary --data demo
# cửa sổ 2: dịch vụ AI với các giá trị start.mjs in ra, thêm khóa Gemini cho nhóm 120
node src/frontend/e2e/pa5-smoke.spec.js             # cửa sổ 3, khoảng 40 giây
node src/frontend/e2e/pa5-smoke.spec.js --record    # ghi bằng chứng và cột kết quả của bảng dưới
```

Lệnh đi luồng chính của 12 nhóm trên trình duyệt thật. Với `--record`, lệnh từ chối ghi nếu `src` có thay đổi chưa commit hoặc hệ thống đang chạy từ thư mục khác. Nhóm 120 chỉ tính **Đạt** khi Gemini thật trả lời. Loa, màn hình cảm ứng, đăng nhập Google và Facebook, email, tải lên Cloudinary vẫn kiểm tay.

## Trước khi chạy

1. Ghi SHA ứng viên, SHA triển khai thực tế của từng dịch vụ và SHA main nếu dùng staging. Ghi ngày giờ, máy, OS, trình duyệt, đầu ra âm thanh, cấu hình autoplay, seed, catalog, index, model và trạng thái nhà cung cấp. Đối chiếu `git diff --name-only <sha-dot-1> <sha-ung-vien>` cùng thay đổi cấu hình, lần lượt với SHA của từng đợt nhỏ trong đợt 1.
2. Từ backend ứng viên, ghi HTTP và phản hồi đã lọc của `GET /api/health`. Kiểm profile và quyền với hai listener độc lập, artist và admin thử. Mở media có quyền sử dụng và kiểm đoạn tải, âm thanh, thời gian. Chỉ dùng môi trường và tài khoản thử đã cấp.
3. Ghi từng dòng bằng URL bằng chứng, SHA, mode, giờ và actual. Với lỗi, ghi UC bị tác động, mã bug, người gỡ và mốc retest. Chuyển sự cố chặn cho Hoàng để theo dõi Jira. Bảo vệ thông tin đăng nhập và URL ký số trong ảnh, log.

Luồng chính của 12 nhóm chạy trên E2. Phần cần nhà cung cấp thật chạy trên E3 và ghi kết quả riêng trong cùng ô: Google, Facebook và email ở 010, Gemini ở 060 và 120. Upload lên Cloudinary ở 090 chạy trên E2 với `--cloudinary`. [Môi trường](test-plan.md#environments)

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

Đối chiếu [danh mục](case-index.csv) và [điều kiện](test-plan.md). Ghi từng UC đủ điều kiện, UC bị chặn, ID đợt 1 phải retest và lý do. Phạm vi kiểm lại theo từng loại thay đổi nằm trong [bảng của Test Plan](test-plan.md#defects-and-retests). Nếu provider lỗi, cô lập những ca phụ thuộc và tiếp tục các ca còn đủ điều kiện. Chờ Nhựt duyệt trước khi mở đợt 2.
