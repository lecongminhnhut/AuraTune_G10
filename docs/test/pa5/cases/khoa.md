# PA5-15 · Xác thực, playlist và lịch sử nghe

Mai Đăng Khoa · Người duyệt Nguyễn Thanh Huy · Bộ ca gồm 32 UC, 320 mã. [Test Plan](../test-plan.md) · Kết quả chạy được ghi tại `docs/test/pa5/results/khoa.md`.

## Cách chạy

Mỗi hàng là một ca độc lập. Tên thao tác là tên ca. Mỗi UC khai báo điều kiện, dữ liệu và nguồn Spec Kit dùng chung phía trên bảng. Khởi tạo lại dữ liệu trước mỗi hàng; dùng đúng biến thể nêu trong thao tác. Ghi SHA, migration, seed, tài khoản/profile, giờ UTC+7 và evidence đã lược thông tin nhạy cảm. Ghi chế độ thực tế khi chạy; chế độ dự kiến không phải kết quả.

- Dùng tài khoản thử tách biệt cho Listener A/B và profile trình duyệt riêng. Dùng danh tính riêng cho lockout. Không ghi mật khẩu, cookie, refresh token hay secret vào tài liệu/evidence.
- Chỉ seed hoặc sửa dữ liệu trong DB thử dùng một lần. Với QA-26, chạy tay bằng Listener A và Listener B trong hai browser profile; xác nhận playlist, bài và session qua UI/API thay vì dựa vào selector/account cũ của automated test.
- Ca OAuth/Gemini cần cấu hình nhà cung cấp được duyệt. Không dùng fixture hoặc fallback thay kết quả live-provider. Ca lịch sử/analytics phải đối chiếu UI/API và chỉ các hàng do ca tạo.
- Trước khi chạy, chờ Huy duyệt bộ theo UC. Ghi Pass/Fail/Bị chặn/Chưa chạy riêng cho từng mã; nối Fail với bug và SHA.

### Fixture KHOA-1 (50 ca, dự kiến chạy 2027-01-01)

Dùng DB disposable theo Test Plan. Listener A, Listener B và Lockout là ba tài khoản khác nhau do `start.mjs` tạo; lấy mật khẩu tạm từ terminal của lần chạy hiện tại, không ghi vào evidence. Mỗi ca khởi tạo lại trạng thái riêng của tài khoản trước khi chạy. Ca đăng ký dùng email mới dạng `khoa-<case-id>@example.test`; không tái dùng email của tài khoản sẵn có. Ca giới hạn phiên dùng tối đa sáu profile/browser riêng. Gọi API qua `/api/v1/auth/*`; không lưu access token, cookie hoặc reset token vào tài liệu.

## Phân bổ

| Nhóm | Wave 1 | Wave 2 | Tổng |
| --- | ---: | ---: | ---: |
| 010 · Authentication | 5 UC / 50 ca | 4 UC / 40 ca | 9 UC / 90 ca |
| 060 · Playlists | 10 UC / 100 ca | 6 UC / 60 ca | 16 UC / 160 ca |
| 070 · Listening History | 4 UC / 40 ca | 3 UC / 30 ca | 7 UC / 70 ca |
| **Tổng** | **19 UC / 190 ca** | **13 UC / 130 ca** | **32 UC / 320 ca** |

## UC-010-001 · Register With Email

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-001-register-with-email.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 011, Test Case 1: đăng ký thành công và lỗi validation. Tách kiểm tra consent, email trùng, password strength và lỗi DB; không lưu account khi fail.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-001-01"></a>`PA5-TC-010-001-01` | Dịch vụ thật | Ở /register nhập email mới khoa-010-001-01@example.test, tên Khoa Case 01, mật khẩu đủ 8 ký tự gồm hoa/thường/số/ký tự đặc biệt và tick đồng ý. Gửi form. | POST /auth/register trả 201; user có role user; phiên trả expires_in 900; GET /auth/me trả đúng email; chỉ có một user cho email này. |
| <a id="pa5-tc-010-001-02"></a>`PA5-TC-010-001-02` | Dịch vụ thật | Ở /register dùng email đã có của Listener A, mật khẩu hợp lệ và tick đồng ý. Gửi một lần. | POST /auth/register trả 400 với “Email đã được sử dụng.”; user A không đổi và không có user hoặc phiên mới. |
| <a id="pa5-tc-010-001-03"></a>`PA5-TC-010-001-03` | Dịch vụ thật | Nhập email `khoa-invalid` cùng mật khẩu hợp lệ và tick đồng ý rồi gửi form. | Form đánh dấu email không hợp lệ; POST /auth/register trả 400 với “Địa chỉ email không hợp lệ.”; không tạo user hoặc phiên. |
| <a id="pa5-tc-010-001-04"></a>`PA5-TC-010-001-04` | Dịch vụ thật | Để trống email, nhập tên và mật khẩu hợp lệ, tick đồng ý rồi gửi form. | Trường email được đánh dấu bắt buộc; không phát hành phiên và không tạo user. |
| <a id="pa5-tc-010-001-05"></a>`PA5-TC-010-001-05` | Dịch vụ thật | Nhập email mới, tick đồng ý và dùng mật khẩu 7 ký tự `Abc123!`. | POST /auth/register trả 400 với thông báo yêu cầu tối thiểu 8 ký tự, chữ hoa, chữ thường, số và ký tự đặc biệt; email không xuất hiện trong users. |
| <a id="pa5-tc-010-001-06"></a>`PA5-TC-010-001-06` | Dịch vụ thật | Nhập email mới, tick đồng ý và dùng mật khẩu đúng 8 ký tự `Abcdef1!`. | POST /auth/register trả 201; user mới có role user; GET /auth/me trả cùng user_id; mật khẩu được lưu dạng hash, không lưu nguyên văn. |
| <a id="pa5-tc-010-001-07"></a>`PA5-TC-010-001-07` | Dịch vụ thật | Nhập email mới và mật khẩu hợp lệ nhưng bỏ chọn ô Điều khoản dịch vụ và Chính sách bảo mật. | POST /auth/register trả 400 với “Bạn cần đồng ý với Điều khoản dịch vụ và Chính sách bảo mật để đăng ký.”; không tạo user hoặc phiên. |
| <a id="pa5-tc-010-001-08"></a>`PA5-TC-010-001-08` | Dịch vụ thật | Đăng ký email mới với display name `Listener A`, trùng tên hiển thị của A nhưng khác email. | POST /auth/register trả 201; user_id mới khác A và giữ đúng display_name `Listener A`; email A vẫn trỏ tới user cũ. |
| <a id="pa5-tc-010-001-09"></a>`PA5-TC-010-001-09` | Fixture | Gửi đồng thời hai POST /auth/register cùng email mới khoa-010-001-09@example.test, cùng mật khẩu hợp lệ và consent=true. | Có đúng một phản hồi 201; phản hồi còn lại báo email đã dùng; DB có đúng một user và tối đa một phiên cho email đó. |
| <a id="pa5-tc-010-001-10"></a>`PA5-TC-010-001-10` | Fallback | Trong DB disposable bật fixture làm lệnh tạo user lỗi, rồi gửi đăng ký hợp lệ với email khoa-010-001-10@example.test. | POST /auth/register trả 500 với “Lỗi hệ thống khi đăng ký.”; không có user/phiên dở dang. Sau khi bỏ fixture, cùng email đăng ký được đúng một lần và trả 201. |

## UC-010-002 · Login With Email

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-002-login-with-email.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 011, Test Case 2–3: login/lockout và role redirect. Bổ sung sai mật khẩu, ranh giới số lần thử, reload phiên và tách trạng thái tài khoản.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-002-01"></a>`PA5-TC-010-002-01` | Dịch vụ thật | Trong profile A vào /login, nhập email và mật khẩu đúng của Listener A, để Remember Me tắt và gửi form. | POST /auth/login trả 200, data.user là A, access token có expires_in 900; cookie refresh được đặt; GET /auth/me bằng token trả đúng user_id A. |
| <a id="pa5-tc-010-002-02"></a>`PA5-TC-010-002-02` | Fixture | Nhập email sai định dạng `listener.a.example.test` và mật khẩu bất kỳ rồi gửi form. | Validation dừng tại ô email trước POST /auth/login; không tạo phiên và không đặt refresh cookie. |
| <a id="pa5-tc-010-002-03"></a>`PA5-TC-010-002-03` | Dịch vụ thật | Dùng email Listener A và mật khẩu sai một lần trên tài khoản vừa reset về 0 lần sai. | POST /auth/login trả 401 với “Mật khẩu không chính xác. Bạn còn 4 lần thử trước khi tài khoản bị khóa.” và remainingAttempts=4; không có token/cookie mới. |
| <a id="pa5-tc-010-002-04"></a>`PA5-TC-010-002-04` | Dịch vụ thật | Dùng email chưa đăng ký `khoa-missing-010-002-04@example.test` và mật khẩu hợp lệ về định dạng. | POST /auth/login trả 401 với “Email hoặc mật khẩu không chính xác.”; không tạo user hoặc phiên và không đặt cookie. |
| <a id="pa5-tc-010-002-05"></a>`PA5-TC-010-002-05` | Fixture | Reset riêng Lockout về failed_login_attempts=0 và lockout_until=NULL. Gửi sai mật khẩu bốn lần, lần lượt kiểm remainingAttempts 4, 3, 2, 1; lần thứ năm gửi sai rồi gửi đúng ngay trong thời gian khóa. Đồng thời đăng nhập Listener B. | Bốn lần đầu trả 401; lần thứ năm trả 423 và thời hạn khóa 15 phút; mật khẩu đúng trong lúc khóa vẫn trả 423; không tạo phiên cho Lockout; Listener B vẫn trả 200. |
| <a id="pa5-tc-010-002-06"></a>`PA5-TC-010-002-06` | Fixture | Trên DB disposable đặt lockout_until của Lockout về thời điểm đã qua ít nhất 1 giây; đăng nhập bằng mật khẩu đúng. | POST /auth/login trả 200; failed_login_attempts trở về 0, lockout_until thành NULL và có đúng một phiên hoạt động mới. |
| <a id="pa5-tc-010-002-07"></a>`PA5-TC-010-002-07` | Dịch vụ thật | Trong profile A bật Remember Me, đăng nhập đúng rồi đóng và mở lại browser profile trước khi cookie hết hạn. | Cookie refresh có HttpOnly và SameSite=Strict; session có remember_me=true, expires_at khoảng 30 ngày; sau mở lại GET /auth/me trả 200 cho A. |
| <a id="pa5-tc-010-002-08"></a>`PA5-TC-010-002-08` | Dịch vụ thật | Đăng nhập A với Remember Me tắt; đọc session vừa tạo và thời hạn cookie, sau đó khởi động lại profile. | Session có remember_me=false, expires_at và inactive_at khoảng 7 ngày; refresh token không vượt thời hạn 7 ngày; sau mở lại trong thời hạn, phiên vẫn là A. |
| <a id="pa5-tc-010-002-09"></a>`PA5-TC-010-002-09` | Dịch vụ thật | Dùng fixture đồng hồ tại lúc access token còn 1 phút; gửi hai POST /auth/refresh đồng thời với cùng refresh cookie cũ, rồi gọi GET /auth/me bằng token trả về. | Các response refresh thành công trong grace period; session vẫn chỉ có một dòng hoạt động, refresh cookie mới hợp lệ và GET /auth/me trả 200 cho A. |
| <a id="pa5-tc-010-002-10"></a>`PA5-TC-010-002-10` | Fixture | Trong DB disposable làm repository đăng nhập trả lỗi kết nối rồi gửi đúng thông tin Listener A. | POST /auth/login trả 500; không phát access token, refresh cookie hay session mới. Khôi phục DB và đăng nhập đúng trả 200. |

