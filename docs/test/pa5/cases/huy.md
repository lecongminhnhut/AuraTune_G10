# PA5-18 · Home, trình phát và hàng chờ

Nguyễn Thanh Huy · Người duyệt Mai Đăng Khoa · Bản soạn cho 22 UC, 220 ca. [Kế hoạch](../test-plan.md) · [Kết quả](../results/huy.md) · [Đối chiếu Spec Kit, hồi quy và điểm cần duyệt](../audit/pa5-09-home-player-queue.md)

## Cách chạy

Mỗi hàng là một ca độc lập. Tên thao tác là tên ca. Kế thừa người chạy, điều kiện, nguồn và phần bổ sung của UC ngay phía trên. Khởi tạo lại dữ liệu trước mỗi hàng, ưu tiên biến thể trong hàng khi khác với trạng thái ban đầu. Ghi SHA, seed, browser, thiết bị và giờ thực tế. Với ca có nhiều biến thể, lưu từng quan sát.

- Dùng A và B là hai tài khoản thử tách profile, quyền listener. Khách chưa đăng nhập. Chỉ dùng admin thử cho ca ghi rõ vai trò. T1–T51 là bí danh của các ID phát được khác nhau, X là bài bị ẩn. Trên hệ thống chạy trên máy, nạp dữ liệu bằng `start.mjs --data huy`. Đầu tệp [data-huy.sql](../local-stack/data-huy.sql) ghi ID của từng bí danh. Không dùng ID giả trong dịch vụ thật.
- Dùng Chrome trên máy demo, đối chiếu Firefox với điều hướng, focus và F5. Ghi phiên bản thật. Kiểm bề rộng 320, 390, 820 và 1366 px theo ca. Chỉ kết luận về thiết bị cảm ứng hay Web Share khi đã chạy trên thiết bị phù hợp.
- Dùng media thử hợp lệ. Chụp ID, URL đã bỏ tham số nhạy cảm, currentTime, paused, duration, trạng thái cache, autoplay và thứ tự trước và sau. Khi cần phát, lấy hai mẫu cách nhau một giây ngoài khoảng buffering. Khi cần pause, đồng hồ phải đứng yên. Đọc lại dữ liệu sau ghi. Thông báo đơn lẻ chưa xác nhận thành công.
- 174 ca dịch vụ thật, 33 fixture và 13 fallback hoặc lỗi kiểm soát. Với fixture, thay đúng nguồn dữ liệu của ca bằng phản hồi định trước. Với lỗi kiểm soát, cô lập nguồn trong profile thử, ghi kiểu lỗi và khôi phục trước retry. Ghi chế độ thực tế khi chạy. Thiếu điều kiện thì ghi bị chặn.
- Ca 022 dùng lịch sử của A làm đầu vào. So ID trả về và thứ hạng với danh sách khả dụng của 102 trước khi bấm thẻ. Ghi riêng kết quả khi 102 mất kết nối. Không suy diễn kết quả của dịch vụ thật từ danh sách dự phòng.

## Phân bổ

| Nhóm | Đợt 1 | Đợt 2 | Tổng |
| --- | ---: | ---: | ---: |
| 020 | 50 | 0 | 50 |
| 040 | 60 | 40 | 100 |
| 050 | 0 | 70 | 70 |

## UC-020-001 · Duyệt trang chủ

