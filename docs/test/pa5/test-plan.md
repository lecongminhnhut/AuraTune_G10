# PA5-13 · Kế hoạch kiểm thử AuraTune G10

Bản đề nghị ngày 28/12/2026, giờ Việt Nam (UTC+7). Nguyễn Thanh Huy tổng hợp, chờ Lê Công Minh Nhựt duyệt trước 12:00 ngày 30/12. [Mẫu chung](../../management/templates/pa5/test-plan.md) · [Mô hình UC](../../requirements/use-case-model.md) · [Danh mục 840 mã](case-index.csv)

## Mục tiêu và phạm vi

Kiểm tra 12 nhóm chức năng từ đăng nhập đến trợ lý phát nhạc. Với mỗi UC, đối chiếu luồng chính, biên, quyền, trạng thái sau lỗi và dữ liệu đọc lại khi có thay đổi. Kiểm chuyển trang, tải lại và cách xử lý dịch vụ gián đoạn trên các luồng liên nhóm. Không dùng dữ liệu cá nhân sản xuất. Kiểm tải diện rộng và huấn luyện model nằm ngoài đợt này.

84 mã trong bảng mô hình khớp 84 tệp UC. Mỗi mã có mười ca đánh số 01–10. Danh mục CSV là phân bổ dự kiến, chưa xác nhận các bộ ca đã duyệt. Mã FR ở nhóm 110 giữ theo nguồn khi chưa có mã tính năng riêng.

| Người soạn và chạy | Nhóm | UC | Đợt 1 | Đợt 2 | Người duyệt bộ ca | Đầu ra |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Nguyễn Thanh Huy | 020, 040, 050 | 22 | 110 | 110 | Mai Đăng Khoa | [cases/huy.md](cases/huy.md) |
| Mai Đăng Khoa | 010, 060, 070 | 32 | 190 | 130 | Nguyễn Thanh Huy | `cases/khoa.md` |
| Nguyễn Khánh Đăng | 030, 080 | 7 | 30 | 40 | Nguyễn Thanh Huy | `cases/dang.md` |
| Thái Hoàng | 090, 110 | 16 | 80 | 80 | Nguyễn Khánh Đăng | `cases/hoang.md` |
| Lê Công Minh Nhựt | 100, 120 | 7 | 30 | 40 | Nguyễn Thanh Huy | `cases/nhut.md` |
| **Tổng** | **12 nhóm** | **84** | **440** | **400** | | |

## Phiên bản và môi trường

| Môi trường | SHA và dữ liệu | Công cụ và cách kiểm | Tình trạng |
| --- | --- | --- | --- |
| Cục bộ M0 | `ac2b717f31bf6076d2e779f4dbebe44662f523db` và fixture cùng commit | Windows, Node 24.22.1, npm 11.19.1. Cài theo lockfile và chạy [các lệnh trong log](evidence/runs/2026-12-28-huy.txt) | [PA5-09](audit/pa5-09-home-player-queue.md) đã kiểm build, unit, backend chọn lọc và trình duyệt. |
| Đề xuất đợt 1 | `309c8ca7f786be302ae5d4d494b1997f57c9bc6a`, chỉ cập nhật E2E trên bản M0. Fixture album 55 bài và media trong `qa-regressions.spec.js` | Playwright headless Chromium 156.0.8078.4, Firefox 157.0, WebKit 27.2. Từ `src/frontend` chạy `node --test e2e/qa-regressions.spec.js` | Sẵn cho hồi quy fixture. Nhựt xác nhận commit và trạng thái CI khi ghép. Nếu thay bản, lưu SHA mới và so diff. Bản này còn 22 lỗi đã sửa ở `11b43c8` ([báo cáo lỗi](bugs/huy.md)), đề nghị dùng bản có phần sửa sau khi duyệt. |
| Dịch vụ thật | Đợt 1 cần Nhựt xác nhận build và PA5-11 chốt seed, vai trò, media, index. Đợt 2 lấy SHA ứng viên PA5-26. | Ghi OS, trình duyệt, phiên bản dịch vụ, Node, Python, model, thời điểm đồng bộ index. Kiểm health, người dùng hiện tại và mở luồng tương ứng trong [smoke](smoke.md). | Chờ môi trường thử. `PA5-05-tone-v1` từ [M0](evidence/runs/2026-12-27-api-and-seed.json) chỉ minh họa cho AI. |
| Staging | Ghi SHA main và phiên bản từng dịch vụ riêng | [Workflow thủ công](../../../.github/workflows/staging-smoke.yml) kiểm Supabase và Firebase. Kiểm bổ sung media Cloudinary, tìm kiếm, Gemini và SSE ở giao diện. | Nếu SHA khác ứng viên, đính kèm diff và kiểm lại các luồng bị ảnh hưởng trên đúng ứng viên. |