## UC-010-003 · Recover Password

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-003-recover-password.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC recovery và đặc tả 011. Tách email không tồn tại, yêu cầu reset hợp lệ, token hết hạn/đã dùng và xác nhận không tiết lộ account.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-003-01"></a>`PA5-TC-010-003-01` | Dịch vụ thật · nhà cung cấp thật | Dùng tài khoản local-auth đã tồn tại và hộp thư thử được duyệt cho chính email đó; tại /forgot-password gửi yêu cầu, mở email nhận được và bấm link /reset-password có token. Đặt mật khẩu mới đủ chuẩn, rồi về /login. | Email reset đến đúng hộp thư của tài khoản có sẵn; link mở form cho đúng account và dùng được một lần. Sau đổi mật khẩu, login mật khẩu mới trả 200; mật khẩu cũ trả 401; session cũ bị thu hồi; không tạo user mới. |
| <a id="pa5-tc-010-003-02"></a>`PA5-TC-010-003-02` | Dịch vụ | Email chưa tồn tại | phản hồi chung, không tiết lộ tài khoản. |
| <a id="pa5-tc-010-003-03"></a>`PA5-TC-010-003-03` | Dịch vụ | Email lỗi định dạng | báo lỗi nhập. |
| <a id="pa5-tc-010-003-04"></a>`PA5-TC-010-003-04` | Fixture | Link vừa phát hành | mở form đặt mật khẩu cho đúng phiên thử. |
| <a id="pa5-tc-010-003-05"></a>`PA5-TC-010-003-05` | Fixture | Link quá hạn | yêu cầu tạo link mới, mật khẩu cũ giữ nguyên. |
| <a id="pa5-tc-010-003-06"></a>`PA5-TC-010-003-06` | Fixture | Dữ liệu link sai trong fixture | từ chối và không đổi mật khẩu. |
| <a id="pa5-tc-010-003-07"></a>`PA5-TC-010-003-07` | Fixture | Dùng lại link đã dùng | từ chối lần thứ hai. |
| <a id="pa5-tc-010-003-08"></a>`PA5-TC-010-003-08` | Dịch vụ | Mật khẩu mới dưới mức quy định hoặc trường xác nhận khác nhau | chỉ ra lỗi. |
| <a id="pa5-tc-010-003-09"></a>`PA5-TC-010-003-09` | Dịch vụ | Đặt mật khẩu hợp lệ | mật khẩu mới đăng nhập được, mật khẩu cũ bị từ chối. |
| <a id="pa5-tc-010-003-10"></a>`PA5-TC-010-003-10` | Fallback | Dịch vụ gửi thư lỗi | có phản hồi theo spec và chưa thay đổi thông tin đăng nhập. |

## UC-010-004 · Login With Google

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-004-login-with-google.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu flow OAuth Google trong UC/spec 012. Kiểm callback thành công, cancel/deny, account đã liên kết, provider outage và session/readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-004-01"></a>`PA5-TC-010-004-01` | Dịch vụ thật · nhà cung cấp thật | Dùng tài khoản Google thử chưa liên kết | hoàn tất luồng và vào đúng danh tính. |
| <a id="pa5-tc-010-004-02"></a>`PA5-TC-010-004-02` | Dịch vụ thật · nhà cung cấp thật | Dùng Google thử đã liên kết | nhận tài khoản AuraTune hiện có, không tạo bản trùng. |
| <a id="pa5-tc-010-004-03"></a>`PA5-TC-010-004-03` | Dịch vụ thật · nhà cung cấp thật | Hủy popup consent | về màn hình đăng nhập, chưa tạo phiên. |
| <a id="pa5-tc-010-004-04"></a>`PA5-TC-010-004-04` | Dịch vụ thật · nhà cung cấp thật | Từ chối cấp quyền | có trạng thái thất bại và vẫn ở phiên khách. |
| <a id="pa5-tc-010-004-05"></a>`PA5-TC-010-004-05` | Fixture | Email trùng tài khoản đăng nhập cục bộ | áp dụng luồng xác minh/liên kết đã duyệt. |
| <a id="pa5-tc-010-004-06"></a>`PA5-TC-010-004-06` | Fixture | Email trùng tài khoản Facebook | đúng hành vi đối chiếu danh tính, không gộp tự động. |
| <a id="pa5-tc-010-004-07"></a>`PA5-TC-010-004-07` | Fixture | Thiếu email xác minh trong phản hồi mẫu | áp dụng quy tắc từ chối hoặc xác minh theo spec. |
| <a id="pa5-tc-010-004-08"></a>`PA5-TC-010-004-08` | Fixture | Phiên trao đổi mẫu hết thời gian | hiện lỗi và yêu cầu thử lại. |
| <a id="pa5-tc-010-004-09"></a>`PA5-TC-010-004-09` | Fallback | Google không trả lời | có thông báo đúng, không phát hành phiên. |
| <a id="pa5-tc-010-004-10"></a>`PA5-TC-010-004-10` | Dịch vụ thật · nhà cung cấp thật | Đăng nhập xong rồi reload và mở thư viện | đúng vai trò và phiên đã xác thực. |

## UC-010-005 · Login With Facebook

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-005-login-with-facebook.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu flow OAuth Facebook trong UC/spec 012. Kiểm callback thành công, cancel/deny, account đã liên kết, provider outage và session/readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-005-01"></a>`PA5-TC-010-005-01` | Dịch vụ thật · nhà cung cấp thật | Dùng Facebook identity đã được link trước cho account A; chọn Continue with Facebook. | Provider exchange trả 200 và GET /auth/me trả đúng user_id A; không tạo account thứ hai. |
| <a id="pa5-tc-010-005-02"></a>`PA5-TC-010-005-02` | Dịch vụ thật · nhà cung cấp thật | Đang đăng nhập A, link Facebook identity X trong Account Settings; logout rồi login bằng X. | Link lưu đúng provider subject X; login mở đúng user_id A và chỉ tạo session mới cho A. |
| <a id="pa5-tc-010-005-03"></a>`PA5-TC-010-005-03` | Dịch vụ thật · nhà cung cấp thật | Hủy hộp thoại consent | giữ phiên khách. |
| <a id="pa5-tc-010-005-04"></a>`PA5-TC-010-005-04` | Dịch vụ thật · nhà cung cấp thật | Từ chối quyền email | thực hiện đúng bước xác minh được duyệt, chưa vào nhầm tài khoản. |
| <a id="pa5-tc-010-005-05"></a>`PA5-TC-010-005-05` | Fixture | Tạo provider Facebook chưa link với email trùng account A; thử login từ trang khách, rồi xác thực A và link chủ động. | Lần khách không phát hành session cho A hoặc link provider; chỉ sau xác thực A mới được link, và lần login kế tiếp trả đúng A. |
| <a id="pa5-tc-010-005-06"></a>`PA5-TC-010-005-06` | Fixture | Email trùng tài khoản Google | thông báo đúng và giữ riêng các tài khoản cho đến khi xác minh. |
| <a id="pa5-tc-010-005-07"></a>`PA5-TC-010-005-07` | Fixture | Phản hồi mẫu không có email hoặc email chưa xác minh | xử lý theo quy tắc 012. |
| <a id="pa5-tc-010-005-08"></a>`PA5-TC-010-005-08` | Fallback | Facebook API trả lỗi | thấy thông báo và giữ trạng thái đăng nhập phù hợp. |
| <a id="pa5-tc-010-005-09"></a>`PA5-TC-010-005-09` | Fixture | Lượt trao đổi đã hết hạn | yêu cầu thử lại, không phát hành phiên thiếu. |
| <a id="pa5-tc-010-005-10"></a>`PA5-TC-010-005-10` | Dịch vụ thật · nhà cung cấp thật | Reload sau khi đăng nhập | vào được chức năng cần phiên và có đúng vai trò. |

## UC-010-006 · Logout

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-006-logout.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC logout và session quickstart 013. Kiểm thu hồi session, xóa profile/private queue phía client, reload/back navigation và không lộ dữ liệu user cũ.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-006-01"></a>`PA5-TC-010-006-01` | Dịch vụ thật | Trong profile A bấm Đăng xuất; sau đó kiểm tra URL/toast, cookie refresh và gọi GET /api/v1/auth/me bằng access token cũ. | Giao diện về /login với “Bạn đã đăng xuất thành công.”; cookie auratune_refresh_token bị xóa; token cũ trả 401 và session bị thu hồi. |
| <a id="pa5-tc-010-006-02"></a>`PA5-TC-010-006-02` | Dịch vụ thật | Sau khi logout A, mở trực tiếp trang thư viện và gọi API lịch sử bằng access token cũ. | Trang yêu cầu đăng nhập; request được bảo vệ trả 401 và không trả dữ liệu thư viện/lịch sử của A. |
| <a id="pa5-tc-010-006-03"></a>`PA5-TC-010-006-03` | Dịch vụ thật | Logout A thành công rồi reload /login và mở lại cùng profile. | Không có refresh cookie để khôi phục phiên; GET /auth/me với token cũ trả 401; UI ở trạng thái khách. |
| <a id="pa5-tc-010-006-04"></a>`PA5-TC-010-006-04` | Dịch vụ thật | Đăng nhập A trên hai profile riêng. Logout profile 1, rồi kiểm tra cả hai access token và danh sách phiên. | Session của profile 1 bị thu hồi và token đó trả 401; profile 2 vẫn trả 200 cho A và còn đúng một phiên hoạt động. |
| <a id="pa5-tc-010-006-05"></a>`PA5-TC-010-006-05` | Dịch vụ thật | Logout A trong profile rồi đăng nhập Listener B bằng cùng profile; mở thư viện và gọi GET /auth/me. | GET /auth/me chỉ trả user_id/email của B; không hiển thị playlist hoặc lịch sử riêng của A trong state/UI của B. |
| <a id="pa5-tc-010-006-06"></a>`PA5-TC-010-006-06` | Dịch vụ thật | Trong profile A gửi hai thao tác logout liên tiếp, kể cả lần thứ hai sau khi response đầu đã hoàn tất. | Cả hai thao tác kết thúc ở trạng thái khách; refresh cookie không còn và không có phiên A nào mới được tạo. |
| <a id="pa5-tc-010-006-07"></a>`PA5-TC-010-006-07` | Fixture | Trong DB disposable đặt expires_at của session A còn 30 giây; logout trước thời điểm đó. | POST /auth/logout trả 200, session bị đánh dấu revoked và cookie bị xóa; token cũ bị từ chối dù access token chưa hết hạn. |
| <a id="pa5-tc-010-006-08"></a>`PA5-TC-010-006-08` | Fallback | Fixture làm POST /auth/logout timeout sau 5 giây; quan sát UI, rồi khôi phục dịch vụ và kiểm tra session bằng token cũ. | UI xóa state cục bộ và về /login; evidence ghi rõ server-side revoke chưa xác nhận khi timeout. Sau khôi phục, token cũ phải trả 401 theo yêu cầu UC; nếu còn 200 thì ghi Fail, không ghi nhận đã thu hồi. |
| <a id="pa5-tc-010-006-09"></a>`PA5-TC-010-006-09` | Dịch vụ thật | A mở playlist riêng và phát một bài, sau đó logout; thử mở lại playlist riêng bằng profile đó. | Phiên A bị xóa khỏi UI và API playlist riêng trả 401; không còn dữ liệu playlist riêng trong profile khách. |
| <a id="pa5-tc-010-006-10"></a>`PA5-TC-010-006-10` | Dịch vụ thật | Logout A, đăng nhập lại bằng đúng tài khoản A và đọc session mới. | Login trả 200; session_id mới khác session đã thu hồi; GET /auth/me bằng token mới trả đúng A. |