[Đặc tả](../../../../docs/requirements/use-cases/020-home-dashboard/UC-020-001-browse-home-dashboard.md) · Nhóm 020 · [021](../../../../specs/020-home-dashboard/021-home-content-layout/spec.md) · [Quickstart](../../../../specs/020-home-dashboard/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — Mở Home từ một cửa sổ mới. Có phiên khách, A có lịch sử và B không có lịch sử.

**Bổ sung khi đối chiếu Spec Kit** — Làm chậm phản hồi A khi đổi phiên. Lần lượt trả rỗng, 503 một mục và 503 tất cả, sau đó phục hồi và bấm Thử lại.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-020-001-01"></a>`PA5-TC-020-001-01` | Dịch vụ thật | Mở trang chủ ở phiên khách | Thấy các mục công khai, không lộ mục cá nhân. |
| <a id="pa5-tc-020-001-02"></a>`PA5-TC-020-001-02` | Dịch vụ thật | Đăng nhập listener có lịch sử | Trang chủ chào theo tên hiển thị, có lối tắt ngay dưới banner, sau đó là gợi ý cá nhân và mục Nghe gần đây. |
| <a id="pa5-tc-020-001-03"></a>`PA5-TC-020-001-03` | Dịch vụ thật | Mở từ điều hướng chính | Quay lại trang chủ và giữ trạng thái phát. |
| <a id="pa5-tc-020-001-04"></a>`PA5-TC-020-001-04` | Dịch vụ thật | Chọn xem tất cả từ một mục | Tới đúng trang đích. |
| <a id="pa5-tc-020-001-05"></a>`PA5-TC-020-001-05` | Dịch vụ thật | Khách bấm lối tắt cá nhân | Nhận hướng dẫn đăng nhập. |
| <a id="pa5-tc-020-001-06"></a>`PA5-TC-020-001-06` | Dịch vụ thật | Thử trên bề rộng điện thoại và máy tính bảng | Mục và nút thao tác vẫn dùng được. |
| <a id="pa5-tc-020-001-07"></a>`PA5-TC-020-001-07` | Fixture | Một nguồn dữ liệu rỗng | Thông báo phù hợp ở riêng mục đó. |
| <a id="pa5-tc-020-001-08"></a>`PA5-TC-020-001-08` | Fallback | Một mục tải lỗi | Các mục còn lại vẫn hiển thị và có cách thử lại. |
| <a id="pa5-tc-020-001-09"></a>`PA5-TC-020-001-09` | Fallback | Tất cả nguồn tải lỗi | Có thông báo chung và đường khôi phục khi dịch vụ trở lại. |
| <a id="pa5-tc-020-001-10"></a>`PA5-TC-020-001-10` | Fixture | Đổi tài khoản trong lúc tải | Không hiện dữ liệu của phiên trước. |

## UC-020-002 · Phát gợi ý từ trang chủ

[Đặc tả](../../../../docs/requirements/use-cases/020-home-dashboard/UC-020-002-stream-recommended-music-from-home.md) · Nhóm 020 · [022](../../../../specs/020-home-dashboard/022-recommended-content/spec.md) · [Quickstart](../../../../specs/020-home-dashboard/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — A có ít nhất sáu ứng viên 102, một bài ẩn. Khách có playlist công khai.

**Bổ sung khi đối chiếu Spec Kit** — So danh sách ID khả dụng từ 102 và URL khi bấm ảnh so với nút Play. Chuẩn bị playlist 51 bài, một playlist chỉ có bài ẩn và phản hồi 503 riêng cho 102.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-020-002-01"></a>`PA5-TC-020-002-01` | Dịch vụ thật | Listener có lịch sử được thiết lập | Tối đa năm mục khả dụng. Các ID và thứ tự khớp phản hồi đề xuất của A sau lọc. |
| <a id="pa5-tc-020-002-02"></a>`PA5-TC-020-002-02` | Dịch vụ thật | Chọn phát từ thẻ hợp lệ | Nút Play khởi động đúng ID trong thanh dưới, URL và vị trí cuộn giữ nguyên. |
| <a id="pa5-tc-020-002-03"></a>`PA5-TC-020-002-03` | Dịch vụ thật | Mở một mục đề xuất | Bấm ảnh hoặc tiêu đề mở đúng trang chi tiết, khác với nút Play. |
| <a id="pa5-tc-020-002-04"></a>`PA5-TC-020-002-04` | Dịch vụ thật | Khách mở mục gợi ý | Thấy playlist công khai. |
| <a id="pa5-tc-020-002-05"></a>`PA5-TC-020-002-05` | Dịch vụ thật | Chọn Khám phá | Tới trang đích và âm thanh đang phát vẫn tiếp tục. |
| <a id="pa5-tc-020-002-06"></a>`PA5-TC-020-002-06` | Dịch vụ thật | Playlist gợi ý vượt giới hạn | Chỉ nạp 50 mục khả dụng đầu tiên tính cả bài đang phát. |
| <a id="pa5-tc-020-002-07"></a>`PA5-TC-020-002-07` | Fixture | Playlist gồm bài bị ẩn và bài khả dụng | Chỉ phát mục khả dụng. |
| <a id="pa5-tc-020-002-08"></a>`PA5-TC-020-002-08` | Fixture | Phát T1 trước, rồi bấm Phát ở playlist chỉ có bài không khả dụng | Báo playlist chưa có bài phát được. T1 vẫn phát, đồng hồ đi tiếp, hàng chờ trước và sau giống nhau. Không tải nguồn của bài bị ẩn (EF-02). |
| <a id="pa5-tc-020-002-09"></a>`PA5-TC-020-002-09` | Fallback | Dịch vụ gợi ý lỗi, sau đó bấm Phát ở mục phổ biến và ở một playlist phổ biến | Mục đổi tên thành Phổ biến trên AuraTune và có thông báo. Bài đang phát đúng bài đã chọn. Với playlist, bài đầu là bài khả dụng đầu tiên và hàng chờ đúng thứ tự của playlist (EF-01). |
| <a id="pa5-tc-020-002-10"></a>`PA5-TC-020-002-10` | Fixture | Phản hồi đến chậm | Phần còn lại của trang chủ vẫn dùng được. |

## UC-020-003 · Phát lại bài đã nghe gần đây

[Đặc tả](../../../../docs/requirements/use-cases/020-home-dashboard/UC-020-003-replay-recently-played-music.md) · Nhóm 020 · [023](../../../../specs/020-home-dashboard/023-recently-played/spec.md) · [Quickstart](../../../../specs/020-home-dashboard/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — A có thứ tự nghe mới đến cũ T2, T1, T2, X, T3, T4, T5. B chưa nghe.

**Bổ sung khi đối chiếu Spec Kit** — Đếm ID phân biệt, đối chiếu điều hướng 070 và lối tắt cho khách. Sau ca 06 kiểm thêm T039 bằng lịch sử thử có thể xóa.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-020-003-01"></a>`PA5-TC-020-003-01` | Dịch vụ thật | Mở Home với lịch sử mẫu nhiều bài | Chỉ hiện T2, T1, T3, T4 theo thứ tự này, mỗi bài một lần. |
| <a id="pa5-tc-020-003-02"></a>`PA5-TC-020-003-02` | Dịch vụ thật | Chọn một bài còn phát được | Bài đã chọn phát ngay với hàng chờ lấy từ danh sách gần đây. |
| <a id="pa5-tc-020-003-03"></a>`PA5-TC-020-003-03` | Dịch vụ thật | Khách vào Home | Hiện lối tắt playlist gợi ý, không lộ lịch sử của A. |
| <a id="pa5-tc-020-003-04"></a>`PA5-TC-020-003-04` | Dịch vụ thật | Listener có lịch sử rỗng | Có lối tắt playlist gợi ý, không còn mục riêng của tài khoản trước. |
| <a id="pa5-tc-020-003-05"></a>`PA5-TC-020-003-05` | Dịch vụ thật | Chọn xem lịch sử đầy đủ | Mở đúng trang lịch sử. |
| <a id="pa5-tc-020-003-06"></a>`PA5-TC-020-003-06` | Dịch vụ thật | Nghe một bài mới đủ điều kiện rồi quay lại | Thứ tự gần đây cập nhật. |
| <a id="pa5-tc-020-003-07"></a>`PA5-TC-020-003-07` | Fixture | Một bài lịch sử bị hạn chế | Loại X khỏi mục gần đây. Bài hợp lệ tiếp theo thế chỗ nếu còn. |
| <a id="pa5-tc-020-003-08"></a>`PA5-TC-020-003-08` | Fallback | API lịch sử lỗi, chờ thông báo nổi ẩn, bấm Thử lại khi còn lỗi rồi khi đã phục hồi | Mục Nghe gần đây hiện lỗi cố định và nút Thử lại, lối tắt playlist gợi ý vẫn có, các mục Home khác vẫn dùng. Thử lại khi còn lỗi thì lỗi vẫn hiện. Khi phục hồi, T2, T1, T3, T4 thay cho thông báo lỗi. |
| <a id="pa5-tc-020-003-09"></a>`PA5-TC-020-003-09` | Fixture | Phiên hết hạn trong lúc tải | Không còn thông tin riêng tư hiện trên Home. |
| <a id="pa5-tc-020-003-10"></a>`PA5-TC-020-003-10` | Dịch vụ thật | Đổi từ A sang B | Danh sách phản ánh lịch sử của B. |

## UC-020-004 · Duyệt bảng xếp hạng

[Đặc tả](../../../../docs/requirements/use-cases/020-home-dashboard/UC-020-004-browse-trending-charts.md) · Nhóm 020 · [024](../../../../specs/020-home-dashboard/024-trending-charts/spec.md) · [Quickstart](../../../../specs/020-home-dashboard/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — Chốt múi giờ và thời điểm trước khi chạy. Có ít nhất 21 bài, hai thể loại, lượt trong ngày, tuần, tháng trước và hai bài hòa điểm.

**Bổ sung khi đối chiếu Spec Kit** — Tính số lượt từ dữ liệu đối chứng, ghi cả kỳ, thể loại, lượt riêng kỳ và tổng lượt. Kiểm bí danh thể loại, nghệ sĩ chính và feat. Dùng cache sạch khi mô phỏng lỗi.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-020-004-01"></a>`PA5-TC-020-004-01` | Dịch vụ thật | Mở bảng xếp hạng từ Home | Home hiện tối đa 5 bài. Trang Charts mặc định tuần, tối đa 20 bài khả dụng theo lượt giảm dần. |
| <a id="pa5-tc-020-004-02"></a>`PA5-TC-020-004-02` | Dịch vụ thật | Mở URL Charts trực tiếp | Cùng bộ lọc và dữ liệu tương ứng. |
| <a id="pa5-tc-020-004-03"></a>`PA5-TC-020-004-03` | Dịch vụ thật | Chọn ngày | Kiểm khoảng thời gian và đúng hạng theo dữ liệu mẫu. |
| <a id="pa5-tc-020-004-04"></a>`PA5-TC-020-004-04` | Dịch vụ thật | Đổi tuần sang tháng | Đối chiếu thứ hạng với thống kê hai kỳ khác nhau. |
| <a id="pa5-tc-020-004-05"></a>`PA5-TC-020-004-05` | Dịch vụ thật | Chọn thể loại có nhãn đối chứng | Chỉ bài thuộc thể loại đó xuất hiện. |
| <a id="pa5-tc-020-004-06"></a>`PA5-TC-020-004-06` | Dịch vụ thật | Chọn thể loại không có bài | Có thông báo rỗng. |
| <a id="pa5-tc-020-004-07"></a>`PA5-TC-020-004-07` | Dịch vụ thật | Phát một bài ở danh sách | ID bài hiện tại khớp dòng đã chọn, hàng chờ lấy từ danh sách xếp hạng đang hiển thị. |
| <a id="pa5-tc-020-004-08"></a>`PA5-TC-020-004-08` | Dịch vụ thật | Thích bài bằng tài khoản thử | Trạng thái thích lưu sau reload. |
| <a id="pa5-tc-020-004-09"></a>`PA5-TC-020-004-09` | Fixture | Hai bài bằng điểm hoặc kỳ không có lượt | Khi hòa điểm, so tổng lượt giảm dần rồi ID tăng dần. Kỳ rỗng dùng tổng lượt có nhãn dự phòng nếu còn dữ liệu. |
| <a id="pa5-tc-020-004-10"></a>`PA5-TC-020-004-10` | Fallback | Tải bảng thất bại | Hiện lỗi và thử lại được. |

## UC-020-005 · Khám phá album mới

[Đặc tả](../../../../docs/requirements/use-cases/020-home-dashboard/UC-020-005-explore-new-album-releases.md) · Nhóm 020 · [025](../../../../specs/020-home-dashboard/025-new-releases/spec.md) · [Quickstart](../../../../specs/020-home-dashboard/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — Có sáu album phát hành khác ngày, album P thứ tự P1, PX, P3, trong đó PX bị ẩn, và album dài 51 bài. Trên E2 là 9300101, 9300102 và 9300103.

**Bổ sung khi đối chiếu Spec Kit** — So ngày phát hành, ID album và thứ tự bài thực phát. Giữ T2 đang phát khi thử album rỗng.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-020-005-01"></a>`PA5-TC-020-005-01` | Dịch vụ thật | Mở mục album mới | Tối đa năm album mới nhất, ngày giảm dần, có ảnh, tên và nghệ sĩ. |
| <a id="pa5-tc-020-005-02"></a>`PA5-TC-020-005-02` | Dịch vụ thật | Mở thẻ album | Đúng ảnh, tên và danh sách bài. |
| <a id="pa5-tc-020-005-03"></a>`PA5-TC-020-005-03` | Dịch vụ thật | Chọn xem thêm | Tới trang khám phá album. |
| <a id="pa5-tc-020-005-04"></a>`PA5-TC-020-005-04` | Dịch vụ thật | Phát album hợp lệ từ thẻ, lần lượt khi chưa nghe gì và khi đang có bài khác chờ | Chưa nghe gì: hàng chờ chỉ còn album. Đang có bài chờ: phát bài đầu của album, các bài album đi liền nhau, bài chờ không thuộc album đứng sau (PA4-D03). Chỉ bài đã chọn Phát tiếp theo được đứng ngay sau bài đầu (054-FR-009). |
| <a id="pa5-tc-020-005-05"></a>`PA5-TC-020-005-05` | Dịch vụ thật | Album có một số bài chưa khả dụng | Phát album P: P1 rồi P3, bỏ PX. Không thay đổi thứ tự tương đối. |
| <a id="pa5-tc-020-005-06"></a>`PA5-TC-020-005-06` | Dịch vụ thật | Album dài hơn 50, và album ngắn khi hàng chờ đang đủ 50 | Album dài: chỉ nhận 50 bài khả dụng đầu, có thông báo và không tự ghi đè bài đầu. Album ngắn: vào đủ bài, các bài chờ ở cuối bị bỏ cho vừa 50 và có thông báo số bài bị bỏ. |
| <a id="pa5-tc-020-005-07"></a>`PA5-TC-020-005-07` | Dịch vụ thật | Album không còn bài khả dụng | Thông báo album không có bài phát được. T2 tiếp tục phát. |
| <a id="pa5-tc-020-005-08"></a>`PA5-TC-020-005-08` | Fixture | Catalog không có album mới | Hiện trạng thái chưa có album, các mục Home khác dùng được. |
| <a id="pa5-tc-020-005-09"></a>`PA5-TC-020-005-09` | Fixture | Đổi album trong lúc phản hồi cũ đến | Chọn và phát đúng album hiện tại. |
| <a id="pa5-tc-020-005-10"></a>`PA5-TC-020-005-10` | Fallback | Tải mục album lỗi | Phần khác của Home vẫn dùng, thử lại mục được. |

## UC-040-001 · Điều khiển phát nhạc

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-001-control-audio-playback.md) · Nhóm 040 · [041](../../../../specs/040-music-player/041-playback-controls/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — Phát T2 trong danh sách T1, T2, T3. Tắt lặp và shuffle. T2 dài 120 giây.

**Bổ sung khi đối chiếu Spec Kit** — Thử Previous ở 2 và 4 giây. So cùng phần tử audio và currentSrc sau pause. Đọc lịch sử ở 29 và 30 giây bằng hai lượt mới.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-001-01"></a>`PA5-TC-040-001-01` | Dịch vụ thật | Chọn phát bài mẫu từ Home | Đúng nguồn âm thanh và vị trí phát tăng. |
| <a id="pa5-tc-040-001-02"></a>`PA5-TC-040-001-02` | Dịch vụ thật | Tạm dừng rồi phát lại | Khi pause, currentTime đứng yên. Play tiếp tục từ vị trí đã dừng, không nạp lại nguồn. Ghi thời gian đến sự kiện playing. |
| <a id="pa5-tc-040-001-03"></a>`PA5-TC-040-001-03` | Dịch vụ thật | Bấm tiếp theo khi có bài chờ | T3 thay T2, đồng hồ bắt đầu từ đầu T3. |
| <a id="pa5-tc-040-001-04"></a>`PA5-TC-040-001-04` | Dịch vụ thật | Bấm trước ở gần đầu bài | Từ T2 ở giây 2 chuyển về T1. |
| <a id="pa5-tc-040-001-05"></a>`PA5-TC-040-001-05` | Dịch vụ thật | Bấm trước sau ngưỡng quy định | Từ T2 ở giây 4 phát lại T2 từ đầu. |
| <a id="pa5-tc-040-001-06"></a>`PA5-TC-040-001-06` | Dịch vụ thật | Đến cuối hàng chờ khi tắt lặp | Sau T3, đồng hồ dừng và không tự quay về T1. |
| <a id="pa5-tc-040-001-07"></a>`PA5-TC-040-001-07` | Dịch vụ thật | Phát bài rồi di chuyển sang màn khác | Thanh phát và trạng thái vẫn khớp. |
| <a id="pa5-tc-040-001-08"></a>`PA5-TC-040-001-08` | Fixture | Nghe dưới ngưỡng rồi dừng | Không ghi lượt đủ điều kiện, đối chiếu cùng 070. |
| <a id="pa5-tc-040-001-09"></a>`PA5-TC-040-001-09` | Fixture | Trình duyệt chặn autoplay | Có nút phát tiếp đúng bài. |
| <a id="pa5-tc-040-001-10"></a>`PA5-TC-040-001-10` | Fallback | Lỗi stream hoặc bộ dữ liệu không còn bài phát được | Hiện lỗi, cho phép thử lại hoặc bỏ qua. Không phát bài bị cấm hay lặp vô hạn khi hết nguồn. |

## UC-040-002 · Chỉnh âm lượng và tắt tiếng

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-002-adjust-volume-and-mute.md) · Nhóm 040 · [042](../../../../specs/040-music-player/042-playback-progress-and-volume/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — Phát T1, volume 40, muted=false. Dùng thanh âm lượng trong trình phát đầy đủ.

**Bổ sung khi đối chiếu Spec Kit** — Ghi volume và muted thực trên media ở 0, 40, 80, 100. Kiểm lần lượt phím, cảm ứng, chuyển bài và profile sau F5.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-002-01"></a>`PA5-TC-040-002-01` | Dịch vụ thật | Kéo thanh âm lượng từ mức thấp sang cao | UI và audio áp dụng giá trị mới. |
| <a id="pa5-tc-040-002-02"></a>`PA5-TC-040-002-02` | Dịch vụ thật | Kéo về 0 | Volume bằng 0, im tiếng. Kéo lên 40 thì nghe lại được. |
| <a id="pa5-tc-040-002-03"></a>`PA5-TC-040-002-03` | Dịch vụ thật | Kéo lên mức tối đa | Giới hạn trên được giữ. |
| <a id="pa5-tc-040-002-04"></a>`PA5-TC-040-002-04` | Dịch vụ thật | Bấm tắt tiếng khi đang phát | Đồng hồ vẫn chạy và âm thanh tắt. |
| <a id="pa5-tc-040-002-05"></a>`PA5-TC-040-002-05` | Dịch vụ thật | Bấm bật lại | Mức 40 được phục hồi, muted=false. |
| <a id="pa5-tc-040-002-06"></a>`PA5-TC-040-002-06` | Dịch vụ thật | Chỉnh giá trị lúc đang tắt tiếng | Kéo tới 80 bỏ mute, âm lượng trên phần tử audio bằng 0,8. |
| <a id="pa5-tc-040-002-07"></a>`PA5-TC-040-002-07` | Dịch vụ thật | Chuyển bài sau khi chỉnh | Mức âm lượng nhất quán. |
| <a id="pa5-tc-040-002-08"></a>`PA5-TC-040-002-08` | Dịch vụ thật | Thao tác tăng/giảm bằng bàn phím | Đúng giá trị và focus còn trên điều khiển. |
| <a id="pa5-tc-040-002-09"></a>`PA5-TC-040-002-09` | Dịch vụ thật | Dùng thao tác cảm ứng ở màn nhỏ | Kéo đến 80 bằng cảm ứng. Giá trị đọc lại bằng 80, không gây tua hoặc chuyển bài. |
| <a id="pa5-tc-040-002-10"></a>`PA5-TC-040-002-10` | Dịch vụ thật | Reload sau khi chỉnh | Theo 042-FR-010 (sửa 28/12): sau F5 âm lượng vẫn là 40, dù trước đó đang phát hay tạm dừng. Đang tắt tiếng thì vẫn tắt tiếng, bật lại về 40. Mở tab mới thì về mức mặc định 68. |

## UC-040-003 · Tua tới vị trí trong bài

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-003-seek-audio-playback-position.md) · Nhóm 040 · [042](../../../../specs/040-music-player/042-playback-progress-and-volume/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T2 đang phát ở giây 10, T3 kế tiếp. T2 có lời đồng bộ và máy chủ hỗ trợ Range.

**Bổ sung khi đối chiếu Spec Kit** — Tua đến 60 giây và 119 giây riêng. Mở Network, tắt cache cho ca chưa buffer. Ghi Range, Content-Range, HTTP, waiting, seeked, paused và currentTime.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-003-01"></a>`PA5-TC-040-003-01` | Dịch vụ thật | Tua về giữa bài khi phát | Đồng hồ tới vùng chọn và phát tiếp. |
| <a id="pa5-tc-040-003-02"></a>`PA5-TC-040-003-02` | Dịch vụ thật | Tua lúc tạm dừng | Vị trí đổi và bài vẫn dừng. |
| <a id="pa5-tc-040-003-03"></a>`PA5-TC-040-003-03` | Dịch vụ thật | Tua bằng phím | Mỗi lần nhấn mũi tên đổi một bước của thanh tua, giá trị trong 0–120 và aria-valuetext cập nhật. |
| <a id="pa5-tc-040-003-04"></a>`PA5-TC-040-003-04` | Dịch vụ thật | Tua về đầu | Về 0 hoặc giá trị gần nhất hợp lệ. |
| <a id="pa5-tc-040-003-05"></a>`PA5-TC-040-003-05` | Dịch vụ thật | Tua sát cuối bài | Sau khi tua đến 119 và phát đến hết T2, tự chuyển T3 một lần khi tắt lặp. |
| <a id="pa5-tc-040-003-06"></a>`PA5-TC-040-003-06` | Dịch vụ thật | Tua bằng cách chọn một dòng lời đồng bộ | Thời gian khớp dòng đó. |
| <a id="pa5-tc-040-003-07"></a>`PA5-TC-040-003-07` | Dịch vụ thật | Tua tới đoạn chưa buffer | Đoạn chưa buffer có trạng thái chờ. Máy chủ trả 206 và Content-Range đúng phần yêu cầu. Khi có dữ liệu giữ trạng thái play hoặc pause ban đầu. |
| <a id="pa5-tc-040-003-08"></a>`PA5-TC-040-003-08` | Fixture | Tua nhanh vượt ngưỡng nghe | Tua thẳng đến 60 khi mới nghe 10 giây không tạo lượt đủ điều kiện. So với nghe liên tục đủ 30 giây. |
| <a id="pa5-tc-040-003-09"></a>`PA5-TC-040-003-09` | Fixture | Không còn track khả dụng trong lúc tua | Không phát nguồn vừa bị hạn chế, có phản hồi lỗi và vẫn cho chọn bài khả dụng. |
| <a id="pa5-tc-040-003-10"></a>`PA5-TC-040-003-10` | Fallback | Range request lỗi | Báo lỗi tải, cho thử lại. Không xác nhận phát ở vị trí chưa có dữ liệu. |

## UC-040-004 · Chuyển ngẫu nhiên và lặp lại

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-004-toggle-shuffle-and-repeat-modes.md) · Nhóm 040 · [043](../../../../specs/040-music-player/043-shuffle-and-repeat/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang chạy với T2, T3 kế tiếp. Ban đầu Off và không shuffle.

**Bổ sung khi đối chiếu Spec Kit** — Ghi cả thứ tự hiển thị, lựa chọn bài thực phát và aria-pressed ở hai giao diện. Phân biệt Next thủ công với sự kiện ended.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-004-01"></a>`PA5-TC-040-004-01` | Dịch vụ thật | Bật shuffle trên hàng chờ có nhiều bài | Giữ T1 và nguyên thứ tự hiển thị. Khi chuyển, chọn bài khác T1 trong hàng, theo 043-FR-002/003. |
| <a id="pa5-tc-040-004-02"></a>`PA5-TC-040-004-02` | Dịch vụ thật | Tắt shuffle | Tắt shuffle trước khi chuyển. Next từ T1 phát T2 và không nhân bản bài. |
| <a id="pa5-tc-040-004-03"></a>`PA5-TC-040-004-03` | Dịch vụ thật | Bấm luân phiên các chế độ lặp | Hai giao diện cùng hiển thị Off → All → One → Off với nhãn tương ứng. |
| <a id="pa5-tc-040-004-04"></a>`PA5-TC-040-004-04` | Dịch vụ thật | Để một bài kết thúc khi Repeat One | Bài đó phát lại. |
| <a id="pa5-tc-040-004-05"></a>`PA5-TC-040-004-05` | Dịch vụ thật | Bấm Next trong Repeat One | Next thủ công từ T1 phát T2 dù đang Repeat One và không shuffle. |
| <a id="pa5-tc-040-004-06"></a>`PA5-TC-040-004-06` | Dịch vụ thật | Đến cuối hàng chờ ở Repeat All | Quay lại bài đầu hợp lệ. |
| <a id="pa5-tc-040-004-07"></a>`PA5-TC-040-004-07` | Dịch vụ thật | Chạy shuffle và Repeat One cùng lúc | Khi T1 tự kết thúc, phát lại T1 vì Repeat One ưu tiên hơn shuffle. |
| <a id="pa5-tc-040-004-08"></a>`PA5-TC-040-004-08` | Dịch vụ thật | Dùng Play Next khi shuffle đã bật | Ghim T3. Lượt tiếp phát T3 trước cả khi shuffle bật. |
| <a id="pa5-tc-040-004-09"></a>`PA5-TC-040-004-09` | Dịch vụ thật | Chỉ một bài trong hàng chờ | Bật Repeat One. Khi T1 hết, T1 phát lại và tổng số mục vẫn bằng 1. |
| <a id="pa5-tc-040-004-10"></a>`PA5-TC-040-004-10` | Dịch vụ thật | Reload sau đổi mode | Sau F5, shuffle tắt và lặp về Off theo 043 (mục Edge Cases). Bài hiện tại, thứ tự hàng chờ và vị trí giữ nguyên. |

## UC-040-005 · Xem lời đồng bộ

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-005-view-synchronized-lyrics.md) · Nhóm 040 · [044](../../../../specs/040-music-player/044-synchronized-lyrics/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 có các mốc thử 0, 10, 25 giây. LT là bài chỉ có lời thường, KL là bài không có lời. Trên E2 là 9300003 và 9300004.

**Bổ sung khi đối chiếu Spec Kit** — So dòng active ngay trước, đúng và sau giây 10. Kiểm ID sau đổi bài, trạng thái pause và retry khi yêu cầu tải lời lỗi.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-005-01"></a>`PA5-TC-040-005-01` | Dịch vụ thật | Phát bài mẫu có lời theo thời gian | Trước giây 10 làm nổi dòng mốc 0, từ 10 đến trước 25 làm nổi dòng mốc 10, từ 25 chuyển sang dòng cuối. |
| <a id="pa5-tc-040-005-02"></a>`PA5-TC-040-005-02` | Dịch vụ thật | Mở lời lúc bài đang chạy giữa chừng | Chọn đúng dòng. |
| <a id="pa5-tc-040-005-03"></a>`PA5-TC-040-005-03` | Dịch vụ thật | Chọn một dòng có dấu thời gian | Trình phát nhảy đúng đoạn. |
| <a id="pa5-tc-040-005-04"></a>`PA5-TC-040-005-04` | Dịch vụ thật | Tua bằng thanh tiến độ | Lời cập nhật theo vị trí mới. |
| <a id="pa5-tc-040-005-05"></a>`PA5-TC-040-005-05` | Dịch vụ thật | Tạm dừng phát | Dòng lời không tự chuyển. |
| <a id="pa5-tc-040-005-06"></a>`PA5-TC-040-005-06` | Dịch vụ thật | Bài có lời thường | Phát LT: hiển thị lời, không gán thời gian giả. |
| <a id="pa5-tc-040-005-07"></a>`PA5-TC-040-005-07` | Dịch vụ thật | Bài không lời | Phát KL: hiện trạng thái chưa có lời, không còn dòng active của T1 và KL tiếp tục phát. |
| <a id="pa5-tc-040-005-08"></a>`PA5-TC-040-005-08` | Dịch vụ thật | Chuyển sang bài mới khi đang xem lời | Đổi T1 sang LT. Chỉ hiển thị lời thường của LT kể cả khi phản hồi T1 về muộn. |
| <a id="pa5-tc-040-005-09"></a>`PA5-TC-040-005-09` | Dịch vụ thật | Đổi tab qua bình luận rồi trở lại | Hiển thị đúng lời của bài hiện hành. |
| <a id="pa5-tc-040-005-10"></a>`PA5-TC-040-005-10` | Fallback | Tải lời lỗi | Phát nhạc vẫn dùng được và UI báo lỗi/cho thử lại. |

## UC-040-006 · Chuyển thanh phát và toàn màn hình

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-006-toggle-persistent-mini-and-full-player.md) · Nhóm 040 · [045](../../../../specs/040-music-player/045-persistent-bottom-player/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — Bắt đầu ở trang album đã cuộn, T1 đang phát và T2 kế tiếp. Đánh dấu phần tử audio ban đầu.

**Bổ sung khi đối chiếu Spec Kit** — Ghi URL, scrollTop, focus, nguồn, thời gian và số player. Đổi kích thước khi modal mở. Tách hai chính sách autoplay ở lượt F5.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-006-01"></a>`PA5-TC-040-006-01` | Dịch vụ thật | Mở trình phát đầy đủ từ thanh dưới | Đúng bài, thời gian, điều khiển. |
| <a id="pa5-tc-040-006-02"></a>`PA5-TC-040-006-02` | Dịch vụ thật | Thu lại | Thanh phát giữ đúng trạng thái và âm thanh không dừng. |
| <a id="pa5-tc-040-006-03"></a>`PA5-TC-040-006-03` | Dịch vụ thật | Đi sang trang khác khi đang nghe | Thanh phát vẫn hoạt động. |
| <a id="pa5-tc-040-006-04"></a>`PA5-TC-040-006-04` | Dịch vụ thật | Mở hàng chờ từ trình phát đầy đủ | Tab hàng chờ hiện T1 và T2, URL giữ nguyên và bài phát không bị khởi động lại. |
| <a id="pa5-tc-040-006-05"></a>`PA5-TC-040-006-05` | Dịch vụ thật | Trên điện thoại mở rồi đóng toàn màn hình | Nút thu nhỏ và điều khiển sử dụng được. Đóng xong trở về cùng URL, vị trí cuộn và bài phát. |
| <a id="pa5-tc-040-006-06"></a>`PA5-TC-040-006-06` | Dịch vụ thật | Đóng bằng phím Escape | Focus trở về vị trí hợp lệ. |
| <a id="pa5-tc-040-006-07"></a>`PA5-TC-040-006-07` | Dịch vụ thật | Reload khi đang chơi | Theo 045-FR-012 (sửa 28/12): khôi phục đúng bài, hàng chờ và vị trí rồi tự phát tiếp. Nếu trình duyệt chặn autoplay thì dừng đúng vị trí, hiện “Nghe tiếp”, bấm một lần là phát tiếp. Về đầu bài, mất hàng chờ hoặc phải tự tìm lại bài là Fail. |
| <a id="pa5-tc-040-006-08"></a>`PA5-TC-040-006-08` | Dịch vụ thật | Reload khi đang tạm dừng | Bài, hàng chờ và thời gian được khôi phục, vẫn tạm dừng. Bấm Phát thì tiếp từ vị trí đó. |
| <a id="pa5-tc-040-006-09"></a>`PA5-TC-040-006-09` | Fixture | Trạng thái đã lưu bị lỗi | Bỏ giá trị lỗi mà màn hình vẫn dùng được. |
| <a id="pa5-tc-040-006-10"></a>`PA5-TC-040-006-10` | Dịch vụ thật | Đăng xuất trong lúc phát | Khi chuyển sang khách, không còn dữ liệu riêng của A và không phát nguồn bị thu hồi quyền. Ghi trạng thái nguồn công khai để đối chiếu chính sách. |

## UC-040-007 · Chia sẻ bài hát

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-007-share-song.md) · Nhóm 040 · [046](../../../../specs/040-music-player/046-song-sharing-and-comments/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 1 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang phát. T2 có tiêu đề tiếng Việt và khoảng trắng. Mở thêm cửa sổ khách.

**Bổ sung khi đối chiếu Spec Kit** — So URL đích theo ID, thử Web Share, clipboard, hủy và từ chối cấp quyền. Kiểm queue và bài đang phát sau khi chia sẻ.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-007-01"></a>`PA5-TC-040-007-01` | Dịch vụ thật | Chọn Share trên trình phát đầy đủ | Lấy liên kết của bài đang phát. |
| <a id="pa5-tc-040-007-02"></a>`PA5-TC-040-007-02` | Dịch vụ thật | Chia sẻ từ menu của bài chưa phát | Liên kết theo đúng bài được chọn. |
| <a id="pa5-tc-040-007-03"></a>`PA5-TC-040-007-03` | Dịch vụ thật | Mở liên kết ở phiên khách | Đi tới nội dung bài công khai. |
| <a id="pa5-tc-040-007-04"></a>`PA5-TC-040-007-04` | Dịch vụ thật | Chia sẻ từ đường dẫn có dấu và khoảng trắng | Liên kết giải mã được và đúng kết quả. |
| <a id="pa5-tc-040-007-05"></a>`PA5-TC-040-007-05` | Dịch vụ thật | Thiết bị có Share Sheet | Thấy đúng nội dung trong hệ thống chia sẻ. |
| <a id="pa5-tc-040-007-06"></a>`PA5-TC-040-007-06` | Dịch vụ thật | Hủy Share Sheet | Không báo thành công và phát nhạc vẫn tiếp tục. |
| <a id="pa5-tc-040-007-07"></a>`PA5-TC-040-007-07` | Dịch vụ thật | Trình duyệt thiếu Share Sheet | Dùng đường sao chép liên kết. |
| <a id="pa5-tc-040-007-08"></a>`PA5-TC-040-007-08` | Fallback | Clipboard bị từ chối | Có phản hồi/thao tác sao chép thủ công. |
| <a id="pa5-tc-040-007-09"></a>`PA5-TC-040-007-09` | Fixture | Bài không còn công khai khi mở link | Hiện thông báo không khả dụng, không phát hoặc lộ nguồn riêng tư. |
| <a id="pa5-tc-040-007-10"></a>`PA5-TC-040-007-10` | Dịch vụ thật | Chuyển bài rồi chia sẻ | Kiểm liên kết mới, không dùng lại ID bài trước. |

## UC-040-008 · Đọc bình luận của bài hát

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-008-read-track-comments.md) · Nhóm 040 · [046](../../../../specs/040-music-player/046-song-sharing-and-comments/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 có hai trang bình luận từ A và B. T2 trống, T3 có bình luận khác.

**Bổ sung khi đối chiếu Spec Kit** — So ID bài, ID bình luận và thứ tự sau tải lại. Trì hoãn phản hồi T1 khi đổi sang T3, không trộn nội dung.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-008-01"></a>`PA5-TC-040-008-01` | Dịch vụ thật | Mở tab bình luận của bài có dữ liệu | Đúng bài, nội dung và tác giả. |
| <a id="pa5-tc-040-008-02"></a>`PA5-TC-040-008-02` | Dịch vụ thật | Thử cùng bài ở phiên khách | Đọc được phần công khai. |
| <a id="pa5-tc-040-008-03"></a>`PA5-TC-040-008-03` | Dịch vụ thật | Mở bài chưa có bình luận | Hiện trạng thái rỗng. |
| <a id="pa5-tc-040-008-04"></a>`PA5-TC-040-008-04` | Dịch vụ thật | Đổi bài khi tab bình luận đang mở | Nạp nội dung của bài mới. |
| <a id="pa5-tc-040-008-05"></a>`PA5-TC-040-008-05` | Fixture | Phản hồi bài trước đến sau | Danh sách bài hiện tại không bị ghi đè. |
| <a id="pa5-tc-040-008-06"></a>`PA5-TC-040-008-06` | Dịch vụ thật | Người nghe mở trình soạn từ mục bình luận | Vẫn gắn đúng ID bài. |
| <a id="pa5-tc-040-008-07"></a>`PA5-TC-040-008-07` | Dịch vụ thật | Reload sau khi người khác thêm bình luận thử | Bình luận mới của B xuất hiện đúng một lần ở T1 và không lẫn với T3. |
| <a id="pa5-tc-040-008-08"></a>`PA5-TC-040-008-08` | Dịch vụ thật | Mở bài có nhiều bình luận | Cuộn đến cuối, so thứ tự ID với phản hồi từng trang, không mất hoặc lặp mục tại ranh giới trang. |
| <a id="pa5-tc-040-008-09"></a>`PA5-TC-040-008-09` | Fixture | Bình luận đã bị xóa hoặc ẩn | Không còn trong danh sách được phép công khai. |
| <a id="pa5-tc-040-008-10"></a>`PA5-TC-040-008-10` | Fallback | Tải danh sách lỗi | Có thông báo và thử lại được, âm thanh vẫn chạy. |

## UC-040-009 · Đăng bình luận bài hát

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-009-post-track-comment.md) · Nhóm 040 · [046](../../../../specs/040-music-player/046-song-sharing-and-comments/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — A đăng nhập, T1 cho bình luận. Ghi tổng và ID trước khi gửi.

**Bổ sung khi đối chiếu Spec Kit** — Dùng nội dung tiếng Việt riêng cho từng lượt. Thử khoảng trắng, 299, 300, 301 ký tự, gửi nhanh và lỗi 503. Đọc lại ở phiên B.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-009-01"></a>`PA5-TC-040-009-01` | Dịch vụ thật | Listener đăng bình luận hợp lệ | Đúng bài, tác giả và nội dung. |
| <a id="pa5-tc-040-009-02"></a>`PA5-TC-040-009-02` | Dịch vụ thật | Tải lại sau khi gửi | Bình luận vẫn có. |
| <a id="pa5-tc-040-009-03"></a>`PA5-TC-040-009-03` | Dịch vụ thật | Dùng phím gửi theo thao tác hỗ trợ | Chỉ gửi một lần. |
| <a id="pa5-tc-040-009-04"></a>`PA5-TC-040-009-04` | Dịch vụ thật | Khách thử bình luận | Yêu cầu đăng nhập. |
| <a id="pa5-tc-040-009-05"></a>`PA5-TC-040-009-05` | Dịch vụ thật | Gửi rỗng hoặc toàn khoảng trắng | Nút gửi bị khóa, không có bình luận nào được tạo (UC-040-009 EF-02). |
| <a id="pa5-tc-040-009-06"></a>`PA5-TC-040-009-06` | Fixture | Kiểm giới hạn ký tự ở mốc được duyệt | 299 và 300 ký tự hợp lệ. Không cho lưu quá 300. Đọc lại số ký tự và số bản ghi sau từng lần. |
| <a id="pa5-tc-040-009-07"></a>`PA5-TC-040-009-07` | Dịch vụ thật | Đổi bài khi đang soạn | Chỉ gửi tới bài mà UI xác nhận. |
| <a id="pa5-tc-040-009-08"></a>`PA5-TC-040-009-08` | Fixture | Phiên hết hạn trước khi gửi | Yêu cầu đăng nhập, không gán tác giả nhầm. |
| <a id="pa5-tc-040-009-09"></a>`PA5-TC-040-009-09` | Fallback | Mất mạng trong lúc gửi, trước và sau khi máy chủ đã lưu | Báo lỗi, giữ bản nháp. Chưa lưu thì gửi lại tạo đúng một bình luận. Đã lưu thì lần gửi lại không tạo thêm: ứng dụng hiện bình luận đã có, báo có thể đã lưu và giữ bản nháp. Sau thông báo đó, người nghe bấm gửi thêm lần nữa thì mới đăng bình luận thứ hai. Không báo thành công khi chưa có phản hồi của máy chủ. |
| <a id="pa5-tc-040-009-10"></a>`PA5-TC-040-009-10` | Dịch vụ thật | Gửi nội dung tiếng Việt có dấu | Lưu lại nội dung hiển thị mong đợi. |

## UC-040-010 · Xóa bình luận bài hát

[Đặc tả](../../../../docs/requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) · Nhóm 040 · [046](../../../../specs/040-music-player/046-song-sharing-and-comments/spec.md) · [Quickstart](../../../../specs/040-music-player/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 có bình luận dùng một lần của A. B là listener khác. T3 có bình luận đối chứng.

**Bổ sung khi đối chiếu Spec Kit** — Dùng các profile độc lập. Kiểm quyền tại giao diện và API thử đã cấp, sau đó đọc lại bằng A. Làm mới dữ liệu từng ca.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-040-010-01"></a>`PA5-TC-040-010-01` | Dịch vụ thật | Tác giả xóa bình luận mình viết | Mục biến mất sau reload. |
| <a id="pa5-tc-040-010-02"></a>`PA5-TC-040-010-02` | Dịch vụ thật | Tác giả xóa bình luận cuối | Hiện trạng thái rỗng. |
| <a id="pa5-tc-040-010-03"></a>`PA5-TC-040-010-03` | Dịch vụ thật | B là admin, mở bình luận của A rồi bị hạ quyền thành listener. B bấm xóa bình luận đó | Máy chủ từ chối, B thấy “Bạn chỉ có thể xóa bình luận của mình.”. Bình luận của A còn nguyên (UC-040-010 EF-01). |
| <a id="pa5-tc-040-010-04"></a>`PA5-TC-040-010-04` | Dịch vụ thật | Listener B mở bình luận của A | B không thấy thao tác xóa. Yêu cầu xóa bình luận thử của A bằng phiên B bị từ chối 403. A vẫn đọc được sau F5. |
| <a id="pa5-tc-040-010-05"></a>`PA5-TC-040-010-05` | Dịch vụ thật | Khách yêu cầu xóa | Cần đăng nhập. |
| <a id="pa5-tc-040-010-06"></a>`PA5-TC-040-010-06` | Dịch vụ thật | Admin xóa bình luận thử | Admin được phép xóa theo 046-FR-010. Đọc lại thấy đúng mục của T1 biến mất và T3 không thay đổi. |
| <a id="pa5-tc-040-010-07"></a>`PA5-TC-040-010-07` | Fixture | Phiên của A hết hạn trước khi A bấm xóa | Yêu cầu bị từ chối, bình luận còn nguyên. A thấy thông báo phiên hết hạn, đăng nhập lại thì xóa được. |
| <a id="pa5-tc-040-010-08"></a>`PA5-TC-040-010-08` | Fixture | Bình luận đã bị xóa ở cửa sổ khác | Xử lý mục không tồn tại. |
| <a id="pa5-tc-040-010-09"></a>`PA5-TC-040-010-09` | Fallback | Backend xóa lỗi | Có thông báo và đọc lại bình luận còn tồn tại. |
| <a id="pa5-tc-040-010-10"></a>`PA5-TC-040-010-10` | Dịch vụ thật | Đang xóa một bài rồi chuyển bài khác | Trạng thái xóa không làm mất bình luận của bài mới. |

## UC-050-001 · Xem hàng chờ phát

[Đặc tả](../../../../docs/requirements/use-cases/050-queue-management/UC-050-001-view-playback-queue.md) · Nhóm 050 · [051](../../../../specs/050-queue-management/051-view-queue/spec.md) · [Quickstart](../../../../specs/050-queue-management/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang phát. Có T2, T3 chờ và bộ sưu tập dài 51 bài.

**Bổ sung khi đối chiếu Spec Kit** — Bấm ngoài bảng, đổi trang và thu nhỏ sau khi mở tab hàng chờ. Ghi URL, vị trí, số mục và thứ tự trước sau. Thử riêng trạng thái lưu hỏng ở profile thử.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-050-001-01"></a>`PA5-TC-050-001-01` | Dịch vụ thật | Mở hàng chờ khi đang phát | T1 là hiện tại, T2 và T3 sắp tới. URL không đổi khi bật tắt. Kiểm riêng từng cách đóng: (a) nút đóng, (b) Escape, (c) nút Danh sách chờ trên thanh phát. Cả ba phải đóng bảng và nhạc vẫn phát. Mở lại rồi bấm chuột và chạm ngoài bảng: bảng vẫn mở, trang phản hồi bình thường (051-FR-008, chốt 30/12). |
| <a id="pa5-tc-050-001-02"></a>`PA5-TC-050-001-02` | Dịch vụ thật | Hàng chờ chỉ có bài đang phát | Số bài tới bằng 0, có hướng dẫn và ẩn thao tác Dọn. |
| <a id="pa5-tc-050-001-03"></a>`PA5-TC-050-001-03` | Dịch vụ thật | Bài chuyển trong lúc panel mở | Thứ tự và bài hiện tại cập nhật. |
| <a id="pa5-tc-050-001-04"></a>`PA5-TC-050-001-04` | Dịch vụ thật | Chọn một bài sắp tới | Chọn T3 thì thanh phát chuyển ngay sang T3 và đồng hồ tăng. |
| <a id="pa5-tc-050-001-05"></a>`PA5-TC-050-001-05` | Dịch vụ thật | Hàng chờ dài | Cuộn tới các bài ở cuối được. |
| <a id="pa5-tc-050-001-06"></a>`PA5-TC-050-001-06` | Dịch vụ thật | Phát bộ sưu tập trên 50 bài | Tối đa 50 gồm một bài hiện tại và 49 bài sắp phát. |
| <a id="pa5-tc-050-001-07"></a>`PA5-TC-050-001-07` | Dịch vụ thật | Tải lại trang | Khôi phục bài và thứ tự theo trạng thái đã lưu. Đang phát thì phát tiếp, đang tạm dừng thì vẫn dừng (045-FR-012). |
| <a id="pa5-tc-050-001-08"></a>`PA5-TC-050-001-08` | Fixture | Dữ liệu hàng chờ đã lưu không đọc được | Ứng dụng dùng trạng thái an toàn. |
| <a id="pa5-tc-050-001-09"></a>`PA5-TC-050-001-09` | Fixture | Bài sắp tới trở thành không khả dụng | Không cho phát bài bị ẩn hoặc mất quyền. Khi tới lượt, không tải nguồn bị cấm và thông báo nếu không còn bài hợp lệ. |
| <a id="pa5-tc-050-001-10"></a>`PA5-TC-050-001-10` | Dịch vụ thật | Đóng rồi mở panel khi đang nghe | Vị trí hiện tại và thứ tự nhất quán. |

## UC-050-002 · Thêm bài vào hàng chờ

[Đặc tả](../../../../docs/requirements/use-cases/050-queue-management/UC-050-002-add-track-to-queue.md) · Nhóm 050 · [052](../../../../specs/050-queue-management/052-add-and-remove-queue-items/spec.md) · [Quickstart](../../../../specs/050-queue-management/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang phát, T2 và T3 sắp tới, T4 đã nghe. Có đủ 51 ID phát được.

**Bổ sung khi đối chiếu Spec Kit** — Ghi mảng ID trước sau mỗi lần thêm. Kiểm riêng hàng 49 và 50 mục, tính cả T1. Dùng T50 và T51 chưa có trong hàng.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-050-002-01"></a>`PA5-TC-050-002-01` | Dịch vụ thật | Thêm một bài khác bài hiện tại | Thêm T5 ở cuối sau T3, có xác nhận và giữ T1 đang phát. |
| <a id="pa5-tc-050-002-02"></a>`PA5-TC-050-002-02` | Dịch vụ thật | Thêm bài đang chơi | Báo T1 đang phát, không thêm bản sao, thứ tự T2, T3 giữ nguyên. |
| <a id="pa5-tc-050-002-03"></a>`PA5-TC-050-002-03` | Dịch vụ thật | Thêm bài đã nằm trong danh sách sắp tới | Báo đã có trong hàng. Không thêm T2 lần thứ hai hay thay đổi vị trí. |
| <a id="pa5-tc-050-002-04"></a>`PA5-TC-050-002-04` | Dịch vụ thật | Thêm lại một bài đã phát trước đó | Chuyển T4 đã nghe xuống cuối phần sắp tới một lần, giữ T1. |
| <a id="pa5-tc-050-002-05"></a>`PA5-TC-050-002-05` | Dịch vụ thật | Thêm từ trình phát đầy đủ | Nếu dùng chính T1 đang phát, thông báo đang phát và giữ nguyên hàng. |
| <a id="pa5-tc-050-002-06"></a>`PA5-TC-050-002-06` | Dịch vụ thật | Chọn một nhóm bài để thêm | Giữ thứ tự được chọn. |
| <a id="pa5-tc-050-002-07"></a>`PA5-TC-050-002-07` | Fixture | Bài bị hạn chế hoặc thiếu nguồn | Không đưa mục không phát được vào danh sách. |
| <a id="pa5-tc-050-002-08"></a>`PA5-TC-050-002-08` | Dịch vụ thật | Từ 49 lên 50 mục | Từ T1–T49 thêm T50, hiển thị 50/50 và T50 cuối hàng. |
| <a id="pa5-tc-050-002-09"></a>`PA5-TC-050-002-09` | Dịch vụ thật | Từ 50 thử thêm một bài | Thêm T51 vào hàng đầy bị từ chối có thông báo. T1–T50 và vị trí phát giữ nguyên. |
| <a id="pa5-tc-050-002-10"></a>`PA5-TC-050-002-10` | Dịch vụ thật | Reload sau thêm | Kiểm đúng thứ tự và bài hiện tại. |

## UC-050-003 · Play Next

[Đặc tả](../../../../docs/requirements/use-cases/050-queue-management/UC-050-003-play-track-next.md) · Nhóm 050 · [054](../../../../specs/050-queue-management/054-play-next/spec.md) · [Quickstart](../../../../specs/050-queue-management/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang phát, T2 và T3 sắp tới. T4, T5 chưa có trong hàng.

**Bổ sung khi đối chiếu Spec Kit** — So sau từng thao tác và sau Next. Lặp với 50 mục, shuffle bật và bài vừa bị hạn chế.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-050-003-01"></a>`PA5-TC-050-003-01` | Dịch vụ thật | Dùng Play Next cho bài mới | Bài đứng đầu phần sắp phát. |
| <a id="pa5-tc-050-003-02"></a>`PA5-TC-050-003-02` | Dịch vụ thật | Dùng cho một bài đã ở trong hàng chờ | Đưa T3 lên trước T2, không tạo bản sao và không thay bài hiện tại. |
| <a id="pa5-tc-050-003-03"></a>`PA5-TC-050-003-03` | Dịch vụ thật | Dùng cho bài đang phát | Có thông báo đang phát T1, không đổi vị trí T1 hoặc ghim T1. |
| <a id="pa5-tc-050-003-04"></a>`PA5-TC-050-003-04` | Dịch vụ thật | Dùng liên tiếp cho hai ID | Chọn T4 rồi T5, phần sắp tới là T5, T4, T2, T3. |
| <a id="pa5-tc-050-003-05"></a>`PA5-TC-050-003-05` | Dịch vụ thật | Dùng khi phần sắp phát rỗng | Tạo đúng mục đầu. |
| <a id="pa5-tc-050-003-06"></a>`PA5-TC-050-003-06` | Fixture | Chọn bài vừa bị ẩn trên máy chủ. Lặp lại khi máy chủ trả lỗi và khi không trả lời | Menu đóng ngay, hàng chờ giữ nguyên trong lúc kiểm. Bài bị ẩn thì báo không khả dụng. Máy chủ lỗi hoặc không trả lời trong khoảng 2 giây thì báo chưa kiểm tra được. Cả ba trường hợp hàng chờ không đổi, T1 phát tiếp (054-FR-008, chốt 30/12). |
| <a id="pa5-tc-050-003-07"></a>`PA5-TC-050-003-07` | Dịch vụ thật | Thử khi hàng chờ chạm giới hạn | Hàng đầy từ chối ID mới nhưng vẫn đưa một ID đã có lên đầu phần sắp phát, tổng vẫn 50. |
| <a id="pa5-tc-050-003-08"></a>`PA5-TC-050-003-08` | Dịch vụ thật | Dùng khi shuffle đang bật | Ghim T4 rồi bấm Next. T4 phát trước T2 và T3 dù shuffle bật. |
| <a id="pa5-tc-050-003-09"></a>`PA5-TC-050-003-09` | Dịch vụ thật | Đến cuối bài hiện tại | Phát đúng bài vừa được đặt lượt kế. |
| <a id="pa5-tc-050-003-10"></a>`PA5-TC-050-003-10` | Dịch vụ thật | Reload trước lúc chuyển bài | Giữ thứ tự đã xác nhận. |

## UC-050-004 · Đổi thứ tự bài sắp phát

[Đặc tả](../../../../docs/requirements/use-cases/050-queue-management/UC-050-004-reorder-upcoming-queue.md) · Nhóm 050 · [053](../../../../specs/050-queue-management/053-reorder-queue/spec.md) · [Quickstart](../../../../specs/050-queue-management/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang phát, sắp tới T2, T3, T4. Có chuỗi hai lần xuất hiện với khóa khác nhau để kiểm ca 07.

**Bổ sung khi đối chiếu Spec Kit** — Thử T4 lên đầu, phím lên xuống và hủy kéo. Chụp thứ tự occurrenceId, focus và trạng thái disabled. Nếu chưa có nguồn tạo hai lần xuất hiện, ghi bị chặn.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-050-004-01"></a>`PA5-TC-050-004-01` | Dịch vụ thật | Kéo bài lên đầu phần sắp phát | Thứ tự sau kéo là T1, T4, T2, T3 và giữ nguyên sau đọc lại. |
| <a id="pa5-tc-050-004-02"></a>`PA5-TC-050-004-02` | Dịch vụ thật | Dùng nút lên/xuống với bàn phím | Đúng vị trí và focus. |
| <a id="pa5-tc-050-004-03"></a>`PA5-TC-050-004-03` | Dịch vụ thật | Thả vào cùng vị trí | Danh sách giữ nguyên. |
| <a id="pa5-tc-050-004-04"></a>`PA5-TC-050-004-04` | Dịch vụ thật | Hủy kéo | Khôi phục thứ tự ban đầu. |
| <a id="pa5-tc-050-004-05"></a>`PA5-TC-050-004-05` | Dịch vụ thật | Thử di chuyển bài đang phát | Không cho kéo hoặc dùng nút di chuyển T1, đồng hồ vẫn chạy. |
| <a id="pa5-tc-050-004-06"></a>`PA5-TC-050-004-06` | Dịch vụ thật | Chọn Next sau khi đổi thứ tự | Phát đúng bài mới ở đầu. |
| <a id="pa5-tc-050-004-07"></a>`PA5-TC-050-004-07` | Dịch vụ thật | Thử đổi hai mục trùng ID bài nhưng khác lần xuất hiện | Đúng mục được di chuyển. |
| <a id="pa5-tc-050-004-08"></a>`PA5-TC-050-004-08` | Fixture | Bài hiện tại kết thúc trong lúc kéo | T2 trở thành hiện tại. Không di chuyển T2 hoặc mục khác thay cho occurrenceId vừa kéo. |
| <a id="pa5-tc-050-004-09"></a>`PA5-TC-050-004-09` | Dịch vụ thật | Ở đầu/cuối danh sách | Nút vượt biên không thao tác. |
| <a id="pa5-tc-050-004-10"></a>`PA5-TC-050-004-10` | Dịch vụ thật | Reload sau khi đổi | Giữ thứ tự đã lưu. |

## UC-050-005 · Bỏ một bài khỏi hàng chờ

[Đặc tả](../../../../docs/requirements/use-cases/050-queue-management/UC-050-005-remove-track-from-queue.md) · Nhóm 050 · [052](../../../../specs/050-queue-management/052-add-and-remove-queue-items/spec.md) · [Quickstart](../../../../specs/050-queue-management/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang phát, T2, T3, T4 sắp tới. Có thể ghim T2 bằng Play Next.

**Bổ sung khi đối chiếu Spec Kit** — So mảng ID sau bỏ T3, T2 hoặc T4 từ cùng trạng thái gốc. Với hai lần xuất hiện, phân biệt bằng occurrenceId như 050-004.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-050-005-01"></a>`PA5-TC-050-005-01` | Dịch vụ thật | Bỏ một bài ở giữa | Chỉ mất đúng mục được chọn. |
| <a id="pa5-tc-050-005-02"></a>`PA5-TC-050-005-02` | Dịch vụ thật | Bỏ bài kế tiếp | Khi chuyển sẽ phát đúng mục đứng sau. |
| <a id="pa5-tc-050-005-03"></a>`PA5-TC-050-005-03` | Dịch vụ thật | Bỏ bài cuối danh sách sắp phát | Có trạng thái không có bài sắp tới. |
| <a id="pa5-tc-050-005-04"></a>`PA5-TC-050-005-04` | Dịch vụ thật | Thử bỏ bài đang phát từ chức năng này | Không có thao tác bỏ T1, vị trí phát và hàng chờ còn nguyên. |
| <a id="pa5-tc-050-005-05"></a>`PA5-TC-050-005-05` | Dịch vụ thật | Bỏ một trong hai mục giống bài | Giữ đúng mục còn lại. |
| <a id="pa5-tc-050-005-06"></a>`PA5-TC-050-005-06` | Fixture | Xóa trong lúc đang chuyển bài | Đúng mục và không dừng nhầm. |
| <a id="pa5-tc-050-005-07"></a>`PA5-TC-050-005-07` | Dịch vụ thật | Reload sau khi bỏ | Mục đã bỏ không tự trở lại. |
| <a id="pa5-tc-050-005-08"></a>`PA5-TC-050-005-08` | Dịch vụ thật | Bấm bỏ một mục đã biến mất | Xử lý ổn định. |
| <a id="pa5-tc-050-005-09"></a>`PA5-TC-050-005-09` | Dịch vụ thật | Bỏ mục khi bật shuffle | Mục vừa bỏ không xuất hiện lại, giữ thứ tự hiển thị tương đối của các mục khác và giữ shuffle. |
| <a id="pa5-tc-050-005-10"></a>`PA5-TC-050-005-10` | Dịch vụ thật | Sau khi bỏ một mục ở hàng chờ đầy | Thêm lại được tới giới hạn. |

## UC-050-006 · Dọn phần sắp phát

[Đặc tả](../../../../docs/requirements/use-cases/050-queue-management/UC-050-006-clear-upcoming-queue.md) · Nhóm 050 · [051](../../../../specs/050-queue-management/051-view-queue/spec.md) · [Quickstart](../../../../specs/050-queue-management/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — T1 đang phát ở 10 giây, còn T2, T3. Lặp tắt, shuffle tắt trừ ca kiểm mode.

**Bổ sung khi đối chiếu Spec Kit** — Đọc lại số mục, trạng thái nút Dọn và dòng thời gian. Tách trường hợp còn một bài, đã rỗng, tạm dừng, tải lại.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-050-006-01"></a>`PA5-TC-050-006-01` | Dịch vụ thật | Dọn hàng chờ đang có nhiều bài | Xóa phần sắp phát, bài hiện tại giữ nguyên. |
| <a id="pa5-tc-050-006-02"></a>`PA5-TC-050-006-02` | Dịch vụ thật | Dọn khi chỉ có một bài sắp tới | Hiển thị hàng chờ rỗng. |
| <a id="pa5-tc-050-006-03"></a>`PA5-TC-050-006-03` | Dịch vụ thật | Dọn ở danh sách đã rỗng | Không có nút Dọn khi không còn bài sắp tới. T1 giữ nguyên. |
| <a id="pa5-tc-050-006-04"></a>`PA5-TC-050-006-04` | Dịch vụ thật | Quan sát trong lúc phát | Đồng hồ của bài hiện tại tiếp tục. |
| <a id="pa5-tc-050-006-05"></a>`PA5-TC-050-006-05` | Dịch vụ thật | Dọn khi bài hiện tại đang dừng | Giữ trạng thái tạm dừng. |
| <a id="pa5-tc-050-006-06"></a>`PA5-TC-050-006-06` | Dịch vụ thật | Thêm bài mới sau khi dọn | Hàng chờ mới dùng được. |
| <a id="pa5-tc-050-006-07"></a>`PA5-TC-050-006-07` | Dịch vụ thật | Reload sau khi dọn | Danh sách sắp phát vẫn trống. |
| <a id="pa5-tc-050-006-08"></a>`PA5-TC-050-006-08` | Dịch vụ thật | Dọn lúc bật shuffle | Số bài sắp phát bằng 0, T1 tiếp tục và trạng thái shuffle không tự đổi. |
| <a id="pa5-tc-050-006-09"></a>`PA5-TC-050-006-09` | Dịch vụ thật | Thử bấm dọn liên tiếp | Kết quả ổn định. |
| <a id="pa5-tc-050-006-10"></a>`PA5-TC-050-006-10` | Dịch vụ thật | Kết thúc bài hiện tại sau dọn | Tắt lặp thì kết thúc sau T1. Repeat One phát lại T1, không khôi phục T2 hoặc T3. |

## UC-050-007 · Lưu hàng chờ thành playlist

[Đặc tả](../../../../docs/requirements/use-cases/050-queue-management/UC-050-007-save-queue-as-playlist.md) · Nhóm 050 · [051](../../../../specs/050-queue-management/051-view-queue/spec.md) · [Quickstart](../../../../specs/050-queue-management/quickstart.md) · Đợt 2 · Chờ Khoa duyệt, ghi giờ và liên kết review khi có.

**Điều kiện và dữ liệu** — A có quyền tạo playlist, B không có quyền đọc riêng tư của A. Xếp T1, T3, T2.

**Bổ sung khi đối chiếu Spec Kit** — Chụp ID, chủ, tên, số playlist và playback trước lưu. Sau lưu mở từ thư viện, F5 và đọc lại thứ tự. Kiểm quyền ghi (05), lỗi tạm thời (09) và giới hạn 50 (07) bằng ca riêng.

| Mã ca | Chế độ | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-050-007-01"></a>`PA5-TC-050-007-01` | Dịch vụ thật | Dùng A lưu bài đang phát và hai bài tiếp theo | Tạo một playlist riêng của A với tên mặc định của hộp thoại, đúng thứ tự T1, T3, T2. T1 tiếp tục phát. |
| <a id="pa5-tc-050-007-02"></a>`PA5-TC-050-007-02` | Dịch vụ thật | Chuyển T2 lên ngay sau T1 rồi lưu với tên PA5 Huy. | Sau khi đưa T2 lên đầu phần sắp phát và đặt tên PA5 Huy, thư viện chỉ có một playlist mới với thứ tự T1, T2, T3 cả sau F5. |
| <a id="pa5-tc-050-007-03"></a>`PA5-TC-050-007-03` | Fixture | Hủy hộp thoại lưu | Hàng chờ, âm thanh và thư viện giữ nguyên. |
| <a id="pa5-tc-050-007-04"></a>`PA5-TC-050-007-04` | Dịch vụ thật | Mở lưu từ phiên khách, trở về mà không đăng nhập, rồi mở lưu lần nữa và đăng nhập (UC-050-007 EF-01) | Trở về thì hàng chờ và bài đang phát như cũ, chưa có playlist. Đăng nhập xong về cùng trang, hàng chờ còn nguyên, chỉ lưu khi A xác nhận. |
| <a id="pa5-tc-050-007-05"></a>`PA5-TC-050-007-05` | Fixture | Máy chủ từ chối quyền lưu (403) khi A bấm lưu | Hộp thoại báo lỗi, giữ tên đã nhập và không tự gửi lại. Thư viện không có playlist mới, hàng chờ và bài đang phát giữ nguyên. |
| <a id="pa5-tc-050-007-06"></a>`PA5-TC-050-007-06` | Fixture | Dùng tên không hợp lệ | Thử tên toàn khoảng trắng. Hiện lỗi, giữ dữ liệu để chỉnh lại, không ghi playlist. |
| <a id="pa5-tc-050-007-07"></a>`PA5-TC-050-007-07` | Dịch vụ thật | Lưu hàng chờ 50 bài tính cả bài đang phát | Đọc lại đủ 50 bài đúng thứ tự và kiểm không thêm được mục thứ 51. |
| <a id="pa5-tc-050-007-08"></a>`PA5-TC-050-007-08` | Fixture | Cho một bài sắp phát bị ẩn trước lúc lưu | Chỉ lưu T1, T2 đúng thứ tự, báo số bài đã lưu và số bài bị bỏ theo UC-050-007 EF-04 và [hợp đồng 061](../../../../specs/060-playlist-management/061-playlist-crud/contracts/playlist-crud.md). |
| <a id="pa5-tc-050-007-09"></a>`PA5-TC-050-007-09` | Fixture | Lưu T1, T3, T2 với từng lỗi: (a) mất phản hồi sau khi đã ghi, (b) 503 do đọc lại lỗi sau khi đã ghi, (c) 503 trước khi ghi. Sau mỗi lỗi, lưu lại cùng nội dung và `requestKey`. | Mỗi lần lỗi, hộp thoại giữ tên và báo chưa xác nhận được. Trước khi lưu lại, (a) và (b) đã có một playlist, (c) chưa có. Lưu lại: (a) và (b) trả đúng ID đã có với `deduplicated: true`, (c) tạo playlist mới và phản hồi không có `deduplicated`. Cả ba đều là lưu thành công. Sau F5, A có đúng một playlist, thứ tự T1, T3, T2. |
| <a id="pa5-tc-050-007-10"></a>`PA5-TC-050-007-10` | Dịch vụ thật | Mở phiên B sau khi A lưu | B không đọc được playlist riêng. Trở về A, phát theo thứ tự T1, T3, T2. |
