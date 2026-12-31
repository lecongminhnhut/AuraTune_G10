# PA5-23 · Chạy thử 220 ca Home, trình phát và hàng chờ

Nguyễn Thanh Huy · 28/12/2026, cập nhật 31/12/2026 · Chờ Mai Đăng Khoa duyệt. [Bộ ca](../cases/huy.md) · [Báo cáo lỗi](../bugs/huy.md) · Log rút gọn [28/12](runs/2026-12-28-huy-cases.txt), [29/12](runs/2026-12-29-huy-cases.txt), [30/12](runs/2026-12-30-huy-cases.txt), [31/12](runs/2026-12-31-huy-cases.txt)

Đây là lượt chạy thử để tìm lỗi trước khi bộ ca được duyệt, **không phải kết quả nghiệm thu PA5-32**. Giao diện thật chạy trên Chromium không cửa sổ, mọi phản hồi API và âm thanh là dữ liệu mẫu trong [pa5Listener.js](../../../../src/frontend/e2e/fixtures/pa5Listener.js). Kết quả “Đạt” chưa chứng minh gì về Supabase, quyền ở máy chủ, Cloudinary, Firefox, loa hay thiết bị cảm ứng thật.

## Kết quả

| Lượt | Phiên bản | Đạt | Không đạt | Chờ chốt | Bỏ qua |
| --- | --- | ---: | ---: | ---: | ---: |
| Đợt 1, lần đầu | `0b567be` | 96 | 14 | 0 | 0 |
| Đợt 2, lần đầu | `409926d` (đã sửa lỗi đợt 1) | 100 | 9 | 0 | 1 |
| Cả 220 ca sau khi sửa | `11b43c8` | 213 | 3 | 3 | 1 |
| Cả 220 ca sau khi chốt F5 và âm lượng | `825f7a9` | 215 | 1 | 3 | 1 |
| Cả 220 ca sau review ngày 29/12 | `088e0ee` | 215 | 1 | 3 | 1 |
| Cả 220 ca sau khi sửa thứ tự album (082-FR-014) | `a84b274` | 215 | 1 | 3 | 1 |
| Cả 220 ca sau quyết định và review ngày 30/12 | `5e39c28` | 218 | 0 | 1 | 1 |
| Cả 220 ca sau khi sửa nút Phát (040-013) | `a1bb6ef` | 218 | 0 | 1 | 1 |
| Cả 220 ca sau khi gộp #149 và review ngày 31/12 | `7e32cd6` | 219 | 0 | 0 | 1 |

Ca 050-007-08 lần đầu tính là đạt vì test chỉ ghi lại hành vi hiện có, trong đó số bài đã lưu bị báo sai. Lỗi này vẫn được ghi ở 050-004. Ba ca chờ chốt có một phần kỳ vọng cần nhóm quyết định, phần còn lại đã đạt. Ba ca không đạt (040-002-10, 040-006-07, 050-001-01) lần đầu chỉ ghi lại hành vi hiện có. Sau review của Khoa trên #136, kỳ vọng được chốt theo đặc tả nên ba ca này tính là không đạt, lỗi ghi ở 040-012 và 050-006.

Ngày 28/12, hai đặc tả được sửa: đang nghe mà F5 thì nhạc phát tiếp (045-FR-012), âm lượng và tắt tiếng giữ nguyên sau F5 (042-FR-010). Ca 040-006-07 và 040-002-10 vì vậy đạt ở `825f7a9`, còn 050-001-01 vẫn không đạt. Toàn bộ 220 ca đã chạy lại ở bản này.

Ngày 29/12, sau review của Nhựt và Khoa: phát album giữ các bài đang chờ (PA4-D03), lượt kiểm quyền phát đến muộn không ghi đè thao tác mới, bình luận chỉ được báo đã gửi khi có phản hồi của máy chủ. Kỳ vọng của 020-005-04, 020-005-06, 040-009-09, 050-007-04, 050-007-05, 050-007-08 và 050-007-09 đổi theo, test cùng mã đã sửa và toàn bộ 220 ca chạy lại ở `088e0ee`.

Bản `a84b274` sửa thêm một lỗi Nhựt tìm ra: khi bật ngẫu nhiên, bấm một dòng album mà bài đó vừa bị ẩn thì phát bài kế tiếp theo thứ tự album. Frontend 449/449, build thành công, `qa-regressions` 19 đạt và 1 bỏ qua. Backend không đổi.

Trên `088e0ee`: frontend 447/447, backend 560 đạt và 27 bỏ qua vì cần container, build thành công, `qa-regressions` 19 đạt và 1 bỏ qua, G120 28/28.

Ngày 30/12, Khoa chốt ba điểm: Home báo lỗi lịch sử cố định kèm nút Thử lại, Phát tiếp theo hỏi máy chủ trước khi đổi hàng chờ, bấm hoặc chạm ngoài không đóng bảng hàng chờ. Đặc tả, ứng dụng và ba ca 020-003-08, 050-003-06, 050-001-01 đổi theo. Còn 020-001-02 chờ Nhựt chốt. Bản `5e39c28` cũng sửa lỗi Nhựt tìm ra (Thử lại một album không phát được thì phát bài ngoài album) và lỗi bài của danh sách riêng lóe lên khi đăng xuất. Trên bản này: frontend 457/457, build thành công, 220 ca Chromium như bảng trên, `pa5-regressions` 7/7, `qa-regressions` 19 đạt và 1 bỏ qua, các ca trợ lý chat `agentWorkflow` 28/28. Backend không đổi. Bản `a1bb6ef` thêm lỗi 040-013 tìm thấy khi diễn tập trên dịch vụ thật, `pa5-regressions` 8/8, frontend 457/457.