## UC-010-007 · View Active Sessions

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-007-view-active-sessions.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC active sessions và session quickstart 013. Kiểm list của owner, thiết bị/phiên hiện tại, revoke một phiên, trạng thái stale và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-007-01"></a>`PA5-TC-010-007-01` | Dịch vụ thật | Đăng nhập A ở hai browser profile có user-agent khác nhau; từ profile 1 gọi GET /api/v1/auth/sessions. | Trả 200 với đúng hai session_id, device_info khớp hai profile, đúng một is_current=true; response không chứa refresh token. |
| <a id="pa5-tc-010-007-02"></a>`PA5-TC-010-007-02` | Dịch vụ thật | Đăng nhập A một lần và gọi GET /api/v1/auth/sessions bằng access token của lần đó. | Trả 200 với một phần tử; phần tử có is_current=true và session_id khớp claim session_id của token. |
| <a id="pa5-tc-010-007-03"></a>`PA5-TC-010-007-03` | Dịch vụ thật | Tạo trạng thái A chỉ có một phiên hoạt động rồi mở danh sách phiên bằng API. | GET /auth/sessions trả 200 và data có đúng một phiên hiện tại; không có phiên giả hoặc dữ liệu từ account khác. |
| <a id="pa5-tc-010-007-04"></a>`PA5-TC-010-007-04` | Dịch vụ thật | Giữ profile 1 của A mở; đăng nhập A ở profile 2 rồi gọi GET /auth/sessions lại từ profile 1. | Response có thêm session_id của profile 2, hai ID khác nhau và chỉ session profile 1 được đánh dấu is_current. |
| <a id="pa5-tc-010-007-05"></a>`PA5-TC-010-007-05` | Dịch vụ thật | Với hai phiên A, logout profile 2 rồi reload GET /auth/sessions từ profile 1. | Danh sách chỉ còn session profile 1; session đã logout không còn được trả về là active. |
| <a id="pa5-tc-010-007-06"></a>`PA5-TC-010-007-06` | Fixture | Trong DB disposable tạo một session A có expires_at đã qua và một session còn hạn; gọi GET /auth/sessions bằng phiên còn hạn. | Trả 200 và chỉ có session chưa hết hạn; session cũ không xuất hiện trong data. |
| <a id="pa5-tc-010-007-07"></a>`PA5-TC-010-007-07` | Dịch vụ thật | Tạo phiên cho A và B, lần lượt gọi GET /auth/sessions bằng token của từng người. | Mỗi response chỉ chứa session có user_id tương ứng; không có session_id hoặc device_info của tài khoản kia. |
| <a id="pa5-tc-010-007-08"></a>`PA5-TC-010-007-08` | Dịch vụ thật | Không đăng nhập, gọi GET /api/v1/auth/sessions không có bearer token. | Trả 401; response không có data session. |
| <a id="pa5-tc-010-007-09"></a>`PA5-TC-010-007-09` | Fallback | Fixture làm truy vấn danh sách session lỗi rồi gọi GET /auth/sessions; khôi phục truy vấn và thử lại. | Lần đầu trả 500 với “Lỗi truy xuất danh sách phiên.”; lần sau trả 200 với danh sách đúng; không hiển thị danh sách cũ như thể mới tải thành công. |
| <a id="pa5-tc-010-007-10"></a>`PA5-TC-010-007-10` | Dịch vụ thật | Tạo năm phiên A lần lượt, rồi đăng nhập lần thứ sáu bằng profile mới; gọi GET /auth/sessions và thử token của phiên lâu đời nhất. | API trả tối đa năm phiên; phiên cũ nhất bị thu hồi khi tạo phiên thứ sáu và token cũ nhất trả 401. |

## UC-010-008 · Logout All Devices

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-008-logout-all-devices.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC logout-all và session quickstart 013. Kiểm revoke mọi phiên, access token cũ, phiên mới sau login và readback danh sách session.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-008-01"></a>`PA5-TC-010-008-01` | Dịch vụ thật | Tạo ba phiên A ở ba profile; từ profile hiện tại chọn Đăng xuất trên mọi thiết bị và xác nhận. | POST /auth/logout-all trả 200 với revoked_count=3; cookie hiện tại bị xóa; access token của cả ba profile trả 401. Không tạo session mới. |
| <a id="pa5-tc-010-008-02"></a>`PA5-TC-010-008-02` | Dịch vụ thật | Mở hộp thoại Đăng xuất trên mọi thiết bị khi A có hai phiên, sau đó chọn Hủy. | Không gửi POST /auth/logout-all; cả hai session vẫn xuất hiện trong GET /auth/sessions và hai token vẫn dùng được. |
| <a id="pa5-tc-010-008-03"></a>`PA5-TC-010-008-03` | Dịch vụ thật | A chỉ có một phiên; xác nhận Đăng xuất trên mọi thiết bị. | POST /auth/logout-all trả 200 với revoked_count=1; giao diện về /login và token hiện tại trả 401. |
| <a id="pa5-tc-010-008-04"></a>`PA5-TC-010-008-04` | Dịch vụ thật | A có hai phiên; xác nhận logout-all rồi từ profile thứ hai mở route/API cần xác thực. | Token profile thứ hai trả 401; không thể mở playlist riêng hoặc GET /auth/me sau khi logout-all. |
| <a id="pa5-tc-010-008-05"></a>`PA5-TC-010-008-05` | Dịch vụ thật | Sau khi logout-all A thành công, đăng nhập lại bằng mật khẩu đúng trong một profile. | Login trả 200 và tạo session_id mới; session cũ vẫn bị thu hồi, token cũ không dùng lại được. |
| <a id="pa5-tc-010-008-06"></a>`PA5-TC-010-008-06` | Dịch vụ thật | Tạo phiên cho A và B; gọi logout-all bằng access token của A rồi kiểm tra B. | Mọi phiên A bị thu hồi; session và GET /auth/me của B vẫn hoạt động bình thường. |
| <a id="pa5-tc-010-008-07"></a>`PA5-TC-010-008-07` | Fixture | Tạo một session A đã hết hạn và hai session còn hạn; xác nhận logout-all từ một session còn hạn. | Response trả 200 với revoked_count=2; hai session còn hạn bị thu hồi; session hết hạn không được tính là active. |
| <a id="pa5-tc-010-008-08"></a>`PA5-TC-010-008-08` | Fixture | Tạo hai session A và gửi hai POST /auth/logout-all đồng thời trước khi token bị thu hồi. | Không response nào báo tạo phiên; sau khi các request hoàn tất không còn session A active; ghi revoked_count thực tế của từng response. |
| <a id="pa5-tc-010-008-09"></a>`PA5-TC-010-008-09` | Fallback | Fixture làm một lần cập nhật session trong logout-all lỗi; kiểm tra response và từng session, sau đó bỏ lỗi và gửi lại từ phiên còn hiệu lực. | Lần lỗi không trả thành công; ghi trạng thái từng session. Sau lần retry trả 200, mọi session A còn hiệu lực đều bị thu hồi và token cũ trả 401. |
| <a id="pa5-tc-010-008-10"></a>`PA5-TC-010-008-10` | Dịch vụ thật | Sau khi logout-all, từ mỗi profile cũ thử refresh bằng cookie cũ và reload trang. | POST /auth/refresh trả 401, cookie được xóa, không profile nào khôi phục được A; đăng nhập lại là cách duy nhất tạo phiên mới. |

## UC-010-009 · Unlink Oauth Provider

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-009-unlink-oauth-provider.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC unlink provider với quy tắc account-link trong spec 012. Kiểm provider linked/unlinked, phương thức đăng nhập còn lại, unauthorized và lỗi persistence.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-009-01"></a>`PA5-TC-010-009-01` | Dịch vụ thật · nhà cung cấp thật | Có mật khẩu hợp lệ và Google liên kết | gỡ Google, kiểm lưu và còn đăng nhập được bằng mật khẩu. |
| <a id="pa5-tc-010-009-02"></a>`PA5-TC-010-009-02` | Dịch vụ thật · nhà cung cấp thật | Có phương thức khác và Facebook liên kết | gỡ Facebook rồi reload, kiểm còn đúng phương thức. |
| <a id="pa5-tc-010-009-03"></a>`PA5-TC-010-009-03` | Dịch vụ | Tài khoản chỉ còn một cách đăng nhập | từ chối gỡ. |
| <a id="pa5-tc-010-009-04"></a>`PA5-TC-010-009-04` | Dịch vụ | Hủy xác nhận nếu giao diện có bước xác nhận | liên kết còn nguyên. |
| <a id="pa5-tc-010-009-05"></a>`PA5-TC-010-009-05` | Dịch vụ | Hai tài khoản độc lập | thao tác ở tài khoản A không đổi phương thức của B. |
| <a id="pa5-tc-010-009-06"></a>`PA5-TC-010-009-06` | Fixture | Phương thức đã được gỡ ở một cửa sổ khác | làm mới và thấy đúng trạng thái. |
| <a id="pa5-tc-010-009-07"></a>`PA5-TC-010-009-07` | Dịch vụ thật · nhà cung cấp thật | A còn local password, gỡ Google đã link, rồi thử Continue with Google trước khi link lại. | OAuth chưa link bị từ chối hoặc yêu cầu dùng phương thức còn lại; không tự ghép theo email, không tạo session cho account cũ. Local password vẫn vào A; link Google lại sau xác thực thì Google login vào đúng A. |
| <a id="pa5-tc-010-009-08"></a>`PA5-TC-010-009-08` | Dịch vụ | Phiên khách hoặc đã hết hạn | yêu cầu đăng nhập trước khi sửa. |
| <a id="pa5-tc-010-009-09"></a>`PA5-TC-010-009-09` | Fallback | Ghi DB lỗi | cảnh báo, reload thấy phương thức cũ vẫn còn. |
| <a id="pa5-tc-010-009-10"></a>`PA5-TC-010-009-10` | Dịch vụ thật · nhà cung cấp thật | Liên kết lại bằng tài khoản đã xác minh | đọc lại đúng danh tính và hoạt động theo spec. |

