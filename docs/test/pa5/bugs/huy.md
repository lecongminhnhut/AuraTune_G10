# PA5-23 · Báo cáo lỗi Home, trình phát và hàng chờ

Nguyễn Thanh Huy · 28/12/2026, cập nhật 31/12/2026 · Chờ Mai Đăng Khoa duyệt. [Lượt chạy thử](../evidence/pa5-23-trial-run.md) · [Mẫu báo cáo lỗi](../../../management/templates/pa5/bug-report.md)

29 lỗi tìm được khi chạy thử 220 ca, diễn tập trên dịch vụ thật và qua review: 28 đã sửa, 1 đóng do đổi đặc tả (050-006). Mã Jira chờ Thái Hoàng cấp. Môi trường: Windows 11, Node 24.22.1, Chromium 156 không cửa sổ, dữ liệu mẫu `pa5Listener.js`. Lỗi của đợt 1 tìm thấy ở `0b567be`, sửa ở `e6c6482`. Lỗi của đợt 2 tìm thấy ở `409926d`, sửa ở `11b43c8`. Các lỗi đã sửa đạt khi chạy lại ở `11b43c8`, riêng 040-012 ở `825f7a9`. Phần bổ sung sau review của Nhựt và Khoa ngày 29/12 đạt ở `088e0ee`, riêng thứ tự album khi bật ngẫu nhiên (020-005) ở `a84b274`. Phần bổ sung sau review ngày 30/12 (020-005, 020-008, 040-004, 050-005) đạt ở `5e39c28`, lỗi 040-013 đạt ở `a1bb6ef`. Hai lỗi 020-007 và 050-007 đạt ở `7e32cd6`.