### Điều kiện chạy theo đợt

1. Trước 12:00 ngày 30/12, đối chiếu mẫu PA5-02, [PA5-05](evidence/pa5-05-test-runs.md), PA5-06 đến 12, nhánh ứng viên và phiên bản dữ liệu. Ghi các đầu vào đang chờ trong PR. Chủ tính năng so từng bộ với Spec Kit, trỏ đến ca gốc, nêu phần sửa, dữ liệu và kết quả đo được. Người duyệt ghi mã UC, SHA, thời điểm và liên kết review. Nếu ca đổi sau duyệt, duyệt lại phần đã đổi.
2. Đợt 1 từ 13:00 ngày 30/12 đến hết 02/01/2027. Chạy từng bộ sau khi duyệt kế hoạch, bộ ca, quyền và dữ liệu cần thiết. Hạn soạn ca 18:00 ngày 31/12. Chốt lỗi cản demo trước 18:00 ngày 02/01. Chuyển ca sang đợt sau phải giữ mã và ghi lý do.
3. Nhận bản ghép trước 12:00 ngày 03/01. So mã, cấu hình, seed và hợp đồng API với đợt 1. Smoke 12 nhóm trước 15:00. Đợt 2 chỉ mở cho các UC qua điều kiện riêng và PA5-27. Kiểm lại cả ca đợt 1 chịu tác động của thay đổi, ưu tiên quyền, ghi dữ liệu, phát nhạc và hàng chờ. Chốt kết quả trước 18:00 ngày 05/01.
4. Khi thiếu nhà cung cấp, quyền hoặc dữ liệu, ghi rõ mã bị chặn và đầu mối khắc phục. Tiếp tục các ca độc lập. Thử lại sau khi có điều kiện. Không thay kết quả dịch vụ thật bằng fixture.

### Đánh giá AI

- Ghi đầu vào, ID chuẩn, catalog, thứ hạng, độ trễ, model và chế độ thực tế. Phân biệt Gemini thật, fixture và fallback. Với 022, 100, kiểm ID còn khả dụng, thứ tự, lịch sử hai phiên và thay đổi theo mood. Khi gợi ý lỗi, kiểm nhãn và danh sách phổ biến.
- Với 033 SC-001, Đăng chấm riêng tối thiểu 100 truy vấn. Tỷ lệ đạt là số truy vấn có ít nhất một kết quả 4 hoặc 5 điểm chia cho toàn bộ truy vấn hợp lệ trong tập đã chốt, ngưỡng 80%. Truy vấn trả rỗng tính vào mẫu số. Nếu còn kết quả chưa chấm hoặc dữ liệu sai cấu trúc, chưa kết luận. Không cộng bộ đo vào 840 ca.
- Với 120, so intent, thực thể và hành động với kịch bản. Kiểm sự kiện cuối của stream, bài thực phát và số mục thêm vào hàng chờ. Khi hủy, hết thời gian hoặc thiếu quyền, xác minh không có thao tác ngoài yêu cầu. Lưu log đã bỏ token. Dùng [bằng chứng M0](evidence/pa5-05-test-runs.md) để chọn hồi quy.

### Ghi nhận và kết thúc

Dùng [mẫu ca](../../management/templates/pa5/test-case.md), [lượt chạy](../../management/templates/pa5/test-execution.md), [bug](../../management/templates/pa5/bug-report.md) và [tổng hợp](../../management/templates/pa5/test-summary.md). Mỗi lần chạy có mã riêng, SHA, seed, ngày giờ, người thực hiện, mode, actual và liên kết bằng chứng. Chỉ nhận log tự động nếu dẫn được assertion và actual theo ID.

| Trạng thái | Quy tắc |
| --- | --- |
| Pass | Tất cả kỳ vọng quan sát được và có minh chứng. |
| Fail | Có sai lệch tái hiện được. Liên kết bug, mức độ, bước tái hiện, expected, actual và người xử lý. |
| Chưa chạy | Chưa thực thi, ghi người phụ trách và lịch. |
| Bị chặn | Thiếu điều kiện cụ thể, ghi nguyên nhân, người gỡ và lần kiểm tiếp theo. |