Ngày 31/12, Nhựt duyệt lời chào theo tên và vị trí lối tắt (#149) nên 020-001-02 không còn chờ chốt. Bản `7e32cd6` sửa thêm lỗi 050-007 Nhựt tìm ra: bỏ riêng bài cuối đang chờ không còn làm mất lựa chọn Phát tiếp theo của bài khác. Trên bản này: frontend 458/458, build thành công, 220 ca Chromium như bảng trên, `pa5-regressions` 9/9, `qa-regressions` 19 đạt và 1 bỏ qua, `agentWorkflow` 28/28. Ca bỏ qua là 040-010-03 vì ca hỏi về hộp thoại xác nhận xóa, còn UC-040-010 và ứng dụng không có hộp thoại này. Ở `83a87c7`, ca được viết lại theo UC-040-010 EF-01 (mất quyền admin trước khi bấm xóa). Nhóm 040-010 chạy lại ở bản đó đạt 10/10, nên cả 220 mã đều đã có lượt đạt.

## Chạy lại

```powershell
npm.cmd --prefix src/frontend ci
npm.cmd --prefix src/backend ci
Set-Location src/frontend
node --test e2e/pa5-020-home.spec.js
node --test --test-name-pattern="PA5-TC-040-001-10" e2e/pa5-040-controls.spec.js
```

Tên test bắt đầu bằng mã ca. Các tệp dài 2 đến 4 phút, có thể chạy song song.

## Từng ca

Cột quan sát ghi ở lần chạy đầu, phần có ngày 29/12 ghi ở lần chạy sau review. Ca có lỗi dẫn tới mô tả và phần sửa.

### UC-020-001

[pa5-020-home.spec.js](../../../../src/frontend/e2e/pa5-020-home.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [020-001-01](../cases/huy.md#pa5-tc-020-001-01) | Đạt | Đạt | Khách thấy đúng thứ tự các mục: Phổ biến trên AuraTune, Album mới, Đang được yêu thích, Nghệ sĩ nổi bật, Tuyển tập, Thể loại (5 thẻ gợi ý, 5 bài, 5 album, 4 playlist, 6 thể loại). Không có mục cá nhân, không gửi request /users hay /recommendations, không hiện bài X. |  |
| [020-001-02](../cases/huy.md#pa5-tc-020-001-02) | Không đạt | Đạt | Sau khi đăng nhập A, mục gợi ý hiện T10–T14 và Nghe gần đây hiện T2, T1, T3, T4 đúng. Trang không có lời chào chứa "Listener A", và khối Lối tắt phát nhạc nằm sau mục gợi ý thay vì ngay sau hero. | [020-007](../bugs/huy.md#pa5-bug-020-007) |
| [020-001-03](../cases/huy.md#pa5-tc-020-001-03) | Đạt | Đạt | Đang phát T2 ở /charts, bấm Trang chủ thì URL thành /. T2 vẫn phát cùng nguồn, đồng hồ đi tiếp, âm lượng và hàng chờ không đổi. |  |
| [020-001-04](../cases/huy.md#pa5-tc-020-001-04) | Không đạt | Đạt | Năm liên kết tới đúng /explore, /albums/new, /charts, /playlists/for-you, /genres và T1 vẫn phát. "Xem thêm" của Nghệ sĩ nổi bật mở /search?type=artists chỉ có "Enter at least 2 characters", không có nghệ sĩ nào. | [020-003](../bugs/huy.md#pa5-bug-020-003) |
| [020-001-05](../cases/huy.md#pa5-tc-020-001-05) | Đạt | Đạt | Khách bấm Bài hát đã thích thì tới /login?next=/playlist/liked. Đăng nhập A xong về /playlist/liked và thấy T9 đã thích. |  |
| [020-001-06](../cases/huy.md#pa5-tc-020-001-06) | Đạt | Đạt | Ở 320, 390 và 820 px (Chromium giả lập cảm ứng) không cuộn ngang, không phần tử nào tràn mép. Chạm nút phát trên thẻ bài, album, playlist lần lượt phát T1, T4, T8; mở album và thanh điều hướng dưới đều dùng được. |  |
| [020-001-07](../cases/huy.md#pa5-tc-020-001-07) | Đạt | Đạt | Lần lượt trả rỗng album, bài phổ biến, nghệ sĩ: chỉ mục đó hiện thông báo "Chưa có…" tương ứng, các mục khác đủ dữ liệu. Không có playlist công khai thì mục Tuyển tập hiện 5 tuyển tập từ kho nhạc. |  |
| [020-001-08](../cases/huy.md#pa5-tc-020-001-08) | Đạt | Đạt | Trả 503 lần lượt cho album mới, bài phổ biến, nghệ sĩ, playlist: chỉ mục đó báo lỗi, ba mục còn lại hiển thị. Bấm Thử lại chỉ gửi lại đúng request của mục lỗi và nội dung hiện ra. |  |
| [020-001-09](../cases/huy.md#pa5-tc-020-001-09) | Đạt | Đạt | Cả năm nguồn 503 thì chỉ có một thông báo chung "Không tải được nội dung trang chủ…". Thử lại khi còn lỗi thì thông báo trở lại; khi dịch vụ phục hồi, các mục hiện đủ và phát được T2. |  |
| [020-001-10](../cases/huy.md#pa5-tc-020-001-10) | Đạt | Đạt | Giữ phản hồi lịch sử và gợi ý của A, đăng xuất rồi đăng nhập B, sau đó mới thả. Home vẫn chỉ hiện gợi ý của B (T20, T21), không có mục Nghe gần đây và không còn tên Listener A. |  |

### UC-020-002

[pa5-020-home.spec.js](../../../../src/frontend/e2e/pa5-020-home.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [020-002-01](../cases/huy.md#pa5-tc-020-002-01) | Đạt | Đạt | Ứng viên T14, X, T10, T12, T11, T15, T13: Home hiện đúng 5 thẻ T14, T10, T12, T11, T15 và không có X. Request gửi type=song&limit=5 bằng phiên của A. Việc lọc X do phản hồi giả lập thực hiện, giống backend. |  |
| [020-002-02](../cases/huy.md#pa5-tc-020-002-02) | Đạt | Đạt | Nút Play trên thẻ phát T12 ở thanh dưới, URL vẫn là /, vị trí cuộn không đổi, trình phát toàn màn hình không mở. Bấm lại thì tạm dừng và đồng hồ đứng yên. |  |
| [020-002-03](../cases/huy.md#pa5-tc-020-002-03) | Đạt | Đạt | Bấm ảnh hoặc tiêu đề playlist mở /playlist/71 và không phát nhạc. Bấm ảnh thẻ T11 hoặc tiêu đề T13 mở trình phát toàn màn hình đúng bài; bài hát không có trang riêng nên đây được coi là chi tiết. |  |
| [020-002-04](../cases/huy.md#pa5-tc-020-002-04) | Đạt | Đạt | Khách thấy bốn playlist công khai trong mục Tuyển tập, phát được Tuyển tập Một (T8, T9) và mở /playlist/71 không cần đăng nhập. Mục gợi ý đầu trang của khách hiện bài phổ biến, không phải playlist. |  |
| [020-002-05](../cases/huy.md#pa5-tc-020-002-05) | Đạt | Đạt | Bấm Xem tất cả của mục gợi ý và nút Khám phá ở hero đều tới /explore. T10 tiếp tục phát, không nạp lại nguồn, đồng hồ đi tiếp. |  |
| [020-002-06](../cases/huy.md#pa5-tc-020-002-06) | Đạt | Đạt | Playlist gồm X và T1–T51: phát T1, hàng chờ đúng T1–T50, bảng ghi 50/50 bài và Tiếp theo · 49, không có T51. Có thông báo giữ tối đa 50 bài. |  |
| [020-002-07](../cases/huy.md#pa5-tc-020-002-07) | Đạt | Đạt | Playlist X, T6, T7 phát T6 với hàng chờ T6, T7. Hết T6 thì chuyển sang T7; không có request stream nào cho X. |  |
| [020-002-08](../cases/huy.md#pa5-tc-020-002-08) | Đạt | Đạt | Bấm phát Tuyển tập Ẩn hiện "chưa có bài nào phát được". T8 đang phát vẫn chạy tiếp, hàng chờ vẫn là T8, T9 và không có request stream cho X. |  |
| [020-002-09](../cases/huy.md#pa5-tc-020-002-09) | Không đạt | Đạt | Cả ba kiểu lỗi đều chuyển sang bài phổ biến T2, T1, T30, T31 nhưng tiêu đề vẫn là "Có thể bạn sẽ thích". Chỉ kiểu 200 kèm AI_SERVICE_UNAVAILABLE có thông báo; 503 và mất mạng không có. Sau khi sửa: bấm T1 trong mục phổ biến thì phát T1, bấm Tuyển tập Một thì phát T8 với hàng chờ T8, T9. Khi dịch vụ phục hồi, tải lại thì gợi ý T10–T14 trở lại. | [020-001](../bugs/huy.md#pa5-bug-020-001) |
| [020-002-10](../cases/huy.md#pa5-tc-020-002-10) | Đạt | Đạt | Khi gợi ý bị giữ, mục đó hiện khung tải, Nghe gần đây vẫn đủ, phát được T4 và mở được /albums/new. Thả phản hồi thì hiện T10–T14, T4 không bị ngắt. |  |

### UC-020-003

[pa5-020-home.spec.js](../../../../src/frontend/e2e/pa5-020-home.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [020-003-01](../cases/huy.md#pa5-tc-020-003-01) | Đạt | Đạt | Nghe gần đây hiện đúng T2, T1, T3, T4, mỗi bài một lần, không có X. Request lịch sử chỉ gửi bằng phiên của A. |  |
| [020-003-02](../cases/huy.md#pa5-tc-020-003-02) | Không đạt | Đạt | Bấm T3 thì phát ngay với hàng chờ T3, T4; bấm tiêu đề T2 cho T2, T1, T3, T4, đều đúng. Ở lần mở mới, bấm Play của T1 (bài đang nằm sẵn trong trình phát) thì T1 phát nhưng hàng chờ là T1–T50 của kho nhạc thay vì T1, T3, T4. | [020-004](../bugs/huy.md#pa5-bug-020-004) |
| [020-003-03](../cases/huy.md#pa5-tc-020-003-03) | Đạt | Đạt | Sau khi A đăng xuất, kể cả khi tải lại, khách thấy ba lối tắt playlist và Bài hát đã thích. Không có mục Nghe gần đây, không có request lịch sử; lối tắt mở đúng /playlist/71. |  |
| [020-003-04](../cases/huy.md#pa5-tc-020-003-04) | Đạt | Đạt | Đổi từ A sang B chưa có lịch sử, kể cả khi tải lại: không có Nghe gần đây, hiện ba lối tắt playlist, gợi ý là T20, T21 của B. |  |
| [020-003-05](../cases/huy.md#pa5-tc-020-003-05) | Đạt | Đạt | Xem lịch sử mở /history với tiêu đề "Lịch sử nghe & Thống kê". Danh sách có T2, T1, T2, T3, T4, T5, gồm cả lượt lặp và T5 không có ở Home. |  |
| [020-003-06](../cases/huy.md#pa5-tc-020-003-06) | Đạt | Đạt | Nghe T30 theo thời gian thật: qua mốc 20 giây chưa ghi, sau 30 giây có đúng một POST với listenedSeconds từ 30 trở lên. Quay lại và tải lại Home đều hiện T30, T2, T1, T3. Xóa lịch sử (T039) thì Home về lối tắt playlist. |  |
| [020-003-07](../cases/huy.md#pa5-tc-020-003-07) | Đạt | Đạt | X không xuất hiện. Ẩn thêm T2 thì danh sách là T1, T3, T4, T5; ẩn tiếp T1 thì còn T3, T4, T5. |  |
| [020-003-08](../cases/huy.md#pa5-tc-020-003-08) | Không đạt | Đạt | Lịch sử trả 503: lối tắt playlist hiện thay, gợi ý và phát album T4 vẫn dùng được. Lỗi chỉ hiện bằng một toast rồi tự ẩn; sau đó trên Home không còn trạng thái lỗi hay nút thử lại cho lịch sử. 30/12: mục Nghe gần đây giữ thông báo lỗi và nút Thử lại sau khi toast ẩn. Khi dịch vụ phục hồi, bấm Thử lại thì hiện T2, T1, T3, T4. Khách không thấy lỗi này. | [020-008](../bugs/huy.md#pa5-bug-020-008) |
| [020-003-09](../cases/huy.md#pa5-tc-020-003-09) | Đạt | Đạt | Trả 401 cho lịch sử hoặc gợi ý và refresh lỗi: Home về trạng thái khách với nút Đăng nhập và lối tắt playlist. Tên, email của A, Nghe gần đây và gợi ý riêng đều biến mất. |  |
| [020-003-10](../cases/huy.md#pa5-tc-020-003-10) | Đạt | Đạt | A thấy T2, T1, T3, T4. Đổi sang B có lịch sử T21, T20, T21 thì hiện T21, T20, giữ nguyên sau khi tải lại; phát T21 cho hàng chờ T21, T20. |  |

### UC-020-004

[pa5-020-charts-albums-share.spec.js](../../../../src/frontend/e2e/pa5-020-charts-albums-share.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [020-004-01](../cases/huy.md#pa5-tc-020-004-01) | Đạt | Đạt | Home hiện 5 bài T24 đến T20 (24 đến 20 lượt). Trang /charts chọn sẵn Tuần và hiện 20 bài T24 đến T5 giảm dần. Bài ẩn X có 99 lượt không xuất hiện. |  |
| [020-004-02](../cases/huy.md#pa5-tc-020-004-02) | Đạt | Đạt | /charts mở thẳng ra kỳ Tuần. Mở /charts?period=month&genre=ballad ở cửa sổ mới cho cùng 20 dòng, chọn sẵn Tháng và Ballad như khi bấm trên giao diện. |  |
| [020-004-03](../cases/huy.md#pa5-tc-020-004-03) | Đạt | Đạt | Kỳ Ngày xếp T2 (5 lượt, 23,5 giờ trước), T1 (3), T5 (1). T3 có 50 lượt từ 24,5 giờ trước được tính 0. Địa chỉ đổi thành ?period=day, trang không tải lại. |  |
| [020-004-04](../cases/huy.md#pa5-tc-020-004-04) | Đạt | Đạt | Tuần xếp T2 (9), T1 (5), T30 (4), T31 (4). Tháng xếp T3 (20), T2 (9), T1 (5), còn T4 nghe 60 ngày trước hiện 0. Đổi lại Tuần thì bảng về như cũ. |  |
| [020-004-05](../cases/huy.md#pa5-tc-020-004-05) | Đạt | Đạt | Chip R&B / Soul chỉ hiện 20 bài thuộc T26 đến T45 và ?genre=Soul-RnB cho cùng bảng. Ballad chỉ hiện T1 đến T25. Dòng T3 ghi Nghệ sĩ Mẫu rồi Khách Mời. |  |
| [020-004-06](../cases/huy.md#pa5-tc-020-004-06) | Đạt | Đạt | ?genre=jazz hiện "Chưa có bài hát thuộc jazz.", 0 dòng, nút Phát bảng xếp hạng bị khóa, T2 vẫn phát. Chọn Tất cả thì bảng tuần hiện lại. Thể loại rỗng chỉ mở được bằng địa chỉ vì chip chỉ có thể loại còn bài. |  |
| [020-004-07](../cases/huy.md#pa5-tc-020-004-07) | Không đạt | Đạt | Bấm nút phát ở dòng T2, bài tiếp theo và Phát bảng xếp hạng đều đúng thứ tự bảng. Ở lần mở đầu tiên, bấm nút phát ở dòng T1 thì T1 phát nhưng hàng chờ là 50 bài catalog T1, T2, T3... thay vì T1, T4, T5... của bảng. | [020-004](../bugs/huy.md#pa5-bug-020-004) |
| [020-004-08](../cases/huy.md#pa5-tc-020-004-08) | Đạt | Đạt | A thích T2: có một PUT /songs/102/like của A, tải lại vẫn hiện Bỏ thích, trang Bài hát đã thích có đúng T2. Khách bấm tim thì được đưa tới /login và không có PUT mới. |  |
| [020-004-09](../cases/huy.md#pa5-tc-020-004-09) | Không đạt | Đạt | Trang Charts đúng: hòa 4 lượt xếp T31 (tổng 14), T28, T29, T30. Tuần rỗng xếp T4 (40), T3 (20), T6 (20) và có câu báo xếp theo tổng lượt nghe. Mục trên Home cùng thứ tự nhưng cả 5 dòng ghi 0 lượt nghe và không có nhãn dự phòng. | [020-002](../bugs/huy.md#pa5-bug-020-002) |
| [020-004-10](../cases/huy.md#pa5-tc-020-004-10) | Đạt | Đạt | Lỗi 503 hiện "Không tải được bảng xếp hạng." và 0 dòng, bảng nghệ sĩ vẫn hiện, T2 vẫn phát. Thử lại khi còn lỗi gửi đúng một yêu cầu mới, khi hết lỗi thì hiện bảng tháng. |  |

### UC-020-005

[pa5-020-charts-albums-share.spec.js](../../../../src/frontend/e2e/pa5-020-charts-albums-share.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [020-005-01](../cases/huy.md#pa5-tc-020-005-01) | Đạt | Đạt | Hiện đúng 5 thẻ P, Dài, Rỗng, Q, R theo ngày giảm dần, không có Album Cũ. Mỗi thẻ có ảnh tải được, tên và dòng 2026 · Nghệ sĩ Mẫu. |  |
| [020-005-02](../cases/huy.md#pa5-tc-020-005-02) | Đạt | Đạt | Bấm ảnh Album P mở /album/31 với cùng ảnh bìa, tiêu đề Album P, nghệ sĩ Nghệ sĩ Mẫu, 2 bài theo thứ tự T3, T1. |  |
| [020-005-03](../cases/huy.md#pa5-tc-020-005-03) | Đạt | Đạt | Khám phá thêm mở /albums/new, liệt kê đủ 6 album, mới nhất trước. Đạt theo câu chữ của ca. 025-FR-010 và UC AF-02 lại ghi trang Explore (/explore), nên tài liệu và giao diện đang lệch nhau. |  |
| [020-005-04](../cases/huy.md#pa5-tc-020-005-04) | Không đạt | Đạt | Phát Album Q lúc mới mở đúng: T4 rồi T5, vẫn ở Home. Khi đang phát mục Đang được yêu thích (T2, T1, T30, T31, T4) rồi phát Album Q thì T4 chạy nhưng bài kế là T1, không phải T5. 29/12: đang nghe Album Q rồi phát Album P thì hàng chờ là T3, T1, T5. | [020-005](../bugs/huy.md#pa5-bug-020-005) |
| [020-005-05](../cases/huy.md#pa5-tc-020-005-05) | Đạt | Đạt | Album P phát T3, hàng chờ là T3, T1. T3 hết thì tự sang T1. Không có yêu cầu âm thanh nào cho X. |  |
| [020-005-06](../cases/huy.md#pa5-tc-020-005-06) | Không đạt | Đạt | T1 phát, hàng chờ đúng T1 đến T50 (50/50 bài), không có T51. Không có thông báo nào về bài bị bỏ lại trong 8 giây sau khi bấm. 29/12: đang chờ 49 bài mà phát album T51, T1 thì hàng chờ là T51, T1 đến T49, có thông báo 1 bài ở cuối bị bỏ ra. | [020-006](../bugs/huy.md#pa5-bug-020-006) |
| [020-005-07](../cases/huy.md#pa5-tc-020-005-07) | Đạt | Đạt | Hiện "Album “Album Rỗng” chưa có bài nào phát được.", T2 phát tiếp không bị phát lại từ đầu, hàng chờ giữ nguyên. Trang /album/33 vẫn mở được. |  |
| [020-005-08](../cases/huy.md#pa5-tc-020-005-08) | Đạt | Đạt | Mục album hiện "Chưa có album mới.", không có báo lỗi. Tuyển tập vẫn hiện và T2 trong mục phổ biến phát được. |  |
| [020-005-09](../cases/huy.md#pa5-tc-020-005-09) | Đạt | Đạt | Phản hồi Album P đến sau khi đã sang Album Q: trang vẫn là Album Q, phát T4, hàng chờ T4, T5. Âm thanh T3 đến muộn cũng không thay T6 của Album R, chỉ một bài phát. |  |
| [020-005-10](../cases/huy.md#pa5-tc-020-005-10) | Đạt | Đạt | Chỉ mục album báo "Không tải được album mới.", T2 vẫn phát được từ mục khác. Bấm Thử lại hiện 5 album và nhạc không ngắt. |  |

### UC-040-001

[pa5-040-controls.spec.js](../../../../src/frontend/e2e/pa5-040-controls.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-001-01](../cases/huy.md#pa5-tc-040-001-01) | Đạt | Đạt | Bấm ảnh bìa hàng T2 (Mưa Cuối Hạ) ở mục Đang được yêu thích: audio phát /songs/102/stream, thời lượng 120 giây, currentTime tăng. Trình phát đầy đủ và thanh dưới cùng hiện đúng bài, nghệ sĩ, 2:00 và nút Tạm dừng. |  |
| [040-001-02](../cases/huy.md#pa5-tc-040-001-02) | Đạt | Đạt | Khi pause, currentTime đứng yên. Phát lại từ đúng vị trí (lệch tối đa 0,3 giây), cùng phần tử audio, cùng currentSrc, không có request stream mới. Từ lúc bấm đến sự kiện playing: 20 ms. |  |
| [040-001-03](../cases/huy.md#pa5-tc-040-001-03) | Đạt | Đạt | Từ T2 ở khoảng giây 10, bấm Bài tiếp theo thì T3 (id 103) phát, sự kiện playing đầu tiên ở dưới 0,5 giây. |  |
| [040-001-04](../cases/huy.md#pa5-tc-040-001-04) | Đạt | Đạt | Bấm Bài trước khi T2 ở giây 2 đến 3: T1 (id 101) phát từ đầu, tiêu đề đổi theo. |  |
| [040-001-05](../cases/huy.md#pa5-tc-040-001-05) | Đạt | Đạt | Bấm Bài trước khi T2 ở giây 4 đến 5: vẫn là T2 và tua về 0, T1 không được tải. |  |
| [040-001-06](../cases/huy.md#pa5-tc-040-001-06) | Đạt | Đạt | T3 hết ở giây 120: đồng hồ đứng yên, hiện nút Phát, không có request stream T1. Bấm Phát thì T3 phát lại từ đầu. |  |
| [040-001-07](../cases/huy.md#pa5-tc-040-001-07) | Đạt | Đạt | Qua Khám phá, Bảng xếp hạng và Trang chủ, T2 vẫn phát và currentTime tăng liên tục. Nguồn chỉ nạp một lần, không có sự kiện pause, thanh dưới cùng khớp trạng thái. |  |
| [040-001-08](../cases/huy.md#pa5-tc-040-001-08) | Đạt | Đạt | Tài khoản A nghe tới giây 29 rồi dừng: không có POST /users/me/history. Lượt nghe mới qua giây 30 tạo đúng một POST với songId 102, listenedSeconds 30. |  |
| [040-001-09](../cases/huy.md#pa5-tc-040-001-09) | Đạt | Đạt | F5 khi đang phát và trình duyệt chặn autoplay: T2 dừng, có nút Nghe tiếp. Bấm nút thì T2 phát tiếp gần vị trí cũ, T1 và T3 không được tải. Ca này tạo tình huống chặn bằng F5, chưa thử nhánh tự chuyển bài khi hết bài. |  |
| [040-001-10](../cases/huy.md#pa5-tc-040-001-10) | Không đạt | Đạt | Phần đạt: lỗi stream hiện thông báo với Thử lại và Bỏ qua, không tự thử lại; Thử lại phát tiếp T2 quanh giây 10. Khi cả hàng chờ bị ẩn và bật lặp, mỗi bài chỉ được kiểm một lần, không bài nào phát. Phần lỗi: bấm Bỏ qua chỉ đổi tiêu đề sang T3, nút vẫn là Phát, audio vẫn giữ nguồn 102 và không chạy. | [040-002](../bugs/huy.md#pa5-bug-040-002) |

### UC-040-002

[pa5-040-controls.spec.js](../../../../src/frontend/e2e/pa5-040-controls.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-002-01](../cases/huy.md#pa5-tc-040-002-01) | Đạt | Đạt | Kéo bằng chuột từ 40 về 10 rồi lên 80: thanh trượt và audio.volume cùng là 10 rồi 80, nhạc vẫn phát. Thanh dưới cùng cũng hiện 80. |  |
| [040-002-02](../cases/huy.md#pa5-tc-040-002-02) | Đạt | Đạt | Kéo về 0: volume 0, muted=false, biểu tượng chuyển sang tắt tiếng, đồng hồ vẫn chạy. Kéo lên 40: volume 0,4, biểu tượng trở lại. Chưa kiểm bằng loa thật. |  |
| [040-002-03](../cases/huy.md#pa5-tc-040-002-03) | Đạt | Đạt | Kéo vượt xa mép phải: thanh trượt 100, audio.volume 1. Nhấn thêm mũi tên phải vẫn giữ 100. |  |
| [040-002-04](../cases/huy.md#pa5-tc-040-002-04) | Đạt | Đạt | Tắt tiếng khi đang phát: muted=true, volume vẫn 0,4, thanh trượt hiện 0, nút Bật tiếng có aria-pressed=true. currentTime vẫn tăng. |  |
| [040-002-05](../cases/huy.md#pa5-tc-040-002-05) | Đạt | Đạt | Bật lại ở trình phát đầy đủ và ở thanh dưới cùng: muted=false, volume và thanh trượt về 40. |  |
| [040-002-06](../cases/huy.md#pa5-tc-040-002-06) | Đạt | Đạt | Đang tắt tiếng, kéo tới 80: muted=false, audio.volume đúng 0,8, thanh trượt 80. |  |
| [040-002-07](../cases/huy.md#pa5-tc-040-002-07) | Đạt | Đạt | Mức 40 giữ nguyên khi bấm Bài tiếp theo sang T2, khi T2 tự hết sang T3 và khi chọn T30 từ Home. |  |
| [040-002-08](../cases/huy.md#pa5-tc-040-002-08) | Đạt | Đạt | Tab tới được thanh âm lượng. Mỗi mũi tên đổi 1 đơn vị (40, 41, 42, 41, 40), Home về 0, End lên 100, không vượt biên. Focus còn trên thanh, không gây tua. Enter và Space tắt rồi bật tiếng được. |  |
| [040-002-09](../cases/huy.md#pa5-tc-040-002-09) | Đạt | Đạt | Màn 390x844, kéo bằng sự kiện cảm ứng CDP từ 40 tới 80: thanh trượt 80, audio.volume 0,8. Không có sự kiện seeking, T1 vẫn phát, URL không đổi. Đây là cảm ứng mô phỏng, chưa phải thiết bị thật. |  |
| [040-002-10](../cases/huy.md#pa5-tc-040-002-10) | Đạt | Đạt | F5 khi đang phát: mức đã lưu 0,4, sau F5 vẫn 40. F5 khi đang dừng: không lưu mức nào, sau F5 về mặc định 68. Thanh trượt khớp với audio ở cả hai lần. Sau khi sửa: F5 lúc đang phát, tạm dừng hay tắt tiếng đều giữ mức 40, tab mới bắt đầu ở 68. | [040-012](../bugs/huy.md#pa5-bug-040-012) |

### UC-040-003

[pa5-040-controls.spec.js](../../../../src/frontend/e2e/pa5-040-controls.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-003-01](../cases/huy.md#pa5-tc-040-003-01) | Đạt | Đạt | Bấm giữa thanh tua: seeked ở khoảng giây 60 và T2 phát tiếp. Kéo trên thanh dưới cùng tới 90 cũng phát tiếp. Thời gian hiển thị khớp đồng hồ audio, nguồn không nạp lại. |  |
| [040-003-02](../cases/huy.md#pa5-tc-040-003-02) | Đạt | Đạt | Đang dừng ở khoảng giây 10, tua tới 60: currentTime khoảng 60 và đứng yên, vẫn là nút Phát. Bấm Phát thì chạy tiếp từ khoảng 60. |  |
| [040-003-03](../cases/huy.md#pa5-tc-040-003-03) | Đạt | Đạt | Khi đang dừng, mỗi mũi tên đổi đúng 1 giây trên cả thanh tua và audio. Home về 0, End tới 120, không vượt biên. aria-valuetext cập nhật (ví dụ 2:00 trên 2:00), focus giữ nguyên. |  |
| [040-003-04](../cases/huy.md#pa5-tc-040-003-04) | Đạt | Đạt | Kéo quá mép trái từ khoảng giây 60: seeked ở 0, T2 phát tiếp từ đầu, không chuyển sang T1. |  |
| [040-003-05](../cases/huy.md#pa5-tc-040-003-05) | Đạt | Đạt | Tua tới 119, T2 phát hết và T3 tự phát. Chỉ có một sự kiện ended, nguồn nạp lần lượt 102 rồi 103, sau đó vẫn ở T3. |  |
| [040-003-06](../cases/huy.md#pa5-tc-040-003-06) | Đạt | Đạt | Chọn dòng Phút thứ nhất (mốc 60): seeked ở khoảng giây 60, phát tiếp, dòng có aria-current=true. Khi đang dừng, chọn dòng Mưa rơi thì về 0 và phát. |  |
| [040-003-07](../cases/huy.md#pa5-tc-040-003-07) | Đạt | Đạt | Chỉ có sẵn 20 giây đầu, tua tới 60: thanh tua báo đang tải, currentTime đứng ở 60. Mọi phản hồi là 206 với Content-Range khớp Range, trình duyệt xin byte 950272 (ngay trước giây 60). Có dữ liệu thì giữ đúng trạng thái đang phát hoặc đang dừng. |  |
| [040-003-08](../cases/huy.md#pa5-tc-040-003-08) | Đạt | Đạt | Nghe 10 giây, tua tới 60, nghe tới giây 77 (khoảng 27 giây thực nghe): không có POST lịch sử. Lượt mới nghe liên tục qua 30 giây: đúng một POST với listenedSeconds 30. |  |
| [040-003-09](../cases/huy.md#pa5-tc-040-003-09) | Đạt | Đạt | T2 bị ẩn trong lúc chờ dữ liệu ở giây 60, stream trả 410: hiện lỗi, đồng hồ đứng yên. Thử lại báo Bài hát không khả dụng và không xin stream nữa. Sau đó chọn T30 từ Home vẫn phát được. Phản hồi lỗi được trả sau hơn 500 ms; nếu trả nhanh thì gặp lỗi mất thông báo nêu ở ca 040-003-10. |  |
| [040-003-10](../cases/huy.md#pa5-tc-040-003-10) | Không đạt | Đạt | Phần đạt: range trả 503 thì báo lỗi, có Thử lại, đồng hồ đứng yên và thử lại phát được T2. Phần lỗi: cạnh thông báo lỗi vẫn hiện 1:00 trên 2:00 thay vì vị trí trước khi tua (khoảng giây 10). Khi lỗi tới sau lệnh tua 15 ms, thông báo và nút Thử lại biến mất, thanh tua kẹt ở 1:00 trên 2:00, đang tải. | [040-003](../bugs/huy.md#pa5-bug-040-003) |

### UC-040-004

[pa5-040-modes-fullscreen.spec.js](../../../../src/frontend/e2e/pa5-040-modes-fullscreen.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-004-01](../cases/huy.md#pa5-tc-040-004-01) | Đạt | Đạt | Bật shuffle: T1 phát tiếp, không tải lại luồng, hàng chờ vẫn hiện T1–T5, aria-pressed=true ở cả hai giao diện. Bốn lần Next đều ra bài khác bài đang phát và nằm trong hàng; ép số ngẫu nhiên thì nhảy thẳng tới T5, và khi T5 tự hết cũng chuyển sang bài khác (T4). |  |
| [040-004-02](../cases/huy.md#pa5-tc-040-004-02) | Đạt | Đạt | Bật rồi tắt shuffle trước khi chuyển: hàng vẫn là T1–T5, Next phát T2, T2 tự hết thì phát T3. Không có bài nào bị nhân bản. |  |
| [040-004-03](../cases/huy.md#pa5-tc-040-004-03) | Không đạt | Đạt | Trạng thái bật và biểu tượng ở hai giao diện khớp nhau qua Off → All → One → Off, T1 không bị ngắt. Trình phát đầy đủ đổi nhãn đúng, còn thanh dưới giữ nguyên nhãn "Lặp lại" ở mọi chế độ nên All và One có cùng nhãn. | [040-005](../bugs/huy.md#pa5-bug-040-005) |
| [040-004-04](../cases/huy.md#pa5-tc-040-004-04) | Đạt | Đạt | Khi Repeat One, T1 phát tới sự kiện ended rồi phát lại T1 từ đầu, thử hai lần liên tiếp. Hàng chờ vẫn là T1–T5. |  |
| [040-004-05](../cases/huy.md#pa5-tc-040-004-05) | Đạt | Đạt | Đang Repeat One, Next từ T1 phát T2 và chế độ vẫn là One. Khi T2 tự hết thì T2 phát lại. |  |
| [040-004-06](../cases/huy.md#pa5-tc-040-004-06) | Đạt | Đạt | Repeat All: T3 hết thì phát T1 từ đầu, hàng hiện lại T1, T2, T3. Khi T1 bị ẩn giữa chừng, vòng sau bắt đầu ở T2 là bài hợp lệ đầu tiên. |  |
| [040-004-07](../cases/huy.md#pa5-tc-040-004-07) | Đạt | Đạt | Bật shuffle và Repeat One: T1 tự hết thì phát lại T1 từ đầu, hai nút vẫn bật. Next thủ công sau đó sang T5, chứng tỏ shuffle đang có hiệu lực. |  |
| [040-004-08](../cases/huy.md#pa5-tc-040-004-08) | Đạt | Đạt | Shuffle bật, chọn "Phát tiếp theo" cho T3: hàng hiện T1, T3, T2, T4, T5 và Next phát T3, dù số ngẫu nhiên bị ép sẽ chọn T5. Ghim T4 rồi để T3 tự hết cũng phát T4; hết bài ghim thì shuffle chọn lại T5. |  |
| [040-004-09](../cases/huy.md#pa5-tc-040-004-09) | Đạt | Đạt | Hàng chỉ có T1 và Repeat One: T1 hết thì phát lại từ đầu, vẫn hiện "1/50 bài". Chuyển về Off và bật shuffle thì T1 hết là dừng (EF-01). |  |
| [040-004-10](../cases/huy.md#pa5-tc-040-004-10) | Đạt | Đạt | Ghi nhận: trước F5 snapshot lưu shuffle=true, repeatMode=one. Sau F5 vẫn là T1, đủ T1–T5 và đúng vị trí, nhưng cả hai mode về off và snapshot bị ghi lại thành off. Kết quả khớp Edge Cases của spec 043; phạm vi lưu mode vẫn chờ xác nhận. |  |

### UC-040-005

[pa5-040-lyrics-comments.spec.js](../../../../src/frontend/e2e/pa5-040-lyrics-comments.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-005-01](../cases/huy.md#pa5-tc-040-005-01) | Đạt | Đạt | Đang phát, dòng sáng đổi thẳng từ 'Dòng mở đầu' sang 'Dòng thứ hai' khi đồng hồ ở trong khoảng 10–11 giây, sang 'Dòng cuối' trong khoảng 25–26 giây. Khi tạm dừng và tua tới 9/10/11/24/25/26 giây, dòng sáng đúng từng mốc. |  |
| [040-005-02](../cases/huy.md#pa5-tc-040-005-02) | Đạt | Đạt | T1 đang phát ở sau giây 14, mở lời từ thanh dưới: dòng đầu tiên sáng lên là 'Dòng thứ hai', không nháy dòng khác. Tới giây 25 panel tự chuyển sang 'Dòng cuối'. |  |
| [040-005-03](../cases/huy.md#pa5-tc-040-005-03) | Đạt | Đạt | Bấm 'Dòng cuối' thì currentTime nhảy tới giây 25 và nhạc chạy tiếp. Khi đang tạm dừng, chọn 'Dòng thứ hai' bằng phím Enter thì nhạc phát tiếp từ giây 10. |  |
| [040-005-04](../cases/huy.md#pa5-tc-040-005-04) | Đạt | Đạt | Bấm chuột lên thanh tiến độ ở khoảng giây 60, 16 và 3: dòng sáng lần lượt là 'Dòng cuối', 'Dòng thứ hai', 'Dòng mở đầu', đồng hồ khớp và nhạc vẫn chạy. |  |
| [040-005-05](../cases/huy.md#pa5-tc-040-005-05) | Đạt | Đạt | Tạm dừng sau giây 6, chờ thêm 5 giây: currentTime đứng yên và vẫn là 'Dòng mở đầu'. Phát lại thì sang 'Dòng thứ hai' trong khoảng giây 10–11. |  |
| [040-005-06](../cases/huy.md#pa5-tc-040-005-06) | Đạt | Đạt | T2 hiện đúng nguyên văn lời thường kể cả dòng trống, không có dòng sáng, không có nút hay mốc giờ. Bấm vào lời không làm tua bài. |  |
| [040-005-07](../cases/huy.md#pa5-tc-040-005-07) | Đạt | Đạt | Đổi T1 sang T3: hiện 'Bài hát này chưa có lời.', không còn dòng nào của T1, T3 vẫn phát. |  |
| [040-005-08](../cases/huy.md#pa5-tc-040-005-08) | Đạt | Đạt | Giữ phản hồi lời T1, đổi sang T2 rồi mới thả: panel vẫn chỉ có lời thường của T2. Chiều ngược lại, khi T2 tải chậm thì dòng của T1 đã biến mất. |  |
| [040-005-09](../cases/huy.md#pa5-tc-040-005-09) | Đạt | Đạt | Qua tab bình luận rồi trở lại: T1 sáng đúng 'Dòng thứ hai'. Đổi sang T2 khi đang ở tab bình luận, trở lại thì thấy lời của T2. |  |
| [040-005-10](../cases/huy.md#pa5-tc-040-005-10) | Đạt | Đạt | Yêu cầu lời trả 503: hiện 'Không tải được lời bài hát.' và nút Thử lại, T1 vẫn phát, không nạp lại nguồn nhạc. Thử lại khi còn lỗi vẫn báo lỗi, khi hết lỗi thì hiện đủ 3 dòng. |  |

### UC-040-006

[pa5-040-modes-fullscreen.spec.js](../../../../src/frontend/e2e/pa5-040-modes-fullscreen.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-006-01](../cases/huy.md#pa5-tc-040-006-01) | Đạt | Đạt | Trình phát đầy đủ mở đúng T1, thời gian hiển thị lệch audio không quá 1,5 giây, tổng 2:00, âm lượng khớp, focus ở nút thu nhỏ. Không có sự kiện pause, seek hay tải lại nào; Tạm dừng, Phát và Next đều tác động đúng bài. |  |
| [040-006-02](../cases/huy.md#pa5-tc-040-006-02) | Đạt | Đạt | Sau khi thu nhỏ, thanh dưới hiện T1, nút Tạm dừng, âm lượng 40 và shuffle bật như đã đặt ở trình phát đầy đủ. Âm thanh không ngắt, URL và scrollTop 700 giữ nguyên, focus về nút Mở rộng trình phát. |  |
| [040-006-03](../cases/huy.md#pa5-tc-040-006-03) | Đạt | Đạt | Đi qua Trang chủ, Tìm kiếm, Khám phá, Bảng xếp hạng và /login: T1 phát liên tục trên cùng phần tử audio, không có player mới. Thanh dưới ẩn ở /login, hiện lại khi quay về; Next và Tạm dừng vẫn chạy. |  |
| [040-006-04](../cases/huy.md#pa5-tc-040-006-04) | Đạt | Đạt | Tab Danh sách chờ hiện T1 và T2, "2/50 bài", không có bảng nổi thứ hai. URL giữ nguyên và T1 không bị khởi động lại. |  |
| [040-006-05](../cases/huy.md#pa5-tc-040-006-05) | Đạt | Đạt | Ở 390×844 cảm ứng giả lập, thanh gọn nằm trên thanh điều hướng. Nút thu nhỏ và các nút phát nằm trong màn hình, nhận được chạm ở 390, 320 và 820 px. Đóng xong vẫn cùng URL, scrollTop 700 và T1 phát liên tục. Chưa chạy trên điện thoại thật. |  |
| [040-006-06](../cases/huy.md#pa5-tc-040-006-06) | Đạt | Đạt | Mở bằng phím Enter từ vùng bài hát và từ nút Mở rộng, Escape đều đóng và trả focus về đúng nút đã mở. Focus không thoát ra ngoài khi trình phát mở; URL, vị trí cuộn và âm thanh giữ nguyên. |  |
| [040-006-07](../cases/huy.md#pa5-tc-040-006-07) | Đạt | Đạt | Autoplay được phép: sau F5 T1 tự phát tiếp quanh giây 30, không có nút "Nghe tiếp". Autoplay bị chặn (NotAllowedError thật): T1 dừng quanh giây 30, hiện "Nghe tiếp", bấm thì phát tiếp. Khớp 045-FR-012 sau khi sửa ngày 28/12. |  |
| [040-006-08](../cases/huy.md#pa5-tc-040-006-08) | Đạt | Đạt | Tạm dừng quanh giây 42 rồi F5: T1 vẫn dừng, thời gian hiển thị lệch không quá 1 giây, hàng vẫn là T1, T2, URL giữ nguyên. Bấm Phát thì chạy tiếp từ vị trí đó. |  |
| [040-006-09](../cases/huy.md#pa5-tc-040-006-09) | Đạt | Đạt | Sáu snapshot hỏng (JSON sai, null, phiên bản lạ, trackId sai kiểu, ID không tồn tại, bài ẩn X) đều mở như lần đầu vào trang, ở trạng thái dừng. Snapshot sai một phần giữ T2, T3 và bỏ giá trị lỗi; phát, Next và chuyển trang vẫn dùng được. |  |
| [040-006-10](../cases/huy.md#pa5-tc-040-006-10) | Không đạt | Đạt | Màn hình không còn tên, thư viện hay dấu thích của A; T1–T3 công khai nên bài đang phát chạy tiếp, bài bị ẩn sau đó được bỏ qua và không gọi stream. Nhưng localStorage còn id, email, tên của A, và khách vẫn thấy hàng chờ T3, T2, T1 lấy từ Bài hát đã thích của A với playlistId="liked". 30/12: kiểm từng khung hình lúc đăng xuất, khách không thấy bài nào của danh sách riêng. | [040-004](../bugs/huy.md#pa5-bug-040-004) |

### UC-040-007

[pa5-020-charts-albums-share.spec.js](../../../../src/frontend/e2e/pa5-020-charts-albums-share.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-007-01](../cases/huy.md#pa5-tc-040-007-01) | Đạt | Đạt | Chép một liên kết /search?q=Khúc nhạc 1 (đã mã hóa). Khách mở và phát ra đúng ID 101. T1 phát tiếp, hàng chờ T1, T2, T3 không đổi. |  |
| [040-007-02](../cases/huy.md#pa5-tc-040-007-02) | Đạt | Đạt | Khi T1 đang phát, menu của T2 chép liên kết của Mưa Cuối Hạ. T1 và hàng chờ không đổi, khách mở liên kết và phát ra ID 102. |  |
| [040-007-03](../cases/huy.md#pa5-tc-040-007-03) | Đạt | Đạt | Liên kết do A chia sẻ mở ở cửa sổ khách hiện đúng một bài T2, không tự phát, mọi yêu cầu đều không có phiên. Bấm phát thì ID 102 chạy. Liên kết không chứa dữ liệu cá nhân. |  |
| [040-007-04](../cases/huy.md#pa5-tc-040-007-04) | Đạt | Đạt | Liên kết chỉ gồm ký tự ASCII, giải mã thành ?q=Mưa Cuối Hạ và phát ra ID 102. Tiêu đề "Đêm & Ngày #1 = 50% + em?" cũng mở đúng ID 105. |  |
| [040-007-05](../cases/huy.md#pa5-tc-040-007-05) | Đạt | Đạt | Dùng navigator.share giả lập. Bảng chia sẻ nhận title "Khúc nhạc 1 · Nghệ sĩ Mẫu" và đúng URL, chia sẻ T2 từ menu cũng đúng. Clipboard không bị ghi, T1 vẫn phát. Chưa thử trên thiết bị thật. |  |
| [040-007-06](../cases/huy.md#pa5-tc-040-007-06) | Đạt | Đạt | Hủy (AbortError) thì không có thông báo, không ghi clipboard, T1 phát tiếp và hàng chờ giữ nguyên. Chia sẻ lại thành công thì có thông báo. |  |
| [040-007-07](../cases/huy.md#pa5-tc-040-007-07) | Đạt | Đạt | Không có navigator.share thì liên kết của T1 được ghi vào clipboard một lần và hiện "Đã sao chép liên kết vào bộ nhớ tạm.". T1 vẫn phát. |  |
| [040-007-08](../cases/huy.md#pa5-tc-040-007-08) | Không đạt | Đạt | Từ menu bài hát, cách chép dự phòng chép đúng. Khi mọi cách chép đều hỏng thì có báo lỗi. Trong trình phát đầy đủ, app báo "Đã sao chép liên kết vào bộ nhớ tạm." nhưng clipboard vẫn giữ liên kết cũ của T2, không phải T1. | [040-001](../bugs/huy.md#pa5-bug-040-001) |
| [040-007-09](../cases/huy.md#pa5-tc-040-007-09) | Đạt | Đạt | Ẩn T2 rồi mở lại liên kết: hiện No results for “Mưa Cuối Hạ”, 0 dòng, không có yêu cầu âm thanh 102 và trang không chứa đường dẫn nguồn. Thông báo bằng tiếng Anh và không nói rõ bài đã bị gỡ. |  |
| [040-007-10](../cases/huy.md#pa5-tc-040-007-10) | Đạt | Đạt | Ba lần chia sẻ cho ba liên kết T1, T2 (bấm Bài tiếp theo) và T3 (tự chuyển khi hết bài). Khách mở liên kết cuối và phát ra ID 103. |  |

### UC-040-008

[pa5-040-lyrics-comments.spec.js](../../../../src/frontend/e2e/pa5-040-lyrics-comments.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-008-01](../cases/huy.md#pa5-tc-040-008-01) | Đạt | Đạt | 50 bình luận đầu của T1 đúng ID, đúng thứ tự mới nhất trước, đúng tác giả A/B; thời gian hiện 'Vừa xong', '5 phút trước', '3 giờ trước', '2 ngày trước'. Không có yêu cầu bình luận nào của T3. |  |
| [040-008-02](../cases/huy.md#pa5-tc-040-008-02) | Đạt | Đạt | Khách đọc đủ 6 bình luận với tác giả và nội dung, yêu cầu không kèm token. Thay ô nhập là 'Đăng nhập để bình luận.', không có nút gửi, trả lời hay xóa. |  |
| [040-008-03](../cases/huy.md#pa5-tc-040-008-03) | Đạt | Đạt | T2 hiện 'Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận!', A vẫn có ô nhập. Chỉ gọi bình luận của T2. |  |
| [040-008-04](../cases/huy.md#pa5-tc-040-008-04) | Đạt | Đạt | Đổi T1 sang T3: tab bình luận vẫn mở, danh sách thay bằng đúng 2 ID của T3. Quay lại T1 thì đủ 6 ID của T1. |  |
| [040-008-05](../cases/huy.md#pa5-tc-040-008-05) | Đạt | Đạt | Giữ phản hồi bình luận T1, sang T3 rồi thả: danh sách vẫn đúng 2 ID của T3, không lẫn mục nào của T1. |  |
| [040-008-06](../cases/huy.md#pa5-tc-040-008-06) | Đạt | Đạt | Đổi sang T3 rồi bấm ô 'Viết bình luận': ô nhận focus. Gửi thì chỉ có một POST tới /songs/103/comments, bản ghi thuộc T3, T1 không đổi. |  |
| [040-008-07](../cases/huy.md#pa5-tc-040-008-07) | Đạt | Đạt | Sau khi B thêm bình luận vào T1, A tải lại trang: mục mới của B đứng đầu, xuất hiện đúng một lần. T3 chỉ có 2 mục của T3. |  |
| [040-008-08](../cases/huy.md#pa5-tc-040-008-08) | Không đạt | Đạt | T1 có 55 bình luận gốc, API báo has_more=true, nhưng cuộn đến cuối chỉ thấy 50, thiếu 5 mục cũ nhất và không có cách tải thêm. Phần phản hồi thì đúng: 56 phản hồi qua ba lần tải, không mất hay lặp. | [040-006](../bugs/huy.md#pa5-bug-040-006) |
| [040-008-09](../cases/huy.md#pa5-tc-040-008-09) | Đạt | Đạt | Sau khi xóa và tải lại: câu không có phản hồi biến mất hẳn, câu đã có phản hồi chỉ còn 'Bình luận đã bị xóa' không kèm tác giả, phản hồi của B vẫn đọc được. Hệ thống không có trạng thái 'ẩn' riêng cho bình luận; quyền ở máy chủ chưa kiểm. |  |
| [040-008-10](../cases/huy.md#pa5-tc-040-008-10) | Đạt | Đạt | 503: hiện 'Bình luận tạm thời không khả dụng.' và Thử lại; mất mạng: hiện 'Không kết nối được máy chủ…'. T1 vẫn phát cùng một nguồn, thử lại khi hết lỗi thì đủ 6 bình luận. |  |

### UC-040-009

[pa5-040-lyrics-comments.spec.js](../../../../src/frontend/e2e/pa5-040-lyrics-comments.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-009-01](../cases/huy.md#pa5-tc-040-009-01) | Đạt | Đạt | Một POST tới /songs/101/comments, bản ghi đúng T1, tác giả A, đúng nội dung; hiện đầu danh sách với 'Listener A · Vừa xong' và ô nhập trống. Phiên B đọc được cùng bình luận. |  |
| [040-009-02](../cases/huy.md#pa5-tc-040-009-02) | Đạt | Đạt | Tải lại trang: bình luận vẫn đứng đầu với cùng ID, tác giả 'Listener A', vẫn có nút xóa của chính A, tổng 5 mục. |  |
| [040-009-03](../cases/huy.md#pa5-tc-040-009-03) | Đạt | Đạt | Nhấn Enter ba lần khi yêu cầu còn treo và một lần sau khi xong: chỉ 1 POST, 1 bản ghi. Bấm đúp nút gửi cũng chỉ tạo thêm 1 bản ghi. |  |
| [040-009-04](../cases/huy.md#pa5-tc-040-009-04) | Đạt | Đạt | Khách không có ô nhập, chỉ có liên kết Đăng nhập; gọi thẳng API không token nhận 401 và không tạo bản ghi (quyền ở máy chủ chưa kiểm). Đăng nhập A từ liên kết, về lại /charts và gửi được vào T1. |  |
| [040-009-05](../cases/huy.md#pa5-tc-040-009-05) | Đạt | Đạt | Với rỗng, dấu cách và khoảng trắng Unicode: nút gửi bị khóa, Enter không gửi, 0 POST từ giao diện, vẫn 4 bản ghi. Giao diện chặn bằng nút khóa theo EF-02, không hiện câu báo lỗi; API thử trả 400, quyền ở máy chủ chưa kiểm. |  |
| [040-009-06](../cases/huy.md#pa5-tc-040-009-06) | Không đạt | Đạt | 299 và 300 ký tự lưu và đọc lại đúng số ký tự; gõ hay dán ký tự 301 bị chặn ở 300; ép gửi 301 thì báo lỗi 400 và giữ chữ. Sai ở 300 ký tự có 1 emoji cuối: ô nhập chỉ nhận 299, mất emoji. | [040-008](../bugs/huy.md#pa5-bug-040-008) |
| [040-009-07](../cases/huy.md#pa5-tc-040-009-07) | Đạt | Đạt | Đổi bài khi đang soạn không gửi gì; gửi sau đó chỉ vào T3. Bình luận T3 đang gửi dở khi chuyển sang T1 vẫn lưu vào T3 và không hiện ở T1. |  |
| [040-009-08](../cases/huy.md#pa5-tc-040-009-08) | Không đạt | Đạt | Phần chính đúng: phiên hết hạn thì hiện yêu cầu đăng nhập, không tạo bản ghi, kể cả khi cookie đã là của B; A đăng nhập lại còn bản nháp và gửi đúng tên A. Sai khi B đăng nhập trên máy đó: ô nhập của B chứa sẵn 'Bản nháp của A lúc hết phiên'. Quyền ở máy chủ chưa kiểm. | [040-010](../bugs/huy.md#pa5-bug-040-010) |
| [040-009-09](../cases/huy.md#pa5-tc-040-009-09) | Không đạt | Đạt | Mất mạng trước khi tới máy chủ và lỗi 503: báo lỗi, giữ bản nháp, gửi lại chỉ có 1 bản ghi. Khi mạng mất sau lúc máy chủ đã lưu, gửi lại tạo 2 bản ghi giống nhau. 29/12: máy chủ đã lưu mà mất phản hồi thì lần gửi lại hiện bình luận đã có, báo có thể đã lưu, giữ bản nháp và không tạo thêm. Bấm gửi lần nữa mới đăng thêm. | [040-009](../bugs/huy.md#pa5-bug-040-009) |
| [040-009-10](../cases/huy.md#pa5-tc-040-009-10) | Đạt | Đạt | Câu tiếng Việt đủ dấu kèm ngoặc kép, &lt;b> và emoji được lưu nguyên văn (bỏ dấu cách hai đầu), hiện đúng sau khi tải lại và ở phiên B. |  |

### UC-040-010

[pa5-040-lyrics-comments.spec.js](../../../../src/frontend/e2e/pa5-040-lyrics-comments.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [040-010-01](../cases/huy.md#pa5-tc-040-010-01) | Đạt | Đạt | A bấm xóa: một DELETE đúng ID, mục biến mất ngay và vẫn mất sau khi tải lại; mục của B và 2 mục của T3 giữ nguyên. Không có hộp thoại xác nhận nào của trình duyệt. |  |
| [040-010-02](../cases/huy.md#pa5-tc-040-010-02) | Đạt | Đạt | Xóa bình luận duy nhất của T1: hiện 'Chưa có bình luận nào…', tải lại vẫn rỗng. |  |
| [040-010-03](../cases/huy.md#pa5-tc-040-010-03) | Bỏ qua | Đạt | Lần đầu bỏ qua vì ca hỏi về hộp thoại xác nhận mà UC-040-010 không có. Ca viết lại ngày 31/12: B mất quyền admin rồi bấm xóa bình luận của A thì bị từ chối, có thông báo và bình luận còn nguyên. |  |
| [040-010-04](../cases/huy.md#pa5-tc-040-010-04) | Đạt | Đạt | B chỉ thấy nút xóa ở bình luận của mình; DELETE mục của A bằng token B nhận 403, A tải lại vẫn đọc được. Khi nút còn hiện do vừa mất quyền admin, bấm xóa báo 'Bạn chỉ có thể xóa bình luận của mình.' và mục còn nguyên. Quyền ở máy chủ chưa kiểm. |  |
| [040-010-05](../cases/huy.md#pa5-tc-040-010-05) | Đạt | Đạt | Khách không có nút xóa, gọi thẳng API nhận 401 (quyền ở máy chủ chưa kiểm). Đăng nhập A từ panel thì nút xóa chỉ hiện ở bình luận của A. |  |
| [040-010-06](../cases/huy.md#pa5-tc-040-010-06) | Đạt | Đạt | Admin thấy nút xóa ở cả 3 bình luận T1, xóa đúng 1 mục của A. Đọc lại bằng phiên A còn 2 mục, 2 mục của T3 không đổi. Quyền ở máy chủ chưa kiểm. |  |
| [040-010-07](../cases/huy.md#pa5-tc-040-010-07) | Đạt | Đạt | Không có hộp thoại nên kiểm phiên hết hạn khi panel đang mở: bấm xóa thì báo phiên hết hạn, hiện liên kết Đăng nhập, mục còn nguyên và nút xóa mất. A đăng nhập lại thì xóa được. Quyền ở máy chủ chưa kiểm. |  |
| [040-010-08](../cases/huy.md#pa5-tc-040-010-08) | Không đạt | Đạt | Bình luận thường đã xóa ở cửa sổ khác: nhận 404, mục rời danh sách, các mục khác còn. Với bình luận đã có phản hồi, sau 404 giao diện xóa luôn cả phản hồi của B, trong khi cửa sổ kia vẫn hiện phản hồi đó. | [040-007](../bugs/huy.md#pa5-bug-040-007) |
| [040-010-09](../cases/huy.md#pa5-tc-040-010-09) | Đạt | Đạt | 503 và mất mạng đều hiện thông báo đúng, bình luận còn trên màn hình và sau khi tải lại, nhạc vẫn phát. Bấm lại nút xóa khi hết lỗi thì xóa được. |  |
| [040-010-10](../cases/huy.md#pa5-tc-040-010-10) | Đạt | Đạt | Giữ yêu cầu xóa ở T1 rồi sang T3: trước và sau khi thả, T3 vẫn đủ 2 mục và nút xóa dùng được. Quay lại T1 chỉ còn mục của B, chỉ có một DELETE. |  |

### UC-050-001

[pa5-050-queue-add.spec.js](../../../../src/frontend/e2e/pa5-050-queue-add.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [050-001-01](../cases/huy.md#pa5-tc-050-001-01) | Đạt | Đạt | 30/12: 051-FR-008 đổi thành giữ bảng mở khi bấm hoặc chạm ngoài, kiểm bằng chuột và cảm ứng giả lập ở 390 px. Nút đóng, nút Danh sách chờ và Escape đều đóng bảng, nhạc không ngắt. Lần đầu: T1 hiện tại, T2 và T3 sắp tới, 3/50 bài. Bấm tiêu đề, mở menu một bài, qua tab hàng chờ rồi thu nhỏ, URL giữ nguyên /playlist/72. Sang /explore bảng vẫn mở, thứ tự giữ nguyên và T1 không bị ngắt. | [050-006](../bugs/huy.md#pa5-bug-050-006) |
| [050-001-02](../cases/huy.md#pa5-tc-050-001-02) | Đạt | Đạt | Next tới T1 là bài cuối: Tiếp theo · 0, 1/50 bài, có câu hướng dẫn và không còn nút Xóa tất cả. Bảng và tab trong trình phát đầy đủ giống nhau. |  |
| [050-001-03](../cases/huy.md#pa5-tc-050-001-03) | Đạt | Đạt | T1 tự hết thì bảng thành T2 \| T3 và T2 phát. Bấm Next trong trình phát đầy đủ thì tab và bảng còn T3, 0 bài sắp tới. |  |
| [050-001-04](../cases/huy.md#pa5-tc-050-001-04) | Đạt | Đạt | Bấm Phát ngay T3: nguồn chuyển sang 103, đồng hồ tăng, bảng còn T3 \| T4, không tải T2. Khi đang tạm dừng, bấm T4 cũng phát ngay. |  |
| [050-001-05](../cases/huy.md#pa5-tc-050-001-05) | Đạt | Đạt | Hàng 50 bài ở 1366, 820, 390 và 320 px đều cuộn chuột tới T50, nút phát và xóa bấm được. Tên bài rất dài không làm tràn ngang. Bấm T50 thì phát T50. |  |
| [050-001-06](../cases/huy.md#pa5-tc-050-001-06) | Đạt | Đạt | Phát Album Dài và Tuyển tập Dài (51 bài): đều còn T1–T50 đúng thứ tự, Tiếp theo · 49, 50/50 bài, có thông báo tối đa 50 bài. |  |
| [050-001-07](../cases/huy.md#pa5-tc-050-001-07) | Đạt | Đạt | Tạm dừng T2 ở khoảng 42 giây rồi F5: vẫn T2, tạm dừng, thứ tự T2, T1, T5, T3, phát tiếp đúng vị trí. F5 khi đang phát cũng giữ bài và thứ tự và phát tiếp. |  |
| [050-001-08](../cases/huy.md#pa5-tc-050-001-08) | Đạt | Đạt | JSON hỏng, mảng rỗng, sai phiên bản, bài lạ hoặc localStorage bị chặn đều về hàng mặc định T1–T50, tạm dừng, Phát và Next chạy. Hỏng một phần thì giữ bài đọc được (T2 hoặc T2, T3) và bỏ X. |  |
| [050-001-09](../cases/huy.md#pa5-tc-050-001-09) | Không đạt | Đạt | Khi tới lượt: đúng, bỏ qua T2 bị ẩn và T3 trả 403, phát T4, 0 yêu cầu nguồn cấm; hết bài hợp lệ thì dừng và báo không khả dụng. Khi tự chọn T2 vừa bị ẩn trong bảng: T1 bị ngắt, app nhảy sang T3 và không có thông báo. | [050-002](../bugs/huy.md#pa5-bug-050-002) |
| [050-001-10](../cases/huy.md#pa5-tc-050-001-10) | Không đạt | Đạt | Đóng bằng nút X và nút Danh sách chờ rồi mở lại: T1 phát liền mạch, thứ tự T1, T2, T3 giữ nguyên. Nhấn Escape khi focus trong bảng thì bảng vẫn mở. | [050-001](../bugs/huy.md#pa5-bug-050-001) |

### UC-050-002

[pa5-050-queue-add.spec.js](../../../../src/frontend/e2e/pa5-050-queue-add.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [050-002-01](../cases/huy.md#pa5-tc-050-002-01) | Đạt | Đạt | Thêm T5: T1, T2, T3, T5, có thông báo Đã thêm, T1 không bị ngắt. Next lần lượt phát T2, T3, T5. |  |
| [050-002-02](../cases/huy.md#pa5-tc-050-002-02) | Đạt | Đạt | Báo “Khúc nhạc 1” đang được phát. Mảng ID vẫn là T1, T2, T3 và T1 phát tiếp. |  |
| [050-002-03](../cases/huy.md#pa5-tc-050-002-03) | Đạt | Đạt | Báo “Mưa Cuối Hạ” đã có trong danh sách chờ. Mảng ID vẫn là T1, T2, T3. |  |
| [050-002-04](../cases/huy.md#pa5-tc-050-002-04) | Đạt | Đạt | Trước: T4 (đã nghe), T1, T2, T3. Sau: T1, T2, T3, T4, T4 chỉ có một lần và T1 không bị ngắt. |  |
| [050-002-05](../cases/huy.md#pa5-tc-050-002-05) | Đạt | Đạt | Nút thêm trong trình phát đầy đủ với T1: báo đang được phát, hàng giữ T1, T2, T3. Thêm T6 từ mục gợi ý thì T6 nằm cuối. |  |
| [050-002-06](../cases/huy.md#pa5-tc-050-002-06) | Đạt | Đạt | Playlist T9, T2, T7, T1, T5: thêm 3 bài theo thứ tự T9, T7, T5, bấm lại thì báo đã có. Album 51 bài: thêm 44 bài, báo 1 bài không đủ chỗ; xóa T2 rồi bấm “Thêm 1 bài còn lại” thì T51 vào cuối. |  |
| [050-002-07](../cases/huy.md#pa5-tc-050-002-07) | Đạt | Đạt | X bị ẩn và T8 thiếu nguồn (is_playable=false) bị mờ, không có menu thêm. Thêm cả playlist chỉ vào T6, T7; thêm cả album chỉ vào T4. Playlist chỉ có X không có nút thêm. Bài vừa bị ẩn sau khi mở trang: xem lỗi của 050-003-06. |  |
| [050-002-08](../cases/huy.md#pa5-tc-050-002-08) | Đạt | Đạt | Từ T1–T49 thêm T50: hiển thị 50/50 bài, 49 bài sắp tới, T50 cuối hàng, T1 không bị ngắt. |  |
| [050-002-09](../cases/huy.md#pa5-tc-050-002-09) | Đạt | Đạt | Thêm T51 bị từ chối: “Danh sách chờ đã đủ 50 bài. Hãy xóa bớt bài rồi thêm lại.” T1–T50 giữ nguyên, T1 phát liền mạch. Xóa T2 xong thì thêm T51 được. |  |
| [050-002-10](../cases/huy.md#pa5-tc-050-002-10) | Đạt | Đạt | Thêm T5, T4 rồi F5: vẫn T1 \| T2, T3, T5, T4. Bấm phát T5 sau F5 thì T5 phát và còn T4. |  |

### UC-050-003

[pa5-050-queue-add.spec.js](../../../../src/frontend/e2e/pa5-050-queue-add.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [050-003-01](../cases/huy.md#pa5-tc-050-003-01) | Đạt | Đạt | Phát tiếp theo là mục đầu của menu. Chọn T4: T1 \| T4, T2, T3, có thông báo, T1 không bị ngắt. Next phát T4 rồi T2. |  |
| [050-003-02](../cases/huy.md#pa5-tc-050-003-02) | Đạt | Đạt | Chọn T3: T1 \| T3, T2, không có bản sao, T1 vẫn phát. Next phát T3. |  |
| [050-003-03](../cases/huy.md#pa5-tc-050-003-03) | Đạt | Đạt | Báo “Bài hát này đang được phát.” Mảng vẫn T1, T2, T3, danh sách ghim rỗng. Next phát T2. |  |
| [050-003-04](../cases/huy.md#pa5-tc-050-003-04) | Đạt | Đạt | Chọn T4 rồi T5: T1 \| T5, T4, T2, T3. Next lần lượt phát T5, T4, T2. |  |
| [050-003-05](../cases/huy.md#pa5-tc-050-003-05) | Đạt | Đạt | Hàng chỉ có T1, chọn T4: T1 \| T4, 2/50 bài. Next phát T4. |  |
| [050-003-06](../cases/huy.md#pa5-tc-050-003-06) | Không đạt | Đạt | X đã biết là ẩn thì không có Phát tiếp theo. T4 vừa bị ẩn trên máy chủ vẫn được báo “sẽ phát tiếp theo” và chiếm vị trí kế: T1 \| T4, T2, T3. Khi Next, app bỏ qua T4, phát T2, không tải nguồn T4. 30/12: menu đóng ngay, hàng chờ giữ T1, T2, T3 trong lúc hỏi máy chủ và sau khi bị từ chối. Máy chủ lỗi hoặc im lặng khoảng 2 giây thì báo chưa kiểm tra được, phản hồi đến muộn không đổi hàng chờ. | [050-005](../bugs/huy.md#pa5-bug-050-005) |
| [050-003-07](../cases/huy.md#pa5-tc-050-003-07) | Đạt | Đạt | Hàng 50 bài: T51 bị từ chối có thông báo, hàng giữ nguyên. Chọn T50 đã có: T1 \| T50, T2–T49, tổng vẫn 50. Next phát T50. |  |
| [050-003-08](../cases/huy.md#pa5-tc-050-003-08) | Đạt | Đạt | Shuffle bật, nguồn ngẫu nhiên cố định để luôn chọn bài cuối nếu không có ghim: Next phát T4 trước T2, T3. Ghim T5 rồi T6 thì phát T6, T5, kể cả khi bài tự hết. |  |
| [050-003-09](../cases/huy.md#pa5-tc-050-003-09) | Đạt | Đạt | T1 tự hết thì T4 vừa chọn phát từ đầu, còn T2, T3. T4 hết thì phát T2. |  |
| [050-003-10](../cases/huy.md#pa5-tc-050-003-10) | Không đạt | Đạt | Phần của hàng đạt: F5 giữ T1 \| T4, T2, T3 và Next sang T4. Phần bổ sung theo 054-FR-009 không đạt: bật shuffle sau F5 rồi Next thì sang T3, vì lựa chọn Phát tiếp theo đã mất sau F5. | [050-003](../bugs/huy.md#pa5-bug-050-003) |

### UC-050-004

[pa5-050-queue-edit-save.spec.js](../../../../src/frontend/e2e/pa5-050-queue-edit-save.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [050-004-01](../cases/huy.md#pa5-tc-050-004-01) | Đạt | Đạt | Kéo T4 bằng chuột lên hàng T2: hàng kéo mờ, hàng đích có viền. Sau khi thả là T1, T4, T2, T3, đóng mở lại bảng vẫn vậy, T1 phát không ngắt. |  |
| [050-004-02](../cases/huy.md#pa5-tc-050-004-02) | Đạt | Đạt | Tab tới nút xuống của T2, Enter hai lần: T2 xuống cuối, focus ở lại nút xuống rồi sang nút lên khi nút xuống bị tắt. Space hai lần đưa T2 về đầu, focus sang nút xuống. |  |
| [050-004-03](../cases/huy.md#pa5-tc-050-004-03) | Đạt | Đạt | Kéo T3 qua T4 (T4 có viền) rồi thả lại trên T3: thứ tự vẫn T1, T2, T3, T4, dấu kéo mất, T1 phát tiếp. |  |
| [050-004-04](../cases/huy.md#pa5-tc-050-004-04) | Đạt | Đạt | Bấm Escape khi đang kéo T4, rồi thử thả ra tiêu đề bảng: cả hai lần thứ tự vẫn T1, T2, T3, T4 và dấu kéo mất. Lần kéo sau đó vẫn chạy đúng. |  |
| [050-004-05](../cases/huy.md#pa5-tc-050-004-05) | Đạt | Đạt | Thẻ T1 không có nút, không có tay nắm, không draggable. Kéo từ ảnh hoặc tên T1 và thả T4 lên T1 đều không đổi hàng chờ, đồng hồ T1 vẫn chạy. |  |
| [050-004-06](../cases/huy.md#pa5-tc-050-004-06) | Đạt | Đạt | Sau khi kéo T4 lên đầu, Next phát T4. Đổi tiếp T2 xuống dưới T3 rồi để T4 hết bài thì T3 phát. |  |
| [050-004-07](../cases/huy.md#pa5-tc-050-004-07) | Đạt | Đạt | Hàng chờ T1, T2(seed-1), T3, T2(seed-3): kéo seed-3 lên trước T3 rồi hạ seed-1 hai lần, đúng mục được chuyển. Cuối cùng là seed-3, seed-2, seed-1, còn nguyên sau F5. |  |
| [050-004-08](../cases/huy.md#pa5-tc-050-004-08) | Đạt | Đạt | Đang kéo T2 (seed-1) thì T1 hết: T2 thành hiện tại, thả lên T4 không đổi gì, lần T2 thứ hai vẫn đứng yên. Đang kéo T4 thì T1 hết: chỉ T4 lên trước T3, T2 vẫn phát. |  |
| [050-004-09](../cases/huy.md#pa5-tc-050-004-09) | Đạt | Đạt | Chỉ nút lên của T2 và nút xuống của T4 bị tắt, bấm chuột hay Enter đều không đổi thứ tự. Khi chỉ còn T4, cả hai nút bị tắt. |  |
| [050-004-10](../cases/huy.md#pa5-tc-050-004-10) | Đạt | Đạt | Sau T1, T4, T2, T3, tải lại hai lần vẫn đúng thứ tự và occurrenceId. Next lần lượt phát T4 rồi T2. |  |

### UC-050-005

[pa5-050-queue-edit-save.spec.js](../../../../src/frontend/e2e/pa5-050-queue-edit-save.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [050-005-01](../cases/huy.md#pa5-tc-050-005-01) | Đạt | Đạt | Bỏ T3 còn T1, T2, T4, bảng ghi Tiếp theo · 2 và 3/50 bài. T1 không ngắt, Next phát T2 rồi T4. |  |
| [050-005-02](../cases/huy.md#pa5-tc-050-005-02) | Đạt | Đạt | Bỏ T2, T1 hết bài thì T3 phát. Khi T2 đã được ghim bằng Phát tiếp theo rồi bị bỏ, Next cũng phát T3. |  |
| [050-005-03](../cases/huy.md#pa5-tc-050-005-03) | Đạt | Đạt | Bỏ T4, T2 rồi T3: hiện hướng dẫn hàng chờ rỗng, Tiếp theo · 0, 1/50 bài, không còn nút Xóa tất cả. T1 phát hết rồi dừng. |  |
| [050-005-04](../cases/huy.md#pa5-tc-050-005-04) | Đạt | Đạt | Chỉ T2, T3, T4 có nút bỏ. Rê chuột, bấm vào T1 và phím Delete đều không đổi hàng chờ, đồng hồ T1 chạy tiếp. |  |
| [050-005-05](../cases/huy.md#pa5-tc-050-005-05) | Đạt | Đạt | Với T1, T2, T3, T2: bỏ lần đầu còn T3, T2(seed-3), bỏ lần sau còn T2(seed-1), T3. Next phát đúng các mục còn lại. |  |
| [050-005-06](../cases/huy.md#pa5-tc-050-005-06) | Đạt | Đạt | Giữ phản hồi kiểm tra T2 lúc chuyển bài rồi bỏ T3: T2 vẫn phát, sau đó tới T4, không có yêu cầu stream T3. Bỏ T2 khi T1 còn 0,6 giây thì T3 phát tiếp. |  |
| [050-005-07](../cases/huy.md#pa5-tc-050-005-07) | Đạt | Đạt | Bỏ T3 rồi tải lại hai lần: vẫn T1, T2, T4. Next phát T2 rồi T4. |  |
| [050-005-08](../cases/huy.md#pa5-tc-050-005-08) | Đạt | Đạt | Hai lần bấm liền trên cùng nút của T3 chỉ bỏ T3. Bấm bỏ T2 đúng lúc T2 vừa thành bài hiện tại thì không mất gì, T2 phát, còn T4. |  |
| [050-005-09](../cases/huy.md#pa5-tc-050-005-09) | Đạt | Đạt | Shuffle bật, bỏ T3 còn T2, T4, T5 đúng thứ tự. Qua 8 lần Next chỉ nghe T1, T2, T4, T5, không có yêu cầu stream T3, shuffle vẫn bật. |  |
| [050-005-10](../cases/huy.md#pa5-tc-050-005-10) | Đạt | Đạt | Ở 50/50 bài, thêm T51 bị từ chối. Bỏ T20 còn 49/50, thêm T51 vào cuối được 50/50, thêm lại T20 thì hàng chờ không đổi. |  |

### UC-050-006

[pa5-050-queue-edit-save.spec.js](../../../../src/frontend/e2e/pa5-050-queue-edit-save.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [050-006-01](../cases/huy.md#pa5-tc-050-006-01) | Đạt | Đạt | T1 phát từ giây 10. Bấm Xóa tất cả: còn T1, Tiếp theo · 0, 1/50 bài, nút Dọn mất, T1 phát không ngắt. |  |
| [050-006-02](../cases/huy.md#pa5-tc-050-006-02) | Đạt | Đạt | Hàng chờ T1, T2: dọn xong hiện hướng dẫn hàng chờ rỗng, không còn nút Dọn, T1 phát tiếp. |  |
| [050-006-03](../cases/huy.md#pa5-tc-050-006-03) | Đạt | Đạt | Chỉ có T1: không có nút Xóa tất cả, cả sau khi đóng mở lại bảng. T1 phát tiếp quá giây 10. |  |
| [050-006-04](../cases/huy.md#pa5-tc-050-006-04) | Đạt | Đạt | Hơn 3 giây quanh lúc dọn, currentTime tăng đúng bằng thời gian thật (lệch dưới 0,6 giây). Đồng hồ trên thanh phát cũng tăng theo. |  |
| [050-006-05](../cases/huy.md#pa5-tc-050-006-05) | Đạt | Đạt | Tạm dừng T1 sau giây 10 rồi dọn: vẫn dừng, currentTime không đổi. Bấm Phát thì T1 đi tiếp từ chỗ dừng. |  |
| [050-006-06](../cases/huy.md#pa5-tc-050-006-06) | Đạt | Đạt | Sau dọn, thêm T6, T2 và Phát tiếp theo T7 được T1, T7, T6, T2. T1 hết bài thì T7 phát, Next tới T6. |  |
| [050-006-07](../cases/huy.md#pa5-tc-050-006-07) | Đạt | Đạt | Tải lại hai lần sau dọn: vẫn chỉ có T1, hướng dẫn rỗng, không có nút Dọn. T1 giữ vị trí phát. |  |
| [050-006-08](../cases/huy.md#pa5-tc-050-006-08) | Đạt | Đạt | Shuffle bật, dọn xong còn 0 bài sắp phát, T1 không ngắt, shuffle vẫn bật cả sau khi T1 hết bài và dừng. |  |
| [050-006-09](../cases/huy.md#pa5-tc-050-006-09) | Đạt | Đạt | Ba lần bấm liền và một lần nhấp đúp bằng chuột đều cho cùng kết quả: chỉ còn T1, T1 phát không ngắt. |  |
| [050-006-10](../cases/huy.md#pa5-tc-050-006-10) | Đạt | Đạt | Tắt lặp: T1 dừng ở cuối bài. Repeat One: T1 phát lại từ đầu hai vòng liền. Không có yêu cầu stream T2 hoặc T3. |  |

### UC-050-007

[pa5-050-queue-edit-save.spec.js](../../../../src/frontend/e2e/pa5-050-queue-edit-save.spec.js)

| Mã ca | Lần đầu | Sau khi sửa | Quan sát lần đầu | Lỗi |
| --- | --- | --- | --- | --- |
| [050-007-01](../cases/huy.md#pa5-tc-050-007-01) | Đạt | Đạt | Tên mặc định là Danh sách chờ kèm ngày hiện tại, một POST tạo playlist Private của A với T1, T3, T2. T1 không ngắt, hàng chờ giữ nguyên, mở từ thư viện và F5 vẫn đúng thứ tự. |  |
| [050-007-02](../cases/huy.md#pa5-tc-050-007-02) | Đạt | Đạt | Đưa T2 lên rồi lưu tên PA5 Huy: thư viện có đúng một playlist mới, thứ tự T1, T2, T3 cả sau F5. |  |
| [050-007-03](../cases/huy.md#pa5-tc-050-007-03) | Đạt | Đạt | Hủy bằng nút Hủy, nút Đóng và Escape: không có POST, thư viện rỗng, hàng chờ và âm thanh giữ nguyên, focus về nút Lưu thành playlist. |  |
| [050-007-04](../cases/huy.md#pa5-tc-050-007-04) | Đạt | Đạt | Khách bị đưa tới /login?next=/album/32, đăng nhập A xong về đúng trang, bảng mở lại với T1, T3, T2. Chưa có POST cho tới khi A xác nhận, sau đó có một playlist. 29/12: thêm bước trở về mà không đăng nhập. Hàng chờ và T1 giữ nguyên, chưa có POST. | |
| [050-007-05](../cases/huy.md#pa5-tc-050-007-05) | Đạt | Đạt | Ca đổi nội dung ngày 29/12. Máy chủ trả 403: hộp thoại báo lỗi, giữ tên, chỉ có một POST, thư viện không có playlist mới, T1 tiếp tục phát. Nội dung cũ (khách trở về mà không đăng nhập) nay thuộc 050-007-04. |  |
| [050-007-06](../cases/huy.md#pa5-tc-050-007-06) | Đạt | Đạt | Tên toàn khoảng trắng hoặc rỗng: báo Vui lòng đặt tên cho playlist., giữ tên và mô tả đã nhập, không có POST. Sửa tên rồi lưu được một playlist. |  |
| [050-007-07](../cases/huy.md#pa5-tc-050-007-07) | Đạt | Đạt | Lưu và đọc lại sau F5 đủ 50 bài đúng thứ tự T1 tới T50. Thêm T51 vào hàng chờ đầy bị từ chối, hàng chờ vẫn 50. |  |
| [050-007-08](../cases/huy.md#pa5-tc-050-007-08) | Đạt | Đạt | T3 bị ẩn thì playlist chỉ có T1, T2 nhưng thông báo vẫn ghi Đã lưu 3 bài, không nhắc bài bị bỏ. Đã sửa: báo lưu 2 bài, 1 bài không còn khả dụng. | [050-004](../bugs/huy.md#pa5-bug-050-004) |
| [050-007-09](../cases/huy.md#pa5-tc-050-007-09) | Đạt | Đạt | Mất phản hồi hai lần rồi bấm lưu lại: ba POST cùng một requestKey, chỉ một playlist T1, T3, T2. Với lỗi 503 hai lần, lần thử lại cũng chỉ tạo một playlist. 29/12: thêm lỗi 503 do đọc lại sau khi đã ghi. Gửi lại nhận đúng playlist đó với deduplicated, còn 503 trước khi ghi thì phản hồi không có trường này. | |
| [050-007-10](../cases/huy.md#pa5-tc-050-007-10) | Đạt | Đạt | B mở /playlist/901 nhận 404 và thấy Không tìm thấy playlist, thư viện B rỗng. Trở về A, phát từ playlist lần lượt T1, T3, T2. |  |