| Lỗi | Mã ca | Mô tả | Mức độ | Trạng thái |
| --- | --- | --- | --- | --- |
| [020-001](#pa5-bug-020-001) | [020-002-09](../cases/huy.md#pa5-tc-020-002-09) | Dịch vụ gợi ý lỗi nhưng Home vẫn ghi “Có thể bạn sẽ thích” | Medium | Đã sửa |
| [020-002](#pa5-bug-020-002) | [020-004-09](../cases/huy.md#pa5-tc-020-004-09) | Home xếp theo tổng lượt nhưng ghi 0 lượt nghe | Low | Đã sửa |
| [020-003](#pa5-bug-020-003) | [020-001-04](../cases/huy.md#pa5-tc-020-001-04) | “Xem thêm” của Nghệ sĩ nổi bật mở trang tìm kiếm trống | Medium | Đã sửa |
| [020-004](#pa5-bug-020-004) | [020-003-02](../cases/huy.md#pa5-tc-020-003-02), [020-004-07](../cases/huy.md#pa5-tc-020-004-07) | Lần đầu bấm Play ở bài nạp sẵn thì hàng chờ là kho nhạc | Medium | Đã sửa |
| [020-005](#pa5-bug-020-005) | [020-005-04](../cases/huy.md#pa5-tc-020-005-04) | Bài khác chen vào giữa album khi phát album | Medium | Đã sửa |
| [020-006](#pa5-bug-020-006) | [020-005-06](../cases/huy.md#pa5-tc-020-005-06) | Album dài hơn 50 bài bị cắt mà không báo | Medium | Đã sửa |
| [020-007](#pa5-bug-020-007) | [020-001-02](../cases/huy.md#pa5-tc-020-001-02) | Home không chào theo tên và khối lối tắt nằm sau mục gợi ý | Low | Đã sửa |
| [020-008](#pa5-bug-020-008) | [020-003-08](../cases/huy.md#pa5-tc-020-003-08) | Lỗi tải lịch sử chỉ hiện bằng thông báo tự ẩn | Low | Đã sửa |
| [040-001](#pa5-bug-040-001) | [040-007-08](../cases/huy.md#pa5-tc-040-007-08) | Báo đã sao chép liên kết dù bộ nhớ tạm không đổi | Medium | Đã sửa |
| [040-002](#pa5-bug-040-002) | [040-001-10](../cases/huy.md#pa5-tc-040-001-10) | Bấm Bỏ qua sau lỗi phát không phát bài kế | Medium | Đã sửa |
| [040-003](#pa5-bug-040-003) | [040-003-10](../cases/huy.md#pa5-tc-040-003-10) | Tua tới đoạn tải lỗi làm mất thông báo lỗi hoặc hiện sai vị trí | Medium | Đã sửa |
| [040-004](#pa5-bug-040-004) | [040-006-10](../cases/huy.md#pa5-tc-040-006-10) | Đăng xuất để lại hồ sơ và danh sách riêng trong trình duyệt | Medium | Đã sửa |
| [040-005](#pa5-bug-040-005) | [040-004-03](../cases/huy.md#pa5-tc-040-004-03) | Nút lặp ở thanh dưới cùng nhãn cho hai chế độ | Low | Đã sửa |
| [040-006](#pa5-bug-040-006) | [040-008-08](../cases/huy.md#pa5-tc-040-008-08) | Chỉ đọc được 50 bình luận mới nhất | Medium | Đã sửa |
| [040-007](#pa5-bug-040-007) | [040-010-08](../cases/huy.md#pa5-tc-040-010-08) | Xóa bình luận đã bị xóa ở nơi khác làm ẩn phản hồi của người khác | Low | Đã sửa |
| [040-008](#pa5-bug-040-008) | [040-009-06](../cases/huy.md#pa5-tc-040-009-06) | Bình luận 300 ký tự có emoji bị cắt | Low | Đã sửa |
| [040-009](#pa5-bug-040-009) | [040-009-09](../cases/huy.md#pa5-tc-040-009-09) | Gửi lại sau khi mất phản hồi tạo hai bình luận | Medium | Đã sửa |
| [040-010](#pa5-bug-040-010) | [040-009-08](../cases/huy.md#pa5-tc-040-009-08) | Bản nháp của A hiện trong ô nhập của B | Medium | Đã sửa |
| [040-011](#pa5-bug-040-011) | Ngoài bộ ca | Bình luận hiện hai lần khi đổi bài trong lúc gửi | Low | Đã sửa |
| [040-012](#pa5-bug-040-012) | [040-002-10](../cases/huy.md#pa5-tc-040-002-10) | F5 lúc tạm dừng làm âm lượng về mặc định | Low | Đã sửa |
| [040-013](#pa5-bug-040-013) | [040-002-10](../cases/huy.md#pa5-tc-040-002-10) | Bấm Phát trước khi danh mục tải xong thì không có tiếng | Medium | Đã sửa |
| [050-001](#pa5-bug-050-001) | [050-001-10](../cases/huy.md#pa5-tc-050-001-10) | Phím Escape không đóng bảng hàng chờ trên trang | Medium | Đã sửa |
| [050-002](#pa5-bug-050-002) | [050-001-09](../cases/huy.md#pa5-tc-050-001-09) | Chọn bài vừa bị ẩn trong hàng chờ làm ngắt bài đang nghe | Medium | Đã sửa |
| [050-003](#pa5-bug-050-003) | [050-003-10](../cases/huy.md#pa5-tc-050-003-10) | Lựa chọn Phát tiếp theo mất ưu tiên sau F5 | Low | Đã sửa |
| [050-004](#pa5-bug-050-004) | [050-007-08](../cases/huy.md#pa5-tc-050-007-08) | Thông báo lưu hàng chờ ghi sai số bài | Medium | Đã sửa |
| [050-005](#pa5-bug-050-005) | [050-003-06](../cases/huy.md#pa5-tc-050-003-06) | Phát tiếp theo nhận bài vừa bị ẩn trên máy chủ | Low | Đã sửa |
| [050-006](#pa5-bug-050-006) | [050-001-01](../cases/huy.md#pa5-tc-050-001-01) | Bấm ngoài không đóng bảng hàng chờ | Low | Đóng, đổi đặc tả |
| [050-007](#pa5-bug-050-007) | Ngoài bộ ca | Bỏ bài cuối đang chờ làm mất lựa chọn Phát tiếp theo của bài khác | Low | Đã sửa |
| [060-001](#pa5-bug-060-001) | Ngoài bộ ca | Khách mở thẳng link playlist công khai phải chờ khoảng 10 giây | Medium | Đã sửa |

<a id="pa5-bug-020-001"></a>

## PA5-BUG-020-001 · Dịch vụ gợi ý lỗi nhưng Home vẫn ghi “Có thể bạn sẽ thích”

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-002-09](../cases/huy.md#pa5-tc-020-002-09) |
| Bước tái hiện | Đăng nhập A, cho `GET /recommendations/personalized` trả 503 hoặc mất mạng, mở Home. |
| Kết quả mong đợi | Hiện nội dung phổ biến, tiêu đề “Phổ biến trên AuraTune” và một thông báo ngắn. |
| Căn cứ | 022-FR-007, UC-020-002 EF-01 |
| Kết quả thực tế | Nội dung đổi sang bài phổ biến nhưng tiêu đề không đổi, không có thông báo khi API trả 503 hoặc mất mạng. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `RecommendationFeed.jsx`, `HomePage.jsx` |

<a id="pa5-bug-020-002"></a>

## PA5-BUG-020-002 · Home xếp theo tổng lượt nhưng ghi 0 lượt nghe

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-004-09](../cases/huy.md#pa5-tc-020-004-09) |
| Bước tái hiện | Chỉ có lượt nghe cũ hơn 30 ngày, mở Home. |
| Kết quả mong đợi | Ghi tổng lượt và cho biết đang xếp theo tổng lượt, như trang Charts. |
| Căn cứ | Hàng ca, 024-FR-006 |
| Kết quả thực tế | Năm dòng đều ghi 0 lượt nghe, phụ đề vẫn là 7 ngày qua. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Phần sửa | `HomePage.jsx` |

<a id="pa5-bug-020-003"></a>

## PA5-BUG-020-003 · “Xem thêm” của Nghệ sĩ nổi bật mở trang tìm kiếm trống

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-001-04](../cases/huy.md#pa5-tc-020-001-04) |
| Bước tái hiện | API trả nhiều hơn 5 nghệ sĩ, bấm “Xem thêm”. |
| Kết quả mong đợi | Mở trang có danh sách nghệ sĩ đầy đủ. |
| Căn cứ | 021-FR-005, SC-002, UC-020-001 AF-01 |
| Kết quả thực tế | Mở `/search?type=artists` không có từ khóa nên không có nghệ sĩ nào. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `HomePage.jsx`, `ChartsPage.jsx` (mở bảng xếp hạng nghệ sĩ) |

<a id="pa5-bug-020-004"></a>

## PA5-BUG-020-004 · Lần đầu bấm Play ở bài nạp sẵn thì hàng chờ là kho nhạc

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-003-02](../cases/huy.md#pa5-tc-020-003-02), [020-004-07](../cases/huy.md#pa5-tc-020-004-07) |
| Bước tái hiện | Trình duyệt chưa có dữ liệu phát. Bấm Play ở dòng T1 trong Nghe gần đây hoặc bảng xếp hạng. |
| Kết quả mong đợi | Hàng chờ lấy từ danh sách đang hiển thị. |
| Căn cứ | 023-FR-006, 024-FR-010 |
| Kết quả thực tế | T1 phát nhưng hàng chờ là T1–T50 của kho nhạc. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `cardPlayback.js` |

<a id="pa5-bug-020-005"></a>

## PA5-BUG-020-005 · Bài khác chen vào giữa album khi phát album

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-005-04](../cases/huy.md#pa5-tc-020-005-04) |
| Bước tái hiện | Đang phát danh sách có T4, bấm phát Album Q (T4, T5). |
| Kết quả mong đợi | T4 rồi T5, các bài khác đứng sau album. Bài đã chọn Phát tiếp theo vẫn được ưu tiên. |
| Căn cứ | PA4-D03, 025-FR-007/008 |
| Kết quả thực tế | Hàng chờ là T4, T1, … rồi mới tới T5. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `useAudioPlayer.js` (`playAlbum`). Cũng là DISC-07 của PA5-07. |
| Bổ sung 29/12 | Nhựt thấy album chưa có bài nào trong hàng chờ vẫn làm mất các bài đang chờ. Nay các bài đó đứng sau album. Bấm một dòng bài của album cũng giữ bài đang chờ và không còn bị tính là Phát tiếp theo. |
| Bổ sung 29/12, lần 2 | Nhựt thấy khi bật ngẫu nhiên, bấm một dòng album mà bài đó vừa bị ẩn thì phát một bài bất kỳ của album. Nay phát đúng bài kế tiếp theo thứ tự album (082-FR-014), kể cả khi người nghe tua hoặc tạm dừng trong lúc bài đang được kiểm. |
| Bổ sung 30/12 | Nhựt thấy khi cả album không phát được, bấm Thử lại thì phát một bài ngoài album. Nay danh sách bài của album đi cùng bài đang chọn: Thử lại, nút Phát, tua, hoặc thử lại sau lỗi tải đều chỉ tìm trong album. Giới hạn này hết khi bài đã phát được hoặc người nghe chọn bài khác. |

<a id="pa5-bug-020-006"></a>

## PA5-BUG-020-006 · Album dài hơn 50 bài bị cắt mà không báo

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-005-06](../cases/huy.md#pa5-tc-020-005-06) |
| Bước tái hiện | Phát Album Dài 51 bài từ thẻ. |
| Kết quả mong đợi | Có thông báo hàng chờ giữ tối đa 50 bài. |
| Căn cứ | UC-020-005 AF-04, 051-FR-013 |
| Kết quả thực tế | Hàng chờ đúng 50 bài nhưng không có thông báo. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `collectionPlayback.js` |
| Bổ sung 29/12 | Album vào hàng chờ đang đầy thì giữ đủ bài, các bài ở cuối bị bỏ ra và có thông báo số bài. |

<a id="pa5-bug-020-007"></a>

## PA5-BUG-020-007 · Home không chào theo tên và khối lối tắt nằm sau mục gợi ý

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-001-02](../cases/huy.md#pa5-tc-020-001-02) |
| Bước tái hiện | Đăng nhập A, mở Home. |
| Kết quả mong đợi | Có lời chào theo tên. Lối tắt nằm cùng phần đầu trang. |
| Căn cứ | 021-FR-002, 021-FR-003 |
| Kết quả thực tế | Khách và A thấy cùng nội dung “Tối nay, nghe gì?”. Lối tắt đứng sau mục gợi ý và tâm trạng. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Quyết định 31/12 | Nhựt duyệt [#149](https://github.com/lecongminhnhut/AuraTune_G10/pull/149): giữ tiêu đề, chào theo tên trong banner, đặt lối tắt ngay dưới banner. |
| Phần sửa | `HomeHero.jsx`, `HomePage.jsx` |

<a id="pa5-bug-020-008"></a>

## PA5-BUG-020-008 · Lỗi tải lịch sử chỉ hiện bằng thông báo tự ẩn

| Trường | Nội dung |
| --- | --- |
| Mã ca | [020-003-08](../cases/huy.md#pa5-tc-020-003-08) |
| Bước tái hiện | Cho `GET /users/me/history` trả 503, mở Home, chờ hơn 4 giây. |
| Kết quả mong đợi | Còn trạng thái lỗi sau khi thông báo ẩn (theo hàng ca). |
| Căn cứ | Hàng ca, sau đó 023-FR-010 và UC-020-003 EF-01 (sửa ngày 30/12) |
| Kết quả thực tế | Thông báo ẩn sau 3,2 giây, sau đó Home giống tài khoản chưa có lịch sử. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Quyết định 30/12 | Khoa chốt giữ lối tắt playlist, thêm thông báo lỗi cố định và nút Thử lại. |
| Phần sửa | `AppStore.jsx`, `HomePage.jsx` |

<a id="pa5-bug-040-001"></a>

## PA5-BUG-040-001 · Báo đã sao chép liên kết dù bộ nhớ tạm không đổi

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-007-08](../cases/huy.md#pa5-tc-040-007-08) |
| Bước tái hiện | Từ chối quyền clipboard, bấm Chia sẻ trong trình phát đầy đủ. |
| Kết quả mong đợi | Sao chép được bằng cách dự phòng, hoặc báo không chia sẻ được. |
| Căn cứ | 046-FR-003, UC-040-007 EF-01 |
| Kết quả thực tế | Hiện “Đã sao chép liên kết vào bộ nhớ tạm.” nhưng bộ nhớ tạm vẫn giữ liên kết cũ. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `share.js` |

<a id="pa5-bug-040-002"></a>

## PA5-BUG-040-002 · Bấm Bỏ qua sau lỗi phát không phát bài kế

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-001-10](../cases/huy.md#pa5-tc-040-001-10) |
| Bước tái hiện | Cho nguồn T2 trả 503, bấm Bỏ qua. |
| Kết quả mong đợi | T3 phát từ đầu. |
| Căn cứ | 041-FR-009, UC-040-001 EF-02 |
| Kết quả thực tế | Tiêu đề đổi sang T3 nhưng trình phát vẫn dừng. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `useAudioPlayer.js` (`skipTrack`) |

<a id="pa5-bug-040-003"></a>

## PA5-BUG-040-003 · Tua tới đoạn tải lỗi làm mất thông báo lỗi hoặc hiện sai vị trí

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-003-10](../cases/huy.md#pa5-tc-040-003-10) |
| Bước tái hiện | T2 có sẵn 20 giây đầu, đang ở giây 10, tua tới 60 khi Range trả 503. |
| Kết quả mong đợi | Giữ thông báo lỗi, Thử lại và vị trí giây 10. |
| Căn cứ | UC-040-003 EF-02, 041-FR-009 |
| Kết quả thực tế | Lỗi đến trong 150 ms thì thông báo biến mất, thanh tua kẹt ở “đang tải”. Lỗi đến chậm hơn thì hiện 1:00. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `useAudioPlayer.js` |

<a id="pa5-bug-040-004"></a>

## PA5-BUG-040-004 · Đăng xuất để lại hồ sơ và danh sách riêng trong trình duyệt

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-006-10](../cases/huy.md#pa5-tc-040-006-10) |
| Bước tái hiện | A phát Bài hát đã thích rồi đăng xuất. |
| Kết quả mong đợi | Không còn dữ liệu của A. Bài công khai đang phát được tiếp tục. |
| Căn cứ | UC-040-006 EF-02, spec 045 mục Edge Cases |
| Kết quả thực tế | `localStorage` còn id, email, tên của A. Khách thấy hàng chờ lấy từ Bài hát đã thích. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `AppStore.jsx`, `App.jsx`. Phần đăng nhập thuộc nhóm 010, cần Khoa duyệt. |
| Bổ sung 29/12 | Phát album giữa chừng rồi đăng xuất vẫn xóa được các bài còn chờ của danh sách riêng (`listId` của từng bài). |
| Bổ sung 30/12 | Khoa yêu cầu kiểm hàng chờ riêng không lóe lên cho khách. Test theo từng khung hình bắt được lỗi này ở 2 trong 3 lượt chạy. Nay `App.jsx` dọn hàng chờ trước khi trang vẽ lại. |

<a id="pa5-bug-040-005"></a>

## PA5-BUG-040-005 · Nút lặp ở thanh dưới cùng nhãn cho hai chế độ

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-004-03](../cases/huy.md#pa5-tc-040-004-03) |
| Bước tái hiện | Bấm nút lặp hai lần, đọc nhãn sau mỗi lần. |
| Kết quả mong đợi | Nhãn khớp chế độ như trình phát đầy đủ. |
| Căn cứ | Hàng ca, 043-FR-010 |
| Kết quả thực tế | Nhãn luôn là “Lặp lại”. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Phần sửa | `BottomPlayer.jsx` |

<a id="pa5-bug-040-006"></a>

## PA5-BUG-040-006 · Chỉ đọc được 50 bình luận mới nhất

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-008-08](../cases/huy.md#pa5-tc-040-008-08) |
| Bước tái hiện | T1 có 55 bình luận gốc, cuộn đến cuối. |
| Kết quả mong đợi | Đọc được đủ 55, không mất hoặc lặp ở ranh giới trang. |
| Căn cứ | UC-040-008 mục Success, 046-FR-006 |
| Kết quả thực tế | Dừng ở 50, không có cách xem tiếp. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | API thêm `before` và `next_before`, giao diện thêm “Xem bình luận cũ hơn”. Không cần migration. |

<a id="pa5-bug-040-007"></a>

## PA5-BUG-040-007 · Xóa bình luận đã bị xóa ở nơi khác làm ẩn phản hồi của người khác

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-010-08](../cases/huy.md#pa5-tc-040-010-08) |
| Bước tái hiện | Hai cửa sổ cùng mở. Xóa ở cửa sổ 1 rồi xóa ở cửa sổ 2. |
| Kết quả mong đợi | Phản hồi của B vẫn hiện. |
| Căn cứ | `comments-api.md` mục DELETE |
| Kết quả thực tế | Cả chuỗi biến mất ở cửa sổ 2 cho tới khi đọc lại. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Phần sửa | `useTrackComments.js` |

<a id="pa5-bug-040-008"></a>

## PA5-BUG-040-008 · Bình luận 300 ký tự có emoji bị cắt

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-009-06](../cases/huy.md#pa5-tc-040-009-06) |
| Bước tái hiện | Nhập 299 chữ và một emoji. |
| Kết quả mong đợi | Nhận đủ 300 ký tự. |
| Căn cứ | 046-FR-009, `comments-api.md` |
| Kết quả thực tế | Ô nhập bỏ emoji vì đếm nó thành hai. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Phần sửa | `CommentThread.jsx` |

<a id="pa5-bug-040-009"></a>

## PA5-BUG-040-009 · Gửi lại sau khi mất phản hồi tạo hai bình luận

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-009-09](../cases/huy.md#pa5-tc-040-009-09) |
| Bước tái hiện | Máy chủ đã lưu nhưng mạng mất trước khi phản hồi về, bấm gửi lại. |
| Kết quả mong đợi | Chỉ có một bình luận. |
| Căn cứ | Hàng ca |
| Kết quả thực tế | Có hai bình luận giống nhau. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `useTrackComments.js` đọc lại danh sách trước khi gửi lại. |
| Bổ sung 29/12 | Nhựt thấy một phản hồi cũ giống hệt bị tính là đã gửi thành công. Nay chỉ phản hồi của máy chủ mới xác nhận. Gửi lại mà thấy bình luận giống hệt thì ứng dụng hiện bình luận đó, báo có thể đã lưu và giữ bản nháp. |

<a id="pa5-bug-040-010"></a>

## PA5-BUG-040-010 · Bản nháp của A hiện trong ô nhập của B

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-009-08](../cases/huy.md#pa5-tc-040-009-08) |
| Bước tái hiện | A soạn dở, phiên hết hạn, B đăng nhập trên cùng máy. |
| Kết quả mong đợi | Ô nhập của B trống. A đăng nhập lại thì còn bản nháp. |
| Căn cứ | Hàng ca, UC-040-009 EF-04 |
| Kết quả thực tế | Ô nhập của B có sẵn lời của A. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `CommentThread.jsx` |

<a id="pa5-bug-040-011"></a>

## PA5-BUG-040-011 · Bình luận hiện hai lần khi đổi bài trong lúc gửi

| Trường | Nội dung |
| --- | --- |
| Mã ca | Ngoài bộ ca |
| Bước tái hiện | Gửi ở T1, sang T3 rồi về T1 trước khi có phản hồi. |
| Kết quả mong đợi | Hiện một lần. |
| Căn cứ | UC-040-009 bước 5 |
| Kết quả thực tế | Hiện hai lần cho tới khi đọc lại. Máy chủ chỉ có một bản ghi. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Phần sửa | `useTrackComments.js` |

<a id="pa5-bug-040-012"></a>

## PA5-BUG-040-012 · F5 lúc tạm dừng làm âm lượng về mặc định

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-002-10](../cases/huy.md#pa5-tc-040-002-10) |
| Bước tái hiện | Phát T1 ở âm lượng 40, tạm dừng, F5. |
| Kết quả mong đợi | Âm lượng vẫn là 40. |
| Căn cứ | 042-FR-010, sửa ngày 28/12 |
| Kết quả thực tế | Âm lượng về 68. Chỉ khi đang phát mà F5 thì mức 40 mới được giữ. |
| Mức độ | Low |
| Trạng thái | Đã sửa ở `825f7a9` |
| Phần sửa | `playerStorage.js`, `useAudioPlayer.js`: lưu mức âm lượng và tắt tiếng theo tab |
| Ghi chú | Việc nhạc phát tiếp sau F5 không phải lỗi, đã ghi vào 045-FR-012 ngày 28/12. |

<a id="pa5-bug-040-013"></a>

## PA5-BUG-040-013 · Bấm Phát trước khi danh mục tải xong thì không có tiếng

| Trường | Nội dung |
| --- | --- |
| Mã ca | [040-002-10](../cases/huy.md#pa5-tc-040-002-10), thấy khi diễn tập trên dịch vụ thật ngày 30/12 |
| Bước tái hiện | Đang tạm dừng một bài, F5, bấm Phát ngay khi trang vừa hiện, lúc `GET /songs` chưa trả lời. |
| Kết quả mong đợi | Bài phát tiếp sau một lần bấm. |
| Căn cứ | UC-040-006 AF-01, 041-FR-001 |
| Kết quả thực tế | Trình phát đầy đủ mở ra nhưng không có tiếng, phải bấm Phát lần nữa. Khi máy chạy nặng, 4 trên 6 lượt gặp lỗi. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `BottomPlayer.jsx`, `FullScreenPlayer.jsx`: nút Phát bị mờ cho tới khi có bài. |

<a id="pa5-bug-050-001"></a>

## PA5-BUG-050-001 · Phím Escape không đóng bảng hàng chờ trên trang

| Trường | Nội dung |
| --- | --- |
| Mã ca | [050-001-10](../cases/huy.md#pa5-tc-050-001-10) |
| Bước tái hiện | Mở bảng hàng chờ, nhấn Escape. |
| Kết quả mong đợi | Bảng đóng, nhạc vẫn phát. |
| Căn cứ | 051-FR-008 |
| Kết quả thực tế | Bảng vẫn mở. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `QueuePanel.jsx` |

<a id="pa5-bug-050-002"></a>

## PA5-BUG-050-002 · Chọn bài vừa bị ẩn trong hàng chờ làm ngắt bài đang nghe

| Trường | Nội dung |
| --- | --- |
| Mã ca | [050-001-09](../cases/huy.md#pa5-tc-050-001-09) |
| Bước tái hiện | Ẩn T2 trên máy chủ, bấm phát T2 trong bảng. |
| Kết quả mong đợi | Báo không khả dụng, T1 phát tiếp. |
| Căn cứ | UC-040-001 EF-01, 041-FR-008 |
| Kết quả thực tế | T1 dừng, app nhảy sang T3 và không báo. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `useAudioPlayer.js`, `App.jsx`. Bài bị bỏ qua khi tới lượt cũng có thông báo. |
| Bổ sung 29/12 | Nhựt thấy kết quả kiểm quyền đến muộn ghi đè thao tác mới. Nay lựa chọn đang kiểm bị hủy khi người nghe chuyển bài, tạm dừng hoặc phát danh sách khác. |

<a id="pa5-bug-050-003"></a>

## PA5-BUG-050-003 · Lựa chọn Phát tiếp theo mất ưu tiên sau F5

| Trường | Nội dung |
| --- | --- |
| Mã ca | [050-003-10](../cases/huy.md#pa5-tc-050-003-10) |
| Bước tái hiện | Chọn Phát tiếp theo cho T4, F5, bật shuffle, bấm Next. |
| Kết quả mong đợi | T4 phát trước. |
| Căn cứ | 054-FR-009, UC-050-003 mục Postconditions |
| Kết quả thực tế | Chuyển sang bài ngẫu nhiên. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Phần sửa | `useAudioPlayer.js` (`setCatalog`) |

<a id="pa5-bug-050-004"></a>

## PA5-BUG-050-004 · Thông báo lưu hàng chờ ghi sai số bài

| Trường | Nội dung |
| --- | --- |
| Mã ca | [050-007-08](../cases/huy.md#pa5-tc-050-007-08) |
| Bước tái hiện | Ẩn T3 rồi lưu hàng T1, T2, T3. |
| Kết quả mong đợi | Báo đã lưu 2 bài, 1 bài bị bỏ. |
| Căn cứ | UC-050-007 EF-04 |
| Kết quả thực tế | Ghi “Đã lưu 3 bài”. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `PlaylistDialogs.jsx`, `AppStore.jsx` |

<a id="pa5-bug-050-005"></a>

## PA5-BUG-050-005 · Phát tiếp theo nhận bài vừa bị ẩn trên máy chủ

| Trường | Nội dung |
| --- | --- |
| Mã ca | [050-003-06](../cases/huy.md#pa5-tc-050-003-06) |
| Bước tái hiện | Ẩn T4 khi dòng còn trên màn hình, chọn Phát tiếp theo. |
| Kết quả mong đợi | Từ chối ngay, hàng chờ giữ nguyên. |
| Căn cứ | 054-FR-008 |
| Kết quả thực tế | T4 vào hàng chờ. Khi tới lượt, app bỏ qua T4, có thông báo và không tải nguồn. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Quyết định 30/12 | Khoa chốt hỏi máy chủ ngay khi chọn, chờ tối đa khoảng 2 giây, chỉ thêm bài sau khi được xác nhận. |
| Phần sửa | `playbackEligibility.js`, `useAudioPlayer.js`, `App.jsx`. Chọn liên tiếp nhiều bài vẫn giữ đúng thứ tự chọn. Dọn hàng chờ, bỏ bài đó, phát danh sách khác hoặc đăng xuất trong lúc chờ thì lựa chọn bị hủy. Trợ lý chat hỏi máy chủ bằng luồng riêng của nhóm 120 trước khi đổi hàng chờ. Luồng chat cũ (`agentTools.js`) chờ cùng phép kiểm này. |

<a id="pa5-bug-050-006"></a>

## PA5-BUG-050-006 · Bấm ngoài không đóng bảng hàng chờ

| Trường | Nội dung |
| --- | --- |
| Mã ca | [050-001-01](../cases/huy.md#pa5-tc-050-001-01) |
| Bước tái hiện | Mở bảng hàng chờ, bấm vào nội dung trang. |
| Kết quả mong đợi | Bảng đóng, nhạc vẫn phát. |
| Căn cứ | 051-FR-008 |
| Kết quả thực tế | Bảng vẫn mở. |
| Mức độ | Low |
| Trạng thái | Đóng, đổi đặc tả |
| Quyết định 30/12 | Khoa chốt bấm hoặc chạm ngoài không đóng bảng, chỉ đóng bằng nút hoặc điều khiển rõ ràng. 051-FR-008, UC-050-001 và ca 050-001-01 đã sửa theo, chờ Nhựt duyệt cùng #140. |

<a id="pa5-bug-050-007"></a>

## PA5-BUG-050-007 · Bỏ bài cuối đang chờ làm mất lựa chọn Phát tiếp theo của bài khác

| Trường | Nội dung |
| --- | --- |
| Mã ca | Ngoài bộ ca. Nhựt tìm ra khi review `0e06ee1` |
| Bước tái hiện | T1 đang phát, T2 chờ. Chọn Phát tiếp theo cho T4, rồi bỏ riêng T2 trước khi máy chủ trả lời về T4. |
| Kết quả mong đợi | Hàng chờ còn T1 và T4. Chỉ “Xóa tất cả” mới hủy lựa chọn đang chờ kiểm. |
| Căn cứ | 054-FR-008, 052-FR-008 |
| Kết quả thực tế | Lựa chọn T4 bị hủy, hàng chờ chỉ còn T1, không có thông báo. |
| Mức độ | Low |
| Trạng thái | Đã sửa |
| Phần sửa | `useAudioPlayer.js`, `agentQueueAdapter.js`. Trợ lý chat cũng phân biệt dọn hàng chờ với bỏ từng bài. |

<a id="pa5-bug-050-008"></a>

## PA5-BUG-050-008 · Mở hàng chờ sau 15 phút làm người nghe bị đưa về khách

| Trường | Nội dung |
| --- | --- |
| Mã ca | Ngoài bộ ca. Tìm ra ngày 01/01/2027 khi rà #160 và kịch bản demo |
| Bước tái hiện | A đăng nhập, phát một bài. Sau 15 phút, mở hàng chờ hoặc bấm tim. |
| Kết quả mong đợi | A vẫn đăng nhập. Token được làm mới khi cần. |
| Căn cứ | 013 User Story 1, kịch bản 1 |
| Kết quả thực tế | Trang về trạng thái khách. Phiên trên máy chủ vẫn còn hiệu lực. |
| Mức độ | High |
| Trạng thái | Đã sửa, chờ duyệt ở [#162](https://github.com/lecongminhnhut/AuraTune_G10/pull/162) |
| Phần sửa | `AppStore.jsx`, `sessionApiClient.js`. Phiên chỉ kết thúc khi máy chủ từ chối làm mới. |

<a id="pa5-bug-060-001"></a>

## PA5-BUG-060-001 · Khách mở thẳng link playlist công khai phải chờ khoảng 10 giây

| Trường | Nội dung |
| --- | --- |
| Mã ca | Ngoài bộ ca |
| Bước tái hiện | Phiên khách, mở `/playlist/71` từ thanh địa chỉ. |
| Kết quả mong đợi | Hiện ngay khi API trả lời. |
| Căn cứ | So với tài khoản A trên cùng dữ liệu (0,5 giây) |
| Kết quả thực tế | Tiêu đề hiện sau 10,8 giây. |
| Mức độ | Medium |
| Trạng thái | Đã sửa |
| Phần sửa | `AppStore.jsx` thiếu `sessionRestoring` trong context. Trang nhóm 060, cần Khoa duyệt. |

## Ghi nhận thêm, chưa sửa

- Trợ lý chat phát album vẫn thay hàng chờ (`agentAlbumAdapter.js`), khác nút Phát album. Thuộc nhóm 120.
- Album trên 50 bài và có bài Phát tiếp theo: rời trang album rồi quay lại thì không còn lời mời thêm bài chưa đủ chỗ.
- Khi không chia sẻ được, câu báo khuyên chép liên kết từ thanh địa chỉ. Ở trình phát đầy đủ, địa chỉ đó không phải liên kết của bài.
- Liên kết chia sẻ dùng tên bài làm từ khóa. Trang tìm kiếm chặn từ khóa trên 100 ký tự, còn Studio cho đặt tên tới 200 ký tự.
- UC-040-007 bước 2 ghi bài thuộc album thì mở trang album. Mã đang chủ ý dùng liên kết tìm kiếm.
- Nhấp đúp vào nút bỏ một bài trong hàng chờ có thể bỏ luôn bài kế tiếp. Sau khi bỏ bài bằng bàn phím, tiêu điểm không còn ở trong bảng.
- Lưu hàng chờ xong, ứng dụng mở luôn trang playlist. UC-050-007 bước 6 mô tả thông báo có liên kết.

## Lỗi công cụ phát hiện khi ghi kết quả ngày 31/12/2026

Hai lỗi dưới đây được theo dõi riêng với 29 lỗi đã thống kê khi chạy thử. Môi trường và lệnh tái hiện nằm trong [sổ chạy](../results/huy.md). Cả hai được phát hiện ở `043c65d` và đã kiểm tra lại trên `f624848`.

<a id="pa5-bug-040-014"></a>

### PA5-BUG-040-014 · Truy vấn quá hạn có thể làm lệch dữ liệu của lần gọi tiếp theo

- Mức độ cao. Đã sửa trong công cụ. Người phụ trách Nguyễn Thanh Huy.
- Chạy HUY-3 trên stack cục bộ, tạo nhiều bình luận ở [040-008-08](../evidence/runs/2026-12-31-2056-huy-2-huy-3-huy-4.md#pa5-run-040-008-08-01). Mong đợi mỗi truy vấn nhận đúng các dòng của nó, kể cả sau khi lần trước hết thời gian.
- Một INSERT không trả lời trong 10 giây. Sau đó 14 ca lỗi khi đọc id lúc tạo dữ liệu. Kênh trả lời chung cho phép đọc nhầm kết quả đến muộn. Chưa xác định nguyên nhân lần quá hạn đầu tiên. Lượt 220 ca ngày 01/01/2027 không gặp lại.
- `pa5Live.js` dùng kênh trả lời và cờ đánh thức riêng cho mỗi truy vấn. [Chạy lại](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-008-08-02) đạt cả 15 ca. Các mã dưới đây có lượt 01 lỗi và lượt 02 đạt.

[040-008-08](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-008-08-02), [040-009-01](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-009-01-02), [040-009-02](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-009-02-02), [040-009-03](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-009-03-02), [040-009-04](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-009-04-02), [040-009-05](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-009-05-02), [040-009-07](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-009-07-02), [040-009-10](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-009-10-02), [040-010-01](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-010-01-02), [040-010-02](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-010-02-02), [040-010-03](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-010-03-02), [040-010-04](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-010-04-02), [040-010-05](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-010-05-02), [040-010-06](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-010-06-02), [040-010-10](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-010-10-02)

<a id="pa5-bug-040-015"></a>

### PA5-BUG-040-015 · Ca tua đến đoạn chưa tải bị tính thiếu

- Mức độ trung bình. Đã sửa trong công cụ. Người phụ trách Nguyễn Thanh Huy.
- Chạy HUY-2 trên dịch vụ thật. [040-003-07](../cases/huy.md#pa5-tc-040-003-07) cần chạy đúng nhánh kiểm tra của môi trường đang dùng.
- Công cụ đếm hai khai báo loại trừ nhau thành hai phép kiểm bắt buộc và ghi Chưa chạy ở [lượt đầu](../evidence/runs/2026-12-31-2056-huy-2-huy-3-huy-4.md).
- Dùng một khai báo kiểm thử, chọn cách tua theo môi trường. [Lượt kiểm tra lại](../evidence/runs/2026-12-31-2105-huy-2-huy-3.md#pa5-run-040-003-07-01) đạt, yêu cầu Range sau tua trả HTTP 206.