## UC-060-001 · View Playlists In Library

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-001-view-playlists-in-library.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061 và UC library list: danh sách owner, rỗng, phân trang/refresh nếu có, private/public state và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-001-01"></a>`PA5-TC-060-001-01` | Dịch vụ | Mở thư viện với A có playlist riêng tự tạo | đúng danh sách và chủ sở hữu. |
| <a id="pa5-tc-060-001-02"></a>`PA5-TC-060-001-02` | Dịch vụ | A đã đánh dấu playlist công khai của người khác | thấy mục phù hợp trong thư viện. |
| <a id="pa5-tc-060-001-03"></a>`PA5-TC-060-001-03` | Dịch vụ | A được chia sẻ playlist cộng tác | các mục có quyền hiện theo spec. |
| <a id="pa5-tc-060-001-04"></a>`PA5-TC-060-001-04` | Dịch vụ | Dùng bộ lọc playlist trong Library | danh sách gồm đúng loại mục. |
| <a id="pa5-tc-060-001-05"></a>`PA5-TC-060-001-05` | Dịch vụ | Tài khoản mới chưa có playlist | hiện trạng thái thư viện rỗng. |
| <a id="pa5-tc-060-001-06"></a>`PA5-TC-060-001-06` | Dịch vụ | Tạo playlist rồi quay lại thư viện | mục mới xuất hiện một lần. |
| <a id="pa5-tc-060-001-07"></a>`PA5-TC-060-001-07` | Dịch vụ | Mở playlist từ thư viện rồi quay về | đúng ID và danh sách. |
| <a id="pa5-tc-060-001-08"></a>`PA5-TC-060-001-08` | Dịch vụ | Đổi từ A sang B | không thấy dữ liệu riêng của A. |
| <a id="pa5-tc-060-001-09"></a>`PA5-TC-060-001-09` | Fixture | Có mục đã bị xóa/hạn chế trong dữ liệu mẫu | trả trạng thái theo quy tắc hiển thị. |
| <a id="pa5-tc-060-001-10"></a>`PA5-TC-060-001-10` | Fallback | API thư viện lỗi | có thông báo và lần thử lại đọc đúng dữ liệu. |

## UC-060-002 · Create Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-002-create-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, create flow: title/description, giới hạn 80/300, private default, cover, validation, retry và readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-002-01"></a>`PA5-TC-060-002-01` | Dịch vụ | Tạo playlist có tên hợp lệ | lưu một playlist đúng chủ và xuất hiện ở thư viện. |
| <a id="pa5-tc-060-002-02"></a>`PA5-TC-060-002-02` | Dịch vụ | Nhập thêm mô tả hoặc các trường tùy chọn được hỗ trợ | đọc lại giá trị chính xác. |
| <a id="pa5-tc-060-002-03"></a>`PA5-TC-060-002-03` | Dịch vụ | Mở hộp thoại và hủy | không có playlist mới. |
| <a id="pa5-tc-060-002-04"></a>`PA5-TC-060-002-04` | Dịch vụ | Bỏ trống tên bắt buộc | báo ngay tại form. |
| <a id="pa5-tc-060-002-05"></a>`PA5-TC-060-002-05` | Dịch vụ | Dùng tên toàn khoảng trắng | xử lý theo validate sau khi trim. |
| <a id="pa5-tc-060-002-06"></a>`PA5-TC-060-002-06` | Dịch vụ | Tên đúng mốc tối đa | chấp nhận theo 061. |
| <a id="pa5-tc-060-002-07"></a>`PA5-TC-060-002-07` | Dịch vụ | Tên vượt mốc tối đa | ngăn thao tác hoặc báo lỗi theo 061. |
| <a id="pa5-tc-060-002-08"></a>`PA5-TC-060-002-08` | Dịch vụ | Kiểm chế độ hiển thị lúc mới tạo | đúng mặc định và quyền truy cập. |
| <a id="pa5-tc-060-002-09"></a>`PA5-TC-060-002-09` | Fixture | Gửi lại cùng ý định sau khi mất phản hồi | đọc lại một playlist theo hợp đồng lưu. |
| <a id="pa5-tc-060-002-10"></a>`PA5-TC-060-002-10` | Fallback | Lỗi khi tạo trên DB thử | hiện lỗi và chưa có bản ghi dở dang. |

## UC-060-003 · View Playlist Details

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-003-view-playlist-details.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, detail/visibility flows: public, owner-private, unrelated listener, missing playlist và metadata/count readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-003-01"></a>`PA5-TC-060-003-01` | Dịch vụ | Chủ mở playlist riêng | đúng metadata và thứ tự bài. |
| <a id="pa5-tc-060-003-02"></a>`PA5-TC-060-003-02` | Dịch vụ | Người được cộng tác mở playlist | đúng trạng thái và quyền hiện hành. |
| <a id="pa5-tc-060-003-03"></a>`PA5-TC-060-003-03` | Dịch vụ | Khách mở playlist công khai qua link | thấy dữ liệu công khai. |
| <a id="pa5-tc-060-003-04"></a>`PA5-TC-060-003-04` | Dịch vụ | Tài khoản ngoài chia sẻ mở playlist riêng | bị từ chối và không lộ bài trong playlist. |
| <a id="pa5-tc-060-003-05"></a>`PA5-TC-060-003-05` | Dịch vụ | Mở playlist trống | có trạng thái trống, hiểu cách tiếp tục. |
| <a id="pa5-tc-060-003-06"></a>`PA5-TC-060-003-06` | Fixture | Mở playlist có bài catalog đã hạn chế | xử lý hiển thị đúng chính sách. |
| <a id="pa5-tc-060-003-07"></a>`PA5-TC-060-003-07` | Dịch vụ | Mở link đã bị xóa | báo playlist không tồn tại. |
| <a id="pa5-tc-060-003-08"></a>`PA5-TC-060-003-08` | Dịch vụ | Đổi từ playlist A sang B nhanh | trang hiển thị metadata và thứ tự của B. |
| <a id="pa5-tc-060-003-09"></a>`PA5-TC-060-003-09` | Dịch vụ | Tải lại sau khi chủ đổi metadata hoặc thứ tự | dữ liệu mới đọc lại đúng. |
| <a id="pa5-tc-060-003-10"></a>`PA5-TC-060-003-10` | Fallback | Dịch vụ chi tiết bị lỗi | báo lỗi và có đường thử lại. |

## UC-060-004 · Edit Playlist Metadata

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-004-edit-playlist-metadata.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, edit metadata: owner update, boundary/invalid values, non-owner denial, conflict và persistence sau reload.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-004-01"></a>`PA5-TC-060-004-01` | Dịch vụ | Chủ đổi tên | danh sách và trang chi tiết đọc lại tên mới. |
| <a id="pa5-tc-060-004-02"></a>`PA5-TC-060-004-02` | Dịch vụ | Chủ sửa mô tả | đúng giá trị sau khi reload. |
| <a id="pa5-tc-060-004-03"></a>`PA5-TC-060-004-03` | Dịch vụ | Đổi công khai sang riêng | khách không còn thấy theo chính sách. |
| <a id="pa5-tc-060-004-04"></a>`PA5-TC-060-004-04` | Dịch vụ | Đổi riêng sang công khai | khách truy cập được bằng link hợp lệ. |
| <a id="pa5-tc-060-004-05"></a>`PA5-TC-060-004-05` | Dịch vụ | Cộng tác viên thử sửa thông tin chủ sở hữu | kiểm giới hạn quyền 065/061. |
| <a id="pa5-tc-060-004-06"></a>`PA5-TC-060-004-06` | Dịch vụ | Dùng tên trống hoặc toàn khoảng trắng | có báo lỗi. |
| <a id="pa5-tc-060-004-07"></a>`PA5-TC-060-004-07` | Dịch vụ | Thử đúng giới hạn độ dài | lưu được. |
| <a id="pa5-tc-060-004-08"></a>`PA5-TC-060-004-08` | Dịch vụ | Vượt giới hạn được đặc tả | giữ thông tin cũ và báo lỗi. |
| <a id="pa5-tc-060-004-09"></a>`PA5-TC-060-004-09` | Dịch vụ | Hủy trước lưu | metadata đã lưu không đổi. |
| <a id="pa5-tc-060-004-10"></a>`PA5-TC-060-004-10` | Fallback | Dịch vụ lưu lỗi | báo thực tế và so lại giá trị cũ. |

## UC-060-005 · Delete Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-005-delete-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, delete flow: confirm/cancel, owner permission, deleted resource readback và không xóa nhầm playlist khác.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-005-01"></a>`PA5-TC-060-005-01` | Dịch vụ | Chủ xác nhận xóa playlist riêng dùng thử | biến mất khỏi thư viện và link trả không tồn tại. |
| <a id="pa5-tc-060-005-02"></a>`PA5-TC-060-005-02` | Dịch vụ | Hủy xác nhận | playlist vẫn có cùng ID và bài. |
| <a id="pa5-tc-060-005-03"></a>`PA5-TC-060-005-03` | Dịch vụ | Cộng tác viên thử xóa playlist không thuộc mình | bị từ chối. |
| <a id="pa5-tc-060-005-04"></a>`PA5-TC-060-005-04` | Dịch vụ | Listener khác thử xóa playlist công khai | không đổi trạng thái. |
| <a id="pa5-tc-060-005-05"></a>`PA5-TC-060-005-05` | Dịch vụ | Khách vào thao tác xóa | yêu cầu đăng nhập. |
| <a id="pa5-tc-060-005-06"></a>`PA5-TC-060-005-06` | Dịch vụ | Xóa playlist trống | áp dụng cùng xác nhận và kết quả. |
| <a id="pa5-tc-060-005-07"></a>`PA5-TC-060-005-07` | Dịch vụ | Xóa playlist có bài | bài gốc vẫn xuất hiện trong catalog. |
| <a id="pa5-tc-060-005-08"></a>`PA5-TC-060-005-08` | Fixture | Playlist đã bị xóa ở cửa sổ khác | xử lý thiếu mục ổn định. |
| <a id="pa5-tc-060-005-09"></a>`PA5-TC-060-005-09` | Fixture | Sau xóa, mở link đã chia sẻ bằng phiên khác | không khôi phục được playlist. |
| <a id="pa5-tc-060-005-10"></a>`PA5-TC-060-005-10` | Fallback | Dịch vụ lưu lỗi | vẫn đọc được playlist và không báo đã xóa. |