Khi sửa, nối bug với commit, chạy lại cùng dữ liệu cùng các luồng dùng chung. Giữ lượt Fail và cấp ID mới cho retest. Sau PA5-38, Huy đối chiếu 840 trạng thái mới nhất, tách tổng lượt chạy khỏi số mã ca, thống kê theo UC, mode, lỗi còn mở và rủi ro. Hoàng rà trước 10:00 ngày 07/01. Chỉ kết luận sẵn sàng sau khi đã ghi quyết định PA5-38 và xử lý các lỗi chặn demo.

## Đối chiếu mô hình với bộ ca

Mỗi dòng ứng với mười mã trong CSV. Chọn UC để mở đặc tả gốc.

| UC và tên | Nhóm | Tính năng | Đợt | Người thực hiện |
| --- | --- | --- | --- | --- |
| [UC-010-001](../../requirements/use-cases/010-authentication/UC-010-001-register-with-email.md) · Đăng ký bằng email | 010 | 011 | 1 | Mai Đăng Khoa |
| [UC-010-002](../../requirements/use-cases/010-authentication/UC-010-002-login-with-email.md) · Đăng nhập bằng email | 010 | 011 | 1 | Mai Đăng Khoa |
| [UC-010-003](../../requirements/use-cases/010-authentication/UC-010-003-recover-password.md) · Khôi phục mật khẩu | 010 | 011 | 2 | Mai Đăng Khoa |
| [UC-010-004](../../requirements/use-cases/010-authentication/UC-010-004-login-with-google.md) · Đăng nhập bằng Google | 010 | 012 | 2 | Mai Đăng Khoa |
| [UC-010-005](../../requirements/use-cases/010-authentication/UC-010-005-login-with-facebook.md) · Đăng nhập bằng Facebook | 010 | 012 | 2 | Mai Đăng Khoa |
| [UC-010-006](../../requirements/use-cases/010-authentication/UC-010-006-logout.md) · Đăng xuất | 010 | 013 | 1 | Mai Đăng Khoa |
| [UC-010-007](../../requirements/use-cases/010-authentication/UC-010-007-view-active-sessions.md) · Xem phiên đang hoạt động | 010 | 013 | 1 | Mai Đăng Khoa |
| [UC-010-008](../../requirements/use-cases/010-authentication/UC-010-008-logout-all-devices.md) · Đăng xuất trên mọi thiết bị | 010 | 013 | 1 | Mai Đăng Khoa |
| [UC-010-009](../../requirements/use-cases/010-authentication/UC-010-009-unlink-oauth-provider.md) · Gỡ liên kết đăng nhập bên ngoài | 010 | 012 | 2 | Mai Đăng Khoa |
| [UC-020-001](../../requirements/use-cases/020-home-dashboard/UC-020-001-browse-home-dashboard.md) · Duyệt trang chủ | 020 | 021 | 1 | Nguyễn Thanh Huy |
| [UC-020-002](../../requirements/use-cases/020-home-dashboard/UC-020-002-stream-recommended-music-from-home.md) · Phát gợi ý từ trang chủ | 020 | 022 | 1 | Nguyễn Thanh Huy |
| [UC-020-003](../../requirements/use-cases/020-home-dashboard/UC-020-003-replay-recently-played-music.md) · Phát lại bài đã nghe gần đây | 020 | 023 | 1 | Nguyễn Thanh Huy |
| [UC-020-004](../../requirements/use-cases/020-home-dashboard/UC-020-004-browse-trending-charts.md) · Duyệt bảng xếp hạng | 020 | 024 | 1 | Nguyễn Thanh Huy |
| [UC-020-005](../../requirements/use-cases/020-home-dashboard/UC-020-005-explore-new-album-releases.md) · Khám phá album mới | 020 | 025 | 1 | Nguyễn Thanh Huy |
| [UC-030-001](../../requirements/use-cases/030-search/UC-030-001-metadata-search.md) · Tìm kiếm theo metadata | 030 | 031 | 1 | Nguyễn Khánh Đăng |
| [UC-030-002](../../requirements/use-cases/030-search/UC-030-002-ai-lyrics-search.md) · Tìm bài theo lời bằng AI | 030 | 032 | 2 | Nguyễn Khánh Đăng |
| [UC-030-003](../../requirements/use-cases/030-search/UC-030-003-semantic-vector-search.md) · Tìm nhạc theo ngữ nghĩa | 030 | 033 | 2 | Nguyễn Khánh Đăng |
| [UC-030-004](../../requirements/use-cases/030-search/UC-030-004-manage-local-search-history.md) · Quản lý lịch sử tìm kiếm cục bộ | 030 | 031 | 1 | Nguyễn Khánh Đăng |
| [UC-040-001](../../requirements/use-cases/040-music-player/UC-040-001-control-audio-playback.md) · Điều khiển phát nhạc | 040 | 041 | 1 | Nguyễn Thanh Huy |
| [UC-040-002](../../requirements/use-cases/040-music-player/UC-040-002-adjust-volume-and-mute.md) · Chỉnh âm lượng và tắt tiếng | 040 | 042 | 1 | Nguyễn Thanh Huy |
| [UC-040-003](../../requirements/use-cases/040-music-player/UC-040-003-seek-audio-playback-position.md) · Tua tới vị trí trong bài | 040 | 042 | 1 | Nguyễn Thanh Huy |
| [UC-040-004](../../requirements/use-cases/040-music-player/UC-040-004-toggle-shuffle-and-repeat-modes.md) · Chuyển ngẫu nhiên và lặp lại | 040 | 043 | 1 | Nguyễn Thanh Huy |
| [UC-040-005](../../requirements/use-cases/040-music-player/UC-040-005-view-synchronized-lyrics.md) · Xem lời đồng bộ | 040 | 044 | 2 | Nguyễn Thanh Huy |
| [UC-040-006](../../requirements/use-cases/040-music-player/UC-040-006-toggle-persistent-mini-and-full-player.md) · Chuyển thanh phát và toàn màn hình | 040 | 045 | 1 | Nguyễn Thanh Huy |
| [UC-040-007](../../requirements/use-cases/040-music-player/UC-040-007-share-song.md) · Chia sẻ bài hát | 040 | 046 | 1 | Nguyễn Thanh Huy |
| [UC-040-008](../../requirements/use-cases/040-music-player/UC-040-008-read-track-comments.md) · Đọc bình luận của bài hát | 040 | 046 | 2 | Nguyễn Thanh Huy |
| [UC-040-009](../../requirements/use-cases/040-music-player/UC-040-009-post-track-comment.md) · Đăng bình luận bài hát | 040 | 046 | 2 | Nguyễn Thanh Huy |
| [UC-040-010](../../requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) · Xóa bình luận bài hát | 040 | 046 | 2 | Nguyễn Thanh Huy |
| [UC-050-001](../../requirements/use-cases/050-queue-management/UC-050-001-view-playback-queue.md) · Xem hàng chờ phát | 050 | 051 | 2 | Nguyễn Thanh Huy |
| [UC-050-002](../../requirements/use-cases/050-queue-management/UC-050-002-add-track-to-queue.md) · Thêm bài vào hàng chờ | 050 | 052 | 2 | Nguyễn Thanh Huy |
| [UC-050-003](../../requirements/use-cases/050-queue-management/UC-050-003-play-track-next.md) · Play Next | 050 | 054 | 2 | Nguyễn Thanh Huy |
| [UC-050-004](../../requirements/use-cases/050-queue-management/UC-050-004-reorder-upcoming-queue.md) · Đổi thứ tự bài sắp phát | 050 | 053 | 2 | Nguyễn Thanh Huy |
| [UC-050-005](../../requirements/use-cases/050-queue-management/UC-050-005-remove-track-from-queue.md) · Bỏ một bài khỏi hàng chờ | 050 | 052 | 2 | Nguyễn Thanh Huy |
| [UC-050-006](../../requirements/use-cases/050-queue-management/UC-050-006-clear-upcoming-queue.md) · Dọn phần sắp phát | 050 | 051 | 2 | Nguyễn Thanh Huy |
| [UC-050-007](../../requirements/use-cases/050-queue-management/UC-050-007-save-queue-as-playlist.md) · Lưu hàng chờ thành playlist | 050 | 051 | 2 | Nguyễn Thanh Huy |
| [UC-060-001](../../requirements/use-cases/060-playlist-management/UC-060-001-view-playlists-in-library.md) · Xem playlist trong thư viện | 060 | 061 | 1 | Mai Đăng Khoa |
| [UC-060-002](../../requirements/use-cases/060-playlist-management/UC-060-002-create-playlist.md) · Tạo playlist | 060 | 061 | 1 | Mai Đăng Khoa |
| [UC-060-003](../../requirements/use-cases/060-playlist-management/UC-060-003-view-playlist-details.md) · Xem chi tiết playlist | 060 | 061 | 1 | Mai Đăng Khoa |
| [UC-060-004](../../requirements/use-cases/060-playlist-management/UC-060-004-edit-playlist-metadata.md) · Sửa thông tin playlist | 060 | 061 | 1 | Mai Đăng Khoa |
| [UC-060-005](../../requirements/use-cases/060-playlist-management/UC-060-005-delete-playlist.md) · Xóa playlist | 060 | 061 | 1 | Mai Đăng Khoa |
| [UC-060-006](../../requirements/use-cases/060-playlist-management/UC-060-006-bookmark-public-playlist.md) · Đánh dấu playlist công khai | 060 | 061 | 1 | Mai Đăng Khoa |
| [UC-060-007](../../requirements/use-cases/060-playlist-management/UC-060-007-add-songs-to-playlist.md) · Thêm bài vào playlist | 060 | 062 | 1 | Mai Đăng Khoa |
| [UC-060-008](../../requirements/use-cases/060-playlist-management/UC-060-008-remove-song-from-playlist.md) · Xóa bài khỏi playlist | 060 | 062 | 1 | Mai Đăng Khoa |
| [UC-060-009](../../requirements/use-cases/060-playlist-management/UC-060-009-reorder-songs-in-playlist.md) · Đổi thứ tự bài trong playlist | 060 | 062 | 1 | Mai Đăng Khoa |
| [UC-060-010](../../requirements/use-cases/060-playlist-management/UC-060-010-toggle-like-song.md) · Thích và bỏ thích bài hát | 060 | 062 | 1 | Mai Đăng Khoa |
| [UC-060-011](../../requirements/use-cases/060-playlist-management/UC-060-011-enable-collaboration-on-playlist.md) · Bật hoặc tắt cộng tác playlist | 060 | 065 | 2 | Mai Đăng Khoa |
| [UC-060-012](../../requirements/use-cases/060-playlist-management/UC-060-012-invite-collaborators.md) · Mời cộng tác playlist | 060 | 065 | 2 | Mai Đăng Khoa |
| [UC-060-013](../../requirements/use-cases/060-playlist-management/UC-060-013-manage-collaborators.md) · Quản lý người cộng tác | 060 | 065 | 2 | Mai Đăng Khoa |
| [UC-060-014](../../requirements/use-cases/060-playlist-management/UC-060-014-view-collaborative-playlist-details.md) · Xem playlist cộng tác | 060 | 065 | 2 | Mai Đăng Khoa |
| [UC-060-015](../../requirements/use-cases/060-playlist-management/UC-060-015-play-playlist.md) · Phát playlist | 060 | 063 | 2 | Mai Đăng Khoa |
| [UC-060-016](../../requirements/use-cases/060-playlist-management/UC-060-016-generate-ai-playlist.md) · Tạo playlist bằng AI | 060 | 064 | 2 | Mai Đăng Khoa |
| [UC-070-001](../../requirements/use-cases/070-listening-history/UC-070-001-record-track-play-event.md) · Ghi lượt nghe | 070 | 071 | 1 | Mai Đăng Khoa |
| [UC-070-002](../../requirements/use-cases/070-listening-history/UC-070-002-view-listening-history.md) · Xem lịch sử nghe | 070 | 071 | 1 | Mai Đăng Khoa |
| [UC-070-003](../../requirements/use-cases/070-listening-history/UC-070-003-delete-history-record.md) · Xóa một lượt nghe | 070 | 071 | 2 | Mai Đăng Khoa |
| [UC-070-004](../../requirements/use-cases/070-listening-history/UC-070-004-purge-entire-history.md) · Xóa toàn bộ lịch sử | 070 | 071 | 2 | Mai Đăng Khoa |
| [UC-070-005](../../requirements/use-cases/070-listening-history/UC-070-005-view-duration-analytics.md) · Xem thống kê thời lượng nghe | 070 | 072 | 1 | Mai Đăng Khoa |
| [UC-070-006](../../requirements/use-cases/070-listening-history/UC-070-006-view-top-artists-and-genres.md) · Xem nghệ sĩ và thể loại nghe nhiều | 070 | 073 | 1 | Mai Đăng Khoa |
| [UC-070-007](../../requirements/use-cases/070-listening-history/UC-070-007-purge-expired-history.md) · Dọn lịch sử quá hạn | 070 | 071 | 2 | Mai Đăng Khoa |
| [UC-080-001](../../requirements/use-cases/080-album-interaction/UC-080-001-album-details.md) · Xem chi tiết album | 080 | 081 | 1 | Nguyễn Khánh Đăng |
| [UC-080-002](../../requirements/use-cases/080-album-interaction/UC-080-002-album-tracklist.md) · Phát danh sách bài trong album | 080 | 082 | 2 | Nguyễn Khánh Đăng |
| [UC-080-003](../../requirements/use-cases/080-album-interaction/UC-080-003-save-and-share-album.md) · Lưu và chia sẻ album | 080 | 083 | 2 | Nguyễn Khánh Đăng |
| [UC-090-001](../../requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) · Xem hồ sơ nghệ sĩ công khai | 090 | 091 | 1 | Thái Hoàng |
| [UC-090-002](../../requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) · Theo dõi hoặc bỏ theo dõi nghệ sĩ | 090 | 092 | 1 | Thái Hoàng |
| [UC-090-003](../../requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) · Xem nghệ sĩ đã theo dõi | 090 | 092 | 1 | Thái Hoàng |
| [UC-090-004](../../requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) · Mở trang quản lý Studio | 090 | 093 | 1 | Thái Hoàng |
| [UC-090-005](../../requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) · Tải bài hát lên Studio | 090 | 093 | 2 | Thái Hoàng |
| [UC-090-006](../../requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) · Sửa metadata bài hát của nghệ sĩ | 090 | 093 | 2 | Thái Hoàng |
| [UC-090-007](../../requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) · Ẩn hoặc hiện bài hát trong Studio | 090 | 093 | 2 | Thái Hoàng |
| [UC-090-008](../../requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) · Xóa bài khỏi Studio | 090 | 093 | 2 | Thái Hoàng |
| [UC-100-001](../../requirements/use-cases/100-ai-recommendations/UC-100-001-view-listening-history-analysis.md) · Xem phân tích lịch sử nghe | 100 | 101 | 1 | Lê Công Minh Nhựt |
| [UC-100-002](../../requirements/use-cases/100-ai-recommendations/UC-100-002-receive-personalized-recommendations.md) · Nhận gợi ý theo thói quen nghe | 100 | 102 | 2 | Lê Công Minh Nhựt |
| [UC-100-003](../../requirements/use-cases/100-ai-recommendations/UC-100-003-discover-music-by-mood-and-context.md) · Khám phá nhạc theo mood và bối cảnh | 100 | 103 | 1 | Lê Công Minh Nhựt |
| [UC-110-001](../../requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) · Xem và tìm tài khoản | 110 | 111 | 1 | Thái Hoàng |
| [UC-110-002](../../requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) · Khóa tài khoản | 110 | 111 | 1 | Thái Hoàng |
| [UC-110-003](../../requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) · Mở khóa tài khoản | 110 | 111 | 1 | Thái Hoàng |
| [UC-110-004](../../requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) · Quản lý vai trò người dùng | 110 | 111 | 2 | Thái Hoàng |
| [UC-110-005](../../requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) · Kiểm duyệt bài hát trên nền tảng | 110 | 112 | 2 | Thái Hoàng |
| [UC-110-006](../../requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) · Kiểm duyệt bình luận trên nền tảng | 110 | FR-110-006 | 2 | Thái Hoàng |
| [UC-110-007](../../requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) · Xem chỉ số nền tảng | 110 | 113 | 1 | Thái Hoàng |
| [UC-110-008](../../requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) · Quản lý tính sẵn sàng và reset demo | 110 | FR-110-008 | 2 | Thái Hoàng |
| [UC-120-001](../../requirements/use-cases/120-ai-conversational-agent/UC-120-001-converse-with-ai-music-host.md) · Trò chuyện với AI Host | 120 | 121 | 2 | Lê Công Minh Nhựt |
| [UC-120-002](../../requirements/use-cases/120-ai-conversational-agent/UC-120-002-interpret-music-intent-via-chat.md) · Nhận diện ý định âm nhạc | 120 | 122 | 2 | Lê Công Minh Nhựt |
| [UC-120-003](../../requirements/use-cases/120-ai-conversational-agent/UC-120-003-execute-music-actions-via-conversational-agent.md) · Điều khiển phát nhạc qua AI Host | 120 | 123 | 2 | Lê Công Minh Nhựt |
| [UC-120-004](../../requirements/use-cases/120-ai-conversational-agent/UC-120-004-clear-conversation-history.md) · Xóa lịch sử trò chuyện | 120 | 121 | 1 | Lê Công Minh Nhựt |