## UC-060-006 · Bookmark Public Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-006-bookmark-public-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, bookmark public playlist: public/private boundary, repeat save, remove bookmark, library readback và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-006-01"></a>`PA5-TC-060-006-01` | Dịch vụ | A đánh dấu playlist công khai của B | xuất hiện trong thư viện của A với đúng ID. |
| <a id="pa5-tc-060-006-02"></a>`PA5-TC-060-006-02` | Dịch vụ | Gỡ đánh dấu | mất khỏi thư viện của A, playlist gốc còn. |
| <a id="pa5-tc-060-006-03"></a>`PA5-TC-060-006-03` | Dịch vụ | Reload sau đánh dấu | trạng thái được giữ. |
| <a id="pa5-tc-060-006-04"></a>`PA5-TC-060-006-04` | Dịch vụ | Thử lặp bấm lưu cùng mục | dữ liệu không có bản trùng. |
| <a id="pa5-tc-060-006-05"></a>`PA5-TC-060-006-05` | Dịch vụ | Khách thử lưu công khai | yêu cầu đăng nhập trước khi lưu. |
| <a id="pa5-tc-060-006-06"></a>`PA5-TC-060-006-06` | Fixture | Playlist đã chuyển riêng trước lúc đánh dấu | quyền kiểm tra lại. |
| <a id="pa5-tc-060-006-07"></a>`PA5-TC-060-006-07` | Fixture | Playlist bị xóa sau khi đã đánh dấu | trạng thái link và thư viện theo spec. |
| <a id="pa5-tc-060-006-08"></a>`PA5-TC-060-006-08` | Dịch vụ | A và người nghe khác đánh dấu cùng playlist | mỗi tài khoản có trạng thái riêng. |
| <a id="pa5-tc-060-006-09"></a>`PA5-TC-060-006-09` | Dịch vụ | Thử đánh dấu playlist do chính mình sở hữu | phản hồi theo quy tắc của thư viện. |
| <a id="pa5-tc-060-006-10"></a>`PA5-TC-060-006-10` | Fallback | Lỗi tạo hoặc gỡ bookmark | UI giữ/khôi phục đúng trạng thái đọc lại từ API. |

## UC-060-007 · Add Songs To Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-007-add-songs-to-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, add-song flows: playable item, duplicate, unavailable item, permission, totals/duration, two-session edit và persisted order.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-007-01"></a>`PA5-TC-060-007-01` | Dịch vụ | Chủ chọn bài từ form thêm | đúng bài được lưu vào playlist. |
| <a id="pa5-tc-060-007-02"></a>`PA5-TC-060-007-02` | Dịch vụ | Chủ dùng menu bài hát | chọn đúng playlist đích và đọc lại ID. |
| <a id="pa5-tc-060-007-03"></a>`PA5-TC-060-007-03` | Dịch vụ | Thêm vài bài đã chọn | số bài và thứ tự khớp theo 062. |
| <a id="pa5-tc-060-007-04"></a>`PA5-TC-060-007-04` | Dịch vụ | Thêm bài đang có | báo trùng và không tạo bản ghi lặp. |
| <a id="pa5-tc-060-007-05"></a>`PA5-TC-060-007-05` | Dịch vụ | Cộng tác viên hợp lệ thêm bài | A tải lại thấy đúng thay đổi. |
| <a id="pa5-tc-060-007-06"></a>`PA5-TC-060-007-06` | Dịch vụ | Người không có quyền thử thêm | playlist giữ nguyên. |
| <a id="pa5-tc-060-007-07"></a>`PA5-TC-060-007-07` | Fixture | Bài vừa bị hạn chế/không tồn tại | thao tác phản hồi đúng và không thêm mục sai. |
| <a id="pa5-tc-060-007-08"></a>`PA5-TC-060-007-08` | Dịch vụ | Chọn sai hoặc hủy chọn playlist | không phát sinh cập nhật. |
| <a id="pa5-tc-060-007-09"></a>`PA5-TC-060-007-09` | Fixture | Hai thao tác thêm gần nhau trên môi trường thử | thứ tự và số bản ghi nhất quán. |
| <a id="pa5-tc-060-007-10"></a>`PA5-TC-060-007-10` | Fallback | Lỗi lúc lưu | UI có phản hồi và đọc lại theo trạng thái backend. |

## UC-060-008 · Remove Song From Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-008-remove-song-from-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, remove-song flows: present/missing item, owner/editor, denied write, derived count/duration and readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-008-01"></a>`PA5-TC-060-008-01` | Dịch vụ | Chủ xóa bài ở giữa | đúng một ID biến mất, thứ tự còn lại giữ đúng. |
| <a id="pa5-tc-060-008-02"></a>`PA5-TC-060-008-02` | Dịch vụ | Xóa bài cuối | playlist còn tồn tại và báo trống. |
| <a id="pa5-tc-060-008-03"></a>`PA5-TC-060-008-03` | Dịch vụ | Cộng tác viên được cấp quyền xóa | chủ mở lại thấy thay đổi đúng. |
| <a id="pa5-tc-060-008-04"></a>`PA5-TC-060-008-04` | Dịch vụ | Người ngoài thử xóa bài | yêu cầu bị từ chối. |
| <a id="pa5-tc-060-008-05"></a>`PA5-TC-060-008-05` | Dịch vụ | Tải lại sau xóa | bài đã xóa không trở lại. |
| <a id="pa5-tc-060-008-06"></a>`PA5-TC-060-008-06` | Fixture | Bài vừa được xóa ở cửa sổ khác | xử lý trạng thái đã mất. |
| <a id="pa5-tc-060-008-07"></a>`PA5-TC-060-008-07` | Dịch vụ | Xóa bài khỏi một playlist | bài vẫn có trong catalog và playlist khác. |
| <a id="pa5-tc-060-008-08"></a>`PA5-TC-060-008-08` | Fixture | Thao tác xóa đồng thời với đổi thứ tự | dữ liệu đọc lại nhất quán. |
| <a id="pa5-tc-060-008-09"></a>`PA5-TC-060-008-09` | Dịch vụ | Xóa mục bị ẩn nếu giao diện cho phép | đúng phạm vi và đúng hàng. |
| <a id="pa5-tc-060-008-10"></a>`PA5-TC-060-008-10` | Fallback | Backend xóa lỗi | không mất bài trên lần đọc lại, có thông báo. |

## UC-060-009 · Reorder Songs In Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-009-reorder-songs-in-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, reorder flows: valid order, stale revision, concurrent A/B write, denied editor and order after reload.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-009-01"></a>`PA5-TC-060-009-01` | Dịch vụ | Kéo một bài lên đầu | đúng thứ tự mới giao diện và DB sau reload. |
| <a id="pa5-tc-060-009-02"></a>`PA5-TC-060-009-02` | Dịch vụ | Dùng nút/phím điều khiển đổi thứ tự | đúng vị trí và focus. |
| <a id="pa5-tc-060-009-03"></a>`PA5-TC-060-009-03` | Dịch vụ | Kéo thả trùng vị trí | thứ tự giữ nguyên. |
| <a id="pa5-tc-060-009-04"></a>`PA5-TC-060-009-04` | Dịch vụ | Cộng tác viên còn quyền đổi thứ tự | chủ đọc lại đúng thay đổi. |
| <a id="pa5-tc-060-009-05"></a>`PA5-TC-060-009-05` | Dịch vụ | Người đã bị thu hồi quyền | thao tác bị từ chối và trạng thái giữ nguyên. |
| <a id="pa5-tc-060-009-06"></a>`PA5-TC-060-009-06` | Fixture | Danh sách có mục bị ẩn khi reorder | đọc lại đúng vị trí của mục ẩn. |
| <a id="pa5-tc-060-009-07"></a>`PA5-TC-060-009-07` | Fixture | A và B mở playlist 9400101 cùng revision. B xóa bài 9300004 và lưu; A gửi lại thứ tự cũ gồm 9300001 đến 9300005. | Lưu của B thành công. API reorder của A trả 409 PLAYLIST_CHANGED vì thứ tự gửi chứa bài 9300004 đã bị xóa; đọc lại playlist còn 9300001, 9300002, 9300003, 9300005 theo thứ tự đã lưu. |
| <a id="pa5-tc-060-009-08"></a>`PA5-TC-060-009-08` | Fixture | Hai editor gửi lần lượt hai thứ tự hợp lệ khác nhau cho playlist 9400101; tải lại sau khi cả hai response hoàn tất. | Cả hai response theo hợp đồng; thứ tự đọc lại bằng đúng thứ tự của thao tác lưu sau cùng, không có ID trùng hoặc mất ngoài thao tác đó. |
| <a id="pa5-tc-060-009-09"></a>`PA5-TC-060-009-09` | Dịch vụ | Chọn phát playlist vừa sắp xếp | phát theo thứ tự đã lưu khi tắt shuffle. |
| <a id="pa5-tc-060-009-10"></a>`PA5-TC-060-009-10` | Fallback | Lưu thứ tự lỗi | UI báo và đọc lại thứ tự đã lưu trước đó. |

## UC-060-010 · Toggle Like Song

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-010-toggle-like-song.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062, like toggle: like/unlike transition, repeated action, Liked Songs synchronization, auth boundary and reload state.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-010-01"></a>`PA5-TC-060-010-01` | Dịch vụ | A thích bài công khai từ thẻ bài | biểu tượng đổi và có mục trong thư viện tương ứng. |
| <a id="pa5-tc-060-010-02"></a>`PA5-TC-060-010-02` | Dịch vụ | Bỏ thích | mục mất và trạng thái khớp ở hai màn hình. |
| <a id="pa5-tc-060-010-03"></a>`PA5-TC-060-010-03` | Dịch vụ | Mở trình phát đầy đủ rồi kiểm lại trạng thái | thống nhất với thẻ bài. |
| <a id="pa5-tc-060-010-04"></a>`PA5-TC-060-010-04` | Dịch vụ | Reload sau khi thích | đọc đúng trạng thái theo tài khoản. |
| <a id="pa5-tc-060-010-05"></a>`PA5-TC-060-010-05` | Dịch vụ | Khách bấm thích | yêu cầu đăng nhập. |
| <a id="pa5-tc-060-010-06"></a>`PA5-TC-060-010-06` | Dịch vụ | A và B mở cùng bài | giá trị của A không ảnh hưởng B. |
| <a id="pa5-tc-060-010-07"></a>`PA5-TC-060-010-07` | Dịch vụ | Dùng hai màn hình cùng phiên | màn hình được tải lại phản ánh thay đổi mới. |
| <a id="pa5-tc-060-010-08"></a>`PA5-TC-060-010-08` | Fixture | Bấm liên tiếp | trạng thái cuối khớp lần ghi thành công. |
| <a id="pa5-tc-060-010-09"></a>`PA5-TC-060-010-09` | Fixture | Bài không khả dụng trong lúc thao tác | thông báo và không hiện yêu thích sai. |
| <a id="pa5-tc-060-010-10"></a>`PA5-TC-060-010-10` | Fallback | API cập nhật lỗi | UI báo lỗi, sau reload khớp DB. |

## UC-060-011 · Enable Collaboration On Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-011-enable-collaboration-on-playlist.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, collaboration state: owner enable/disable, public visibility, member write boundary, repeated toggle and readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-011-01"></a>`PA5-TC-060-011-01` | Dịch vụ | Chủ bật cộng tác trên playlist thử | huy hiệu/trạng thái hiện đúng và đọc lại sau reload. |
| <a id="pa5-tc-060-011-02"></a>`PA5-TC-060-011-02` | Dịch vụ | Mở quản lý cộng tác sau khi bật | thấy các lựa chọn mời được hỗ trợ. |
| <a id="pa5-tc-060-011-03"></a>`PA5-TC-060-011-03` | Dịch vụ | Chủ tắt cộng tác rồi xác nhận | quyền sửa của các thành viên bị gỡ. |
| <a id="pa5-tc-060-011-04"></a>`PA5-TC-060-011-04` | Dịch vụ | Hủy bước tắt | giữ dữ liệu, quyền và huy hiệu. |
| <a id="pa5-tc-060-011-05"></a>`PA5-TC-060-011-05` | Dịch vụ | Tắt cộng tác ở playlist có nhiều bài | giữ danh sách bài cùng quyền hiển thị theo PR #94. |
| <a id="pa5-tc-060-011-06"></a>`PA5-TC-060-011-06` | Dịch vụ | Cộng tác viên thử bật/tắt thay chủ | bị từ chối. |
| <a id="pa5-tc-060-011-07"></a>`PA5-TC-060-011-07` | Dịch vụ | Khách mở chức năng quản lý | không thao tác được. |
| <a id="pa5-tc-060-011-08"></a>`PA5-TC-060-011-08` | Fixture | Lặp lại yêu cầu cùng trạng thái | kết quả và danh sách thành viên nhất quán. |
| <a id="pa5-tc-060-011-09"></a>`PA5-TC-060-011-09` | Fixture | Thay đổi trạng thái khi đang có lời mời | kiểm hiệu lực lời mời theo chính sách đã duyệt. |
| <a id="pa5-tc-060-011-10"></a>`PA5-TC-060-011-10` | Fallback | Lưu trạng thái lỗi | không báo thành công sai, đọc lại đúng quyền cũ. |

## UC-060-012 · Invite Collaborators

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-012-invite-collaborators.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, invitations: registered/unknown email, duplicate invite, immediate access, owner-only invite and two-session readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-012-01"></a>`PA5-TC-060-012-01` | Dịch vụ | A bật collaboration trên playlist 9400103 và mời email Listener B; mở link mời ở profile B. | B thấy lời mời cho đúng playlist nhưng chưa có quyền sửa trước khi bấm Chấp nhận; account C không thể dùng lời mời đích danh của B. |
| <a id="pa5-tc-060-012-02"></a>`PA5-TC-060-012-02` | Dịch vụ | B đăng nhập đúng account, mở preview invitation của playlist 9400103 và bấm Chấp nhận. | API respond trả 200; B xuất hiện trong thành viên, GET playlist trả quyền hiện hành và B có thể sửa theo vai trò đã cấp. |
| <a id="pa5-tc-060-012-03"></a>`PA5-TC-060-012-03` | Dịch vụ | B mở lời mời còn hạn của 9400103 rồi bấm Từ chối. | Invitation chuyển rejected; B không xuất hiện trong thành viên và thao tác sửa playlist bị từ chối. |
| <a id="pa5-tc-060-012-04"></a>`PA5-TC-060-012-04` | Dịch vụ | Nhập email chưa có người dùng hoặc mở lời mời cho đích không hợp lệ theo UI | báo đúng và không thêm thành viên. |
| <a id="pa5-tc-060-012-05"></a>`PA5-TC-060-012-05` | Dịch vụ | Mời người đã cộng tác | không tạo bản ghi lặp. |
| <a id="pa5-tc-060-012-06"></a>`PA5-TC-060-012-06` | Dịch vụ | Mở link lời mời trong profile khách, sau đó login bằng account B được mời. | Khách được chuyển tới login; trước auth không lộ nội dung playlist riêng; sau login đúng B mới thấy màn hình xác nhận lời mời. |
| <a id="pa5-tc-060-012-07"></a>`PA5-TC-060-012-07` | Dịch vụ | Cộng tác viên không có quyền mời | giữ danh sách thành viên. |
| <a id="pa5-tc-060-012-08"></a>`PA5-TC-060-012-08` | Fixture | A thu hồi invitation hoặc tắt collaboration; thử accept token cũ và token hết hạn. | API từ chối cả invitation revoked và expired; B không được thêm vào playlist_shared_users. |
| <a id="pa5-tc-060-012-09"></a>`PA5-TC-060-012-09` | Fixture | A mời B theo email rồi mở cùng token khi đang đăng nhập account C. | API trả 403 FORBIDDEN; invitation vẫn pending cho B và C không có quyền đọc/sửa playlist. |
| <a id="pa5-tc-060-012-10"></a>`PA5-TC-060-012-10` | Fallback | Dịch vụ gửi/tạo lời mời lỗi | báo lỗi và không cấp quyền. |

## UC-060-013 · Manage Collaborators

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-013-manage-collaborators.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, member management: list/revoke, owner-only controls, stale member write denial and membership readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-013-01"></a>`PA5-TC-060-013-01` | Dịch vụ | Chủ mở danh sách thành viên | đúng vai trò của chủ và người được mời. |
| <a id="pa5-tc-060-013-02"></a>`PA5-TC-060-013-02` | Dịch vụ | Chủ gỡ B khỏi playlist thử | B mất quyền sau khi tải lại. |
| <a id="pa5-tc-060-013-03"></a>`PA5-TC-060-013-03` | Dịch vụ | B đang mở trang lúc bị gỡ | lần sửa kế tiếp bị từ chối theo QA-26. |
| <a id="pa5-tc-060-013-04"></a>`PA5-TC-060-013-04` | Dịch vụ | Thử gỡ chính chủ sở hữu | bị từ chối và giữ quyền chủ. |
| <a id="pa5-tc-060-013-05"></a>`PA5-TC-060-013-05` | Dịch vụ | Người ngoài mở danh sách quản lý | không lộ dữ liệu nội bộ. |
| <a id="pa5-tc-060-013-06"></a>`PA5-TC-060-013-06` | Dịch vụ | Cộng tác viên thử gỡ người khác | hành vi đúng với đặc tả quyền. |
| <a id="pa5-tc-060-013-07"></a>`PA5-TC-060-013-07` | Fixture | Thành viên đã gỡ ở cửa sổ khác | thông báo/thứ tự readback nhất quán. |
| <a id="pa5-tc-060-013-08"></a>`PA5-TC-060-013-08` | Fixture | Mời lại người đã gỡ theo luồng được phép | quyền chỉ trở lại sau bước chấp nhận mới. |
| <a id="pa5-tc-060-013-09"></a>`PA5-TC-060-013-09` | Dịch vụ | Gỡ B ở một playlist | quyền B ở playlist khác giữ nguyên. |
| <a id="pa5-tc-060-013-10"></a>`PA5-TC-060-013-10` | Fallback | Backend gỡ quyền lỗi | báo lỗi và đọc lại trạng thái sau thao tác. |

## UC-060-014 · View Collaborative Playlist Details

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-014-view-collaborative-playlist-details.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, collaborative detail: public read, member edit, contribution attribution, revision/readback and unrelated-user boundary.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-014-01"></a>`PA5-TC-060-014-01` | Dịch vụ | B mở playlist sau khi nhận lời mời | thấy metadata, bài và quyền hiện hành. |
| <a id="pa5-tc-060-014-02"></a>`PA5-TC-060-014-02` | Dịch vụ | B thêm một bài trong phạm vi quyền | A mở lại thấy đúng bài. |
| <a id="pa5-tc-060-014-03"></a>`PA5-TC-060-014-03` | Dịch vụ | B thay thứ tự và tải lại | đọc lại đúng thứ tự của phiên được phép. |
| <a id="pa5-tc-060-014-04"></a>`PA5-TC-060-014-04` | Dịch vụ | B bỏ một bài theo quyền đã cấp | thay đổi hiện ở A. |
| <a id="pa5-tc-060-014-05"></a>`PA5-TC-060-014-05` | Dịch vụ | Người chưa chấp nhận lời mời mở playlist riêng | không có quyền sửa. |
| <a id="pa5-tc-060-014-06"></a>`PA5-TC-060-014-06` | Dịch vụ | Chủ thu hồi quyền rồi B mở lại | hành vi truy cập theo hiển thị hiện hành, quyền sửa mất. |
| <a id="pa5-tc-060-014-07"></a>`PA5-TC-060-014-07` | Fixture | Có thao tác song song giữa chủ và cộng tác viên | trạng thái đọc lại nhất quán. |
| <a id="pa5-tc-060-014-08"></a>`PA5-TC-060-014-08` | Dịch vụ | Thử playlist cộng tác không có bài | thấy thông báo rỗng và thao tác phù hợp quyền. |
| <a id="pa5-tc-060-014-09"></a>`PA5-TC-060-014-09` | Fixture | Phản hồi quyền đến sau khi đổi phiên | giao diện không hiện vai trò cũ. |
| <a id="pa5-tc-060-014-10"></a>`PA5-TC-060-014-10` | Fallback | API chi tiết/cộng tác lỗi | báo đúng và giữ việc chỉnh sửa ở trạng thái an toàn. |

## UC-060-015 · Play Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-015-play-playlist.md) · Nhóm `060` · [Spec Kit `063`](../../../../specs/060-playlist-management/063-playlist-playback/spec.md) · [Quickstart](../../../../specs/060-playlist-management/063-playlist-playback/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 063, playlist playback: start, shuffle, selected track, append, unavailable/empty playlist and playback context.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-015-01"></a>`PA5-TC-060-015-01` | Dịch vụ | Phát playlist từ thư viện khi tắt shuffle | đúng bài đầu và thứ tự lưu. |
| <a id="pa5-tc-060-015-02"></a>`PA5-TC-060-015-02` | Dịch vụ | Chọn một bài giữa playlist | bắt đầu từ bài đó theo đặc tả. |
| <a id="pa5-tc-060-015-03"></a>`PA5-TC-060-015-03` | Dịch vụ | Bật shuffle rồi phát | tập bài đúng với thứ tự phù hợp chế độ. |
| <a id="pa5-tc-060-015-04"></a>`PA5-TC-060-015-04` | Dịch vụ | Thêm playlist vào hàng chờ hiện có | giữ bài đang phát và vị trí thêm theo spec. |
| <a id="pa5-tc-060-015-05"></a>`PA5-TC-060-015-05` | Dịch vụ | Phát từ trang chi tiết | đúng playlist và trạng thái thanh phát. |
| <a id="pa5-tc-060-015-06"></a>`PA5-TC-060-015-06` | Dịch vụ | Dùng playlist trống | có phản hồi, không kéo bài khác vào hàng chờ. |
| <a id="pa5-tc-060-015-07"></a>`PA5-TC-060-015-07` | Dịch vụ | Playlist có bài không phát được | lọc/bỏ qua đúng và giữ thứ tự còn lại. |
| <a id="pa5-tc-060-015-08"></a>`PA5-TC-060-015-08` | Fixture | A phát playlist 9400105 có 51 bài khả dụng bằng shuffle tắt. | Hàng chờ chứa tối đa 50 bài, ID từ 9300001 đến 9300050 theo thứ tự; UI thông báo giới hạn 50 bài và không phát sinh bài thứ 51 trong queue. |
| <a id="pa5-tc-060-015-09"></a>`PA5-TC-060-015-09` | Fixture | Playlist đổi thứ tự từ phiên khác trước lúc phát | đọc phiên bản hợp lệ và phát đúng. |
| <a id="pa5-tc-060-015-10"></a>`PA5-TC-060-015-10` | Fallback | Không tải được chi tiết playlist | báo lỗi, hàng chờ đang nghe không bị thay thế nhầm. |

## UC-060-016 · Generate AI Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-016-generate-ai-playlist.md) · Nhóm `060` · [Spec Kit `064`](../../../../specs/060-playlist-management/064-ai-playlist-generation/spec.md) · [Quickstart](../../../../specs/060-playlist-management/064-ai-playlist-generation/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 064 scenarios 1–7: 200-char prompt, 10–20 playable tracks with rationale, preview/refine/save, private readback, no match and manual fallback. Keep Gemini live separate from fallback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-016-01"></a>`PA5-TC-060-016-01` | Gemini thật | Trên catalog có nhãn và dịch vụ Gemini thật, gửi prompt “nhạc không lời để học”. Bấm tạo, bấm phát thử và đo thời gian từ submit đến danh sách. | Trong dưới 5 giây, trả 10–20 ID duy nhất đều phát được; mỗi bài có lý do; tỷ lệ bài nhãn study/lofi cao hơn tỷ lệ ở prompt tập gym của 060-016-02. Lưu đúng thứ tự đọc lại. |
| <a id="pa5-tc-060-016-02"></a>`PA5-TC-060-016-02` | Gemini thật | Trên cùng catalog và cấu hình Gemini, gửi prompt “nhạc tập gym sôi động để chạy bộ”, đo thời gian và phát thử danh sách. | Trong dưới 5 giây, trả 10–20 ID duy nhất đều phát được; mỗi bài có lý do; tỷ lệ bài nhãn workout/edm cao hơn tỷ lệ của prompt học ở 060-016-01. Đọc lại đúng thứ tự. |
| <a id="pa5-tc-060-016-03"></a>`PA5-TC-060-016-03` | Fixture | Prompt hợp lệ đúng 200 ký tự gửi tới Gemini test stub; ghi body nhận tại stub và response của UI/API. | Request được gửi đúng một lần; trim khoảng trắng không làm đổi phần 200 ký tự hợp lệ; response có đề xuất 10–20 ID theo hợp đồng hoặc lỗi validation rõ ràng, không lưu playlist. |
| <a id="pa5-tc-060-016-04"></a>`PA5-TC-060-016-04` | Fixture | Gửi prompt dài 201 ký tự tới Gemini test stub và kiểm request count cùng UI/API response. | UI/API từ chối input trước khi gọi Gemini, hoặc trả lỗi validation 400; không tạo proposal hay playlist. |
| <a id="pa5-tc-060-016-05"></a>`PA5-TC-060-016-05` | Fixture | Ở phiên khách mở UC Generate AI Playlist và thử gửi prompt đã biết. | UI yêu cầu đăng nhập; không gọi endpoint tạo đề xuất và không tạo playlist. |
| <a id="pa5-tc-060-016-06"></a>`PA5-TC-060-016-06` | Fixture | Mock Gemini trả danh sách gồm một ID lặp, một ID không có trong catalog, 9300053 bị hạn chế và các ID playable hợp lệ. | Kết quả chỉ chứa ID playable hợp lệ, mỗi ID một lần; ID trùng/không tồn tại/bị hạn chế không được trả như bài phát được. |
| <a id="pa5-tc-060-016-07"></a>`PA5-TC-060-016-07` | Fixture | Dùng catalog fixture chỉ có 9 bài playable phù hợp và gửi prompt hợp lệ. | UI hiển thị trạng thái chưa đủ bài phù hợp cùng đường tạo playlist thủ công; không trả playlist AI thiếu điều kiện và không lưu playlist. |
| <a id="pa5-tc-060-016-08"></a>`PA5-TC-060-016-08` | Gemini thật | Sinh playlist Gemini thật, lưu riêng tư của A, sau đó mở playlist theo ID từ thư viện và GET API. | Playlist có A là chủ, status Private, membership/order bằng đúng proposal đã lưu sau các chỉnh sửa; reload không làm đổi metadata hoặc thứ tự. |
| <a id="pa5-tc-060-016-09"></a>`PA5-TC-060-016-09` | Fixture | Gửi save với cùng request key hai lần, mô phỏng mất response của lần đầu rồi đọc lại playlist A. | Hai response trỏ cùng một playlist_id; DB chỉ có một playlist và mỗi song_id xuất hiện tối đa một lần theo đúng thứ tự payload đầu. |
| <a id="pa5-tc-060-016-10"></a>`PA5-TC-060-016-10` | Fallback | Tắt AI service, gửi prompt hợp lệ từ tài khoản A, sau đó dùng đường tạo playlist thủ công để lưu playlist thử. | Request Gemini báo lỗi/fallback rõ ràng, không báo đã tạo AI playlist và không ghi playlist AI; thao tác tạo tay vẫn lưu được một playlist Private của A. |

## UC-070-001 · Record Track Play Event

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-001-record-track-play-event.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, record-event flow: 30-second threshold, short-track 90% rule, timestamp/owner, repeat event and persisted row.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-001-01"></a>`PA5-TC-070-001-01` | Dịch vụ | A nghe một bài đủ ngưỡng đã chốt | có một bản ghi đúng bài và tài khoản. |
| <a id="pa5-tc-070-001-02"></a>`PA5-TC-070-001-02` | Fixture | A phát 9300001 từ đầu đúng 29 giây rồi dừng; kiểm GET /api/v1/users/me/history và số dòng A trước/sau. | Không gửi POST /users/me/history; response/readback không có sự kiện mới và số dòng A không đổi. |
| <a id="pa5-tc-070-001-03"></a>`PA5-TC-070-001-03` | Fixture | A phát 9300001 liên tục đủ 30 giây rồi dừng; kiểm request và GET /api/v1/users/me/history. | Có một POST trả 201 với songId 9300001 và listenedSeconds=30; readback có đúng một dòng mới thuộc A. |
| <a id="pa5-tc-070-001-04"></a>`PA5-TC-070-001-04` | Fixture | Nghe hết bài ngắn | đối chiếu riêng ngưỡng đã được chủ nhóm chốt. |
| <a id="pa5-tc-070-001-05"></a>`PA5-TC-070-001-05` | Dịch vụ | Listener tạm dừng rồi phát tiếp | thống kê cộng thời gian nghe thực theo UC. |
| <a id="pa5-tc-070-001-06"></a>`PA5-TC-070-001-06` | Dịch vụ | Tua qua một đoạn | không cộng vị trí tua như thời gian nghe, theo quy tắc đã duyệt. |
| <a id="pa5-tc-070-001-07"></a>`PA5-TC-070-001-07` | Dịch vụ | Khách phát bài | không tạo lịch sử của người nghe đã đăng nhập khác. |
| <a id="pa5-tc-070-001-08"></a>`PA5-TC-070-001-08` | Fixture | Thử lại yêu cầu ghi cùng sự kiện | chỉ một bản ghi theo khóa sự kiện. |
| <a id="pa5-tc-070-001-09"></a>`PA5-TC-070-001-09` | Fallback | Ngắt mạng khi ghi rồi cho kết nối lại | trạng thái/việc gửi lại tuân theo hợp đồng. |
| <a id="pa5-tc-070-001-10"></a>`PA5-TC-070-001-10` | Dịch vụ | Đổi sang bài tiếp theo | kiểm hai sự kiện có đúng bài và thời điểm. |

## UC-070-002 · View Listening History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-002-view-listening-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, history list: newest-first, metadata, pagination, replay, empty state, owner boundary and stable page readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-002-01"></a>`PA5-TC-070-002-01` | Dịch vụ | Mở lịch sử A có nhiều bản ghi | đúng thứ tự theo thời điểm nghe. |
| <a id="pa5-tc-070-002-02"></a>`PA5-TC-070-002-02` | Dịch vụ | Bấm một bài trong lịch sử | trình phát mở đúng bài. |
| <a id="pa5-tc-070-002-03"></a>`PA5-TC-070-002-03` | Dịch vụ | Dùng phân trang hoặc tải thêm | các mục nối đúng và không trùng ID. |
| <a id="pa5-tc-070-002-04"></a>`PA5-TC-070-002-04` | Dịch vụ | Listener lịch sử rỗng | trạng thái không có lượt nghe. |
| <a id="pa5-tc-070-002-05"></a>`PA5-TC-070-002-05` | Dịch vụ | Khách vào trang lịch sử | yêu cầu đăng nhập. |
| <a id="pa5-tc-070-002-06"></a>`PA5-TC-070-002-06` | Dịch vụ | Đổi tài khoản A sang B | dữ liệu lịch sử tách riêng. |
| <a id="pa5-tc-070-002-07"></a>`PA5-TC-070-002-07` | Fixture | Bài từng nghe đã mất khả dụng | hiển thị theo quy tắc và không phát sai bài. |
| <a id="pa5-tc-070-002-08"></a>`PA5-TC-070-002-08` | Fixture | Cùng bài xuất hiện ở hai lượt khác nhau | đối chiếu cách hiển thị/nhóm đã đặc tả. |
| <a id="pa5-tc-070-002-09"></a>`PA5-TC-070-002-09` | Dịch vụ | Mở lại sau khi có lượt nghe mới | bản ghi mới hiện đúng vị trí. |
| <a id="pa5-tc-070-002-10"></a>`PA5-TC-070-002-10` | Fallback | API lịch sử lỗi | báo tải không được và cho thử lại. |

## UC-070-003 · Delete History Record

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-003-delete-history-record.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC delete-one-history-record: own row, missing/other-owner row, repeat delete và loại khỏi analytics sau readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-003-01"></a>`PA5-TC-070-003-01` | Fixture | Trong lịch sử A lấy một row ID cụ thể gắn bài 9300001; xóa đúng row đó và reload. | DELETE /users/me/history/<row-id> trả 200; GET history không còn row đó, các row khác của A vẫn còn; public play count của 9300001 không giảm. |
| <a id="pa5-tc-070-003-02"></a>`PA5-TC-070-003-02` | Dịch vụ | A còn bản ghi khác | các lượt còn lại giữ nguyên. |
| <a id="pa5-tc-070-003-03"></a>`PA5-TC-070-003-03` | Dịch vụ | Có hai lượt cùng một bài | chỉ xóa bản ghi đã chọn. |
| <a id="pa5-tc-070-003-04"></a>`PA5-TC-070-003-04` | Dịch vụ | Xóa lượt cuối | hiện lịch sử rỗng. |
| <a id="pa5-tc-070-003-05"></a>`PA5-TC-070-003-05` | Dịch vụ | Hủy xác nhận nếu có | bản ghi vẫn còn. |
| <a id="pa5-tc-070-003-06"></a>`PA5-TC-070-003-06` | Dịch vụ | B không được xóa lượt của A | trả đúng ranh giới quyền. |
| <a id="pa5-tc-070-003-07"></a>`PA5-TC-070-003-07` | Fixture | Phiên hết hạn lúc xóa | yêu cầu đăng nhập, bản ghi chưa đổi. |
| <a id="pa5-tc-070-003-08"></a>`PA5-TC-070-003-08` | Fixture | Lượt đã bị xóa ở cửa sổ khác | nhận xử lý không còn dữ liệu đúng. |
| <a id="pa5-tc-070-003-09"></a>`PA5-TC-070-003-09` | Dịch vụ | Xóa lượt cá nhân | tổng lượt phát công khai giữ đúng theo quy tắc hiện hành. |
| <a id="pa5-tc-070-003-10"></a>`PA5-TC-070-003-10` | Fallback | DB xóa lỗi | báo lỗi và đọc lại bản ghi cũ. |

## UC-070-004 · Purge Entire History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-004-purge-entire-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, clear-history confirmation: cancel, confirm, owner-only scope, empty state and exclusion from personal statistics.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-004-01"></a>`PA5-TC-070-004-01` | Fixture | Seed lịch sử A bằng các row thuộc A; xác nhận xóa toàn bộ và reload lịch sử. | DELETE /users/me/history trả 200 với removed bằng số row A trước thao tác; GET history của A rỗng, lịch sử B không đổi và public play count không giảm. |
| <a id="pa5-tc-070-004-02"></a>`PA5-TC-070-004-02` | Dịch vụ | Hủy xác nhận | số lượt và thứ tự giữ nguyên. |
| <a id="pa5-tc-070-004-03"></a>`PA5-TC-070-004-03` | Dịch vụ | A đã có lịch sử rỗng | hành vi an toàn theo UC. |
| <a id="pa5-tc-070-004-04"></a>`PA5-TC-070-004-04` | Dịch vụ | A xóa lịch sử | tài khoản B vẫn còn lượt nghe. |
| <a id="pa5-tc-070-004-05"></a>`PA5-TC-070-004-05` | Dịch vụ | Xóa xong | thống kê cá nhân phản ánh dữ liệu mới. |
| <a id="pa5-tc-070-004-06"></a>`PA5-TC-070-004-06` | Dịch vụ | Xóa xong khi A có gợi ý | 102 trở về cold start theo đặc tả. |
| <a id="pa5-tc-070-004-07"></a>`PA5-TC-070-004-07` | Dịch vụ | Kiểm bộ đếm công khai đã tách | giá trị phù hợp sau xóa lịch sử riêng. |
| <a id="pa5-tc-070-004-08"></a>`PA5-TC-070-004-08` | Fixture | Một phiên khác của A còn màn hình cũ | reload thấy dữ liệu đã xóa. |
| <a id="pa5-tc-070-004-09"></a>`PA5-TC-070-004-09` | Fixture | Phiên hết hạn trước xác nhận | không xóa dữ liệu. |
| <a id="pa5-tc-070-004-10"></a>`PA5-TC-070-004-10` | Fallback | Xóa hàng loạt lỗi | báo lỗi và đối chiếu trạng thái dữ liệu thật. |

## UC-070-005 · View Duration Analytics

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-005-view-duration-analytics.md) · Nhóm `070` · [Spec Kit `072`](../../../../specs/070-listening-history/072-listening-duration-analytics/spec.md) · [Quickstart](../../../../specs/070-listening-history/072-listening-duration-analytics/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 072: 7/30/all-time windows, duration/top-five artists, daily totals, <30-second exclusion, deletion and owner isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-005-01"></a>`PA5-TC-070-005-01` | Dịch vụ | A mở thống kê với thời lượng đã biết | tổng số giây và giá trị hiển thị đúng. |
| <a id="pa5-tc-070-005-02"></a>`PA5-TC-070-005-02` | Dịch vụ | Chọn 7 ngày | chỉ tính dữ liệu thuộc khoảng tương ứng. |
| <a id="pa5-tc-070-005-03"></a>`PA5-TC-070-005-03` | Dịch vụ | Đổi 7 sang 30 ngày rồi tất cả | các tổng khớp từng khoảng. |
| <a id="pa5-tc-070-005-04"></a>`PA5-TC-070-005-04` | Fixture | Có dữ liệu ngay mốc đầu/cuối khoảng | dùng biên giờ theo quy tắc đang áp dụng. |
| <a id="pa5-tc-070-005-05"></a>`PA5-TC-070-005-05` | Dịch vụ | Tài khoản chưa có dữ liệu | trạng thái rỗng đúng. |
| <a id="pa5-tc-070-005-06"></a>`PA5-TC-070-005-06` | Dịch vụ | Sau lượt nghe mới | làm mới thấy tổng mới. |
| <a id="pa5-tc-070-005-07"></a>`PA5-TC-070-005-07` | Dịch vụ | Sau khi xóa một lượt | tổng thay đổi theo dữ liệu còn lại. |
| <a id="pa5-tc-070-005-08"></a>`PA5-TC-070-005-08` | Dịch vụ | A và B có ledger khác nhau | mỗi người thấy số của mình. |
| <a id="pa5-tc-070-005-09"></a>`PA5-TC-070-005-09` | Fixture | Có bản ghi chưa đủ điều kiện | được loại theo quy tắc đã chốt. |
| <a id="pa5-tc-070-005-10"></a>`PA5-TC-070-005-10` | Fallback | Nguồn thống kê lỗi | có phản hồi riêng và không hiển thị số tự suy ra. |

## UC-070-006 · View Top Artists And Genres

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-006-view-top-artists-and-genres.md) · Nhóm `070` · [Spec Kit `073`](../../../../specs/070-listening-history/073-top-artists-and-genres/spec.md) · [Quickstart](../../../../specs/070-listening-history/073-top-artists-and-genres/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 073 scenarios 1–9: 7/30/365-day ranges, duration-first artist ranking, multi-genre counts, Other, top tracks/playback, deleted/short exclusion, empty state and responsive layout.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-006-01"></a>`PA5-TC-070-006-01` | Dịch vụ | Mở trang với lịch sử và nhãn nghệ sĩ/thể loại chuẩn | thứ hạng theo giá trị đúng. |
| <a id="pa5-tc-070-006-02"></a>`PA5-TC-070-006-02` | Dịch vụ | Đổi khoảng ngày | các hạng thay đổi đúng bộ dữ liệu tương ứng. |
| <a id="pa5-tc-070-006-03"></a>`PA5-TC-070-006-03` | Dịch vụ | Chọn mục nghệ sĩ còn công khai | vào đúng hồ sơ. |
| <a id="pa5-tc-070-006-04"></a>`PA5-TC-070-006-04` | Dịch vụ | Chọn bài top track nếu phạm vi hỗ trợ | phát đúng ID. |
| <a id="pa5-tc-070-006-05"></a>`PA5-TC-070-006-05` | Dịch vụ | Không đủ lượt đủ điều kiện | hiện trạng thái đã đặc tả. |
| <a id="pa5-tc-070-006-06"></a>`PA5-TC-070-006-06` | Fixture | Hai nghệ sĩ hoặc thể loại bằng điểm | thứ tự ổn định theo quy tắc so hạng. |
| <a id="pa5-tc-070-006-07"></a>`PA5-TC-070-006-07` | Fixture | Bài không có nhãn thể loại | nhóm hoặc loại theo spec. |
| <a id="pa5-tc-070-006-08"></a>`PA5-TC-070-006-08` | Dịch vụ | Thêm một lượt đủ ngưỡng | làm mới thấy thay đổi phù hợp. |
| <a id="pa5-tc-070-006-09"></a>`PA5-TC-070-006-09` | Dịch vụ | Đổi tài khoản | không dùng thứ hạng của người trước. |
| <a id="pa5-tc-070-006-10"></a>`PA5-TC-070-006-10` | Fallback | API xếp hạng lỗi | không hiện dữ liệu cũ như kết quả mới. |

## UC-070-007 · Purge Expired History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-007-purge-expired-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071 retention rule: 365-day cutoff, exact boundary, expired versus retained rows, account isolation and safe repeated purge.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-007-01"></a>`PA5-TC-070-007-01` | Fixture | Trong disposable DB chèn đúng một row của A cũ hơn 365 ngày và một row của B còn hạn; chạy purge_expired_listening_history(). | Hàm trả removed=1; row A hết hạn bị xóa, row B còn hạn; lặp purge trả 0 và public play count không đổi. |
| <a id="pa5-tc-070-007-02"></a>`PA5-TC-070-007-02` | Fixture | Lượt mới hơn 365 ngày | vẫn còn. |
| <a id="pa5-tc-070-007-03"></a>`PA5-TC-070-007-03` | Fixture | Lượt đúng ở mốc 365 ngày | kết quả khớp toán tử thời gian đã chốt. |
| <a id="pa5-tc-070-007-04"></a>`PA5-TC-070-007-04` | Fixture | Tài khoản có cả lượt cũ và mới | chỉ dữ liệu quá hạn bị ảnh hưởng. |
| <a id="pa5-tc-070-007-05"></a>`PA5-TC-070-007-05` | Fixture | Hai tài khoản có dữ liệu mẫu khác nhau | áp dụng đúng phạm vi của job. |
| <a id="pa5-tc-070-007-06"></a>`PA5-TC-070-007-06` | Fixture | Chạy lại cùng điều kiện | không có tác động lặp ngoài dữ liệu phải dọn. |
| <a id="pa5-tc-070-007-07"></a>`PA5-TC-070-007-07` | Fixture | Dữ liệu trống | job chạy ổn định. |
| <a id="pa5-tc-070-007-08"></a>`PA5-TC-070-007-08` | Fixture | Đọc lại trang lịch sử sau dọn | không thấy lượt đã hết hạn. |
| <a id="pa5-tc-070-007-09"></a>`PA5-TC-070-007-09` | Fixture | So số đếm công khai test trước/sau | giữ đúng chính sách đã thống nhất. |
| <a id="pa5-tc-070-007-10"></a>`PA5-TC-070-007-10` | Fallback | Job/DB bị gián đoạn trên môi trường thử | ghi lỗi, chạy lại theo thiết kế và kiểm dữ liệu còn lại. |

## Trạng thái duyệt

| Bộ UC | Trạng thái | Người duyệt | Ghi chú |
| --- | --- | --- | --- |
| UC-010-001–009 | Chờ duyệt | Nguyễn Thanh Huy | Chưa ghi kết quả chạy. |
| UC-060-001–016 | Chờ duyệt | Nguyễn Thanh Huy | Xác nhận ca hai session và Gemini theo môi trường được duyệt. |
| UC-070-001–007 | Chờ duyệt | Nguyễn Thanh Huy | Xác nhận fixture retention/timezone và oracle analytics. |

## Tài liệu dùng chung

- [PA5-06: inventory retest của Khoa](../audit/pa5-06-khoa-retest-inventory.md) — kịch bản còn mở/partial và prerequisite.
- [PA5-12: tài khoản và vai trò demo](../audit/pa5-12-khoa-demo-accounts-and-roles.md) — persona disposable và ranh giới riêng tư.
- [PA5-13: Test Plan và case index](../test-plan.md) — wave, batch, ngày, mode và quy tắc ghi kết quả.
- [Mẫu test case](../../management/templates/pa5/test-case.md) · [QA-26](../../../../src/frontend/e2e/qa-regressions.spec.js) · [QA-26 fixture](../../../../src/backend/tests/fixtures/qa-playlist.sql).
