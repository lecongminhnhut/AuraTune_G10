# PA5-15 · Xác thực, playlist và lịch sử nghe

Mai Đăng Khoa · Người duyệt Nguyễn Thanh Huy · Bộ ca gồm 32 UC, 320 mã. [Kế hoạch](../../../../pa5/ke-hoach/khoa.md#pa5-15) · [Test Plan](../test-plan.md) · Kết quả sẽ được ghi ở [PA5-29](../../../../pa5/ke-hoach/khoa.md#pa5-29).

## Cách chạy

Mỗi hàng là một ca độc lập. Tên thao tác là tên ca. Mỗi UC khai báo điều kiện, dữ liệu và nguồn Spec Kit dùng chung phía trên bảng. Khởi tạo lại dữ liệu trước mỗi hàng; dùng đúng biến thể nêu trong thao tác. Ghi SHA, migration, seed, tài khoản/profile, giờ UTC+7 và evidence đã lược thông tin nhạy cảm. Ghi chế độ thực tế khi chạy; chế độ dự kiến không phải kết quả.

- Dùng tài khoản thử tách biệt cho Listener A/B và profile trình duyệt riêng. Dùng danh tính riêng cho lockout. Không ghi mật khẩu, cookie, refresh token hay secret vào tài liệu/evidence.
- Chỉ seed hoặc sửa dữ liệu trong DB thử dùng một lần. Với QA-26, dùng đúng `qa-owner`/`qa-member`, playlist 26, bài 90/91 và session riêng khớp fixture; thiếu session thì ghi Bị chặn, test bị skip là Chưa chạy.
- Ca OAuth/Gemini cần cấu hình nhà cung cấp được duyệt. Không dùng fixture hoặc fallback thay kết quả live-provider. Ca lịch sử/analytics phải đối chiếu UI/API và chỉ các hàng do ca tạo.
- Trước khi chạy, chờ Huy duyệt bộ theo UC. Ghi Pass/Fail/Bị chặn/Chưa chạy riêng cho từng mã; nối Fail với bug và SHA.

## Phân bổ

| Nhóm | Wave 1 | Wave 2 | Tổng |
| --- | ---: | ---: | ---: |
| 010 · Authentication | 9 UC / 90 ca | 0 UC / 0 ca | 9 UC / 90 ca |
| 060 · Playlists | 7 UC / 70 ca | 9 UC / 90 ca | 16 UC / 160 ca |
| 070 · Listening History | 3 UC / 30 ca | 4 UC / 40 ca | 7 UC / 70 ca |
| **Tổng** | **19 UC / 190 ca** | **13 UC / 130 ca** | **32 UC / 320 ca** |

## UC-010-001 · Register With Email

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-001-register-with-email.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 011, Test Case 1: đăng ký thành công và lỗi validation. Tách kiểm tra consent, email trùng, password strength và lỗi DB; không lưu account khi fail.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-001-01"></a>`PA5-TC-010-001-01` | Dịch vụ thật | Successful flow: Use the Register With Email fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-001-02"></a>`PA5-TC-010-001-02` | Dịch vụ thật | Required input: Use the Register With Email fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-001-03"></a>`PA5-TC-010-001-03` | Dịch vụ thật | Invalid format: Use the Register With Email fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-001-04"></a>`PA5-TC-010-001-04` | Dịch vụ thật | Boundary value: Use the Register With Email fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-001-05"></a>`PA5-TC-010-001-05` | Dịch vụ thật | Duplicate or linked identity: Use the Register With Email fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-001-06"></a>`PA5-TC-010-001-06` | Dịch vụ thật | Authentication failure: Use the Register With Email fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-001-07"></a>`PA5-TC-010-001-07` | Dịch vụ thật | Role and account isolation: Use the Register With Email fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-001-08"></a>`PA5-TC-010-001-08` | Dịch vụ thật | Session lifecycle: Use the Register With Email fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-001-09"></a>`PA5-TC-010-001-09` | Fixture | Dependency unavailable: Use the Register With Email fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-001-10"></a>`PA5-TC-010-001-10` | Fallback | Recovery and readback: Use the Register With Email fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-002 · Login With Email

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-002-login-with-email.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 011, Test Case 2–3: login/lockout và role redirect. Bổ sung sai mật khẩu, ranh giới số lần thử, reload phiên và tách trạng thái tài khoản.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-002-01"></a>`PA5-TC-010-002-01` | Dịch vụ thật | Successful flow: Use the Login With Email fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-002-02"></a>`PA5-TC-010-002-02` | Fixture | Required input: Use the Login With Email fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-002-03"></a>`PA5-TC-010-002-03` | Dịch vụ thật | Invalid format: Use the Login With Email fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-002-04"></a>`PA5-TC-010-002-04` | Dịch vụ thật | Boundary value: Use the Login With Email fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-002-05"></a>`PA5-TC-010-002-05` | Fixture | Duplicate or linked identity: Use the Login With Email fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-002-06"></a>`PA5-TC-010-002-06` | Fixture | Authentication failure: Use the Login With Email fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-002-07"></a>`PA5-TC-010-002-07` | Dịch vụ thật | Role and account isolation: Use the Login With Email fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-002-08"></a>`PA5-TC-010-002-08` | Dịch vụ thật | Session lifecycle: Use the Login With Email fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-002-09"></a>`PA5-TC-010-002-09` | Dịch vụ thật | Dependency unavailable: Use the Login With Email fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-002-10"></a>`PA5-TC-010-002-10` | Fixture | Recovery and readback: Use the Login With Email fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-003 · Recover Password

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-003-recover-password.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC recovery và đặc tả 011. Tách email không tồn tại, yêu cầu reset hợp lệ, token hết hạn/đã dùng và xác nhận không tiết lộ account.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-003-01"></a>`PA5-TC-010-003-01` | Dịch vụ thật · nhà cung cấp thật | Successful flow: Use the Recover Password fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-003-02"></a>`PA5-TC-010-003-02` | Dịch vụ thật | Required input: Use the Recover Password fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-003-03"></a>`PA5-TC-010-003-03` | Dịch vụ thật | Invalid format: Use the Recover Password fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-003-04"></a>`PA5-TC-010-003-04` | Fixture | Boundary value: Use the Recover Password fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-003-05"></a>`PA5-TC-010-003-05` | Fixture | Duplicate or linked identity: Use the Recover Password fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-003-06"></a>`PA5-TC-010-003-06` | Fixture | Authentication failure: Use the Recover Password fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-003-07"></a>`PA5-TC-010-003-07` | Fixture | Role and account isolation: Use the Recover Password fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-003-08"></a>`PA5-TC-010-003-08` | Dịch vụ thật | Session lifecycle: Use the Recover Password fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-003-09"></a>`PA5-TC-010-003-09` | Dịch vụ thật | Dependency unavailable: Use the Recover Password fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-003-10"></a>`PA5-TC-010-003-10` | Fallback | Recovery and readback: Use the Recover Password fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-004 · Login With Google

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-004-login-with-google.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu flow OAuth Google trong UC/spec 012. Kiểm callback thành công, cancel/deny, account đã liên kết, provider outage và session/readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-004-01"></a>`PA5-TC-010-004-01` | Dịch vụ thật · nhà cung cấp thật | Successful flow: Use the Login With Google fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-004-02"></a>`PA5-TC-010-004-02` | Dịch vụ thật · nhà cung cấp thật | Required input: Use the Login With Google fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-004-03"></a>`PA5-TC-010-004-03` | Dịch vụ thật · nhà cung cấp thật | Invalid format: Use the Login With Google fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-004-04"></a>`PA5-TC-010-004-04` | Dịch vụ thật · nhà cung cấp thật | Boundary value: Use the Login With Google fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-004-05"></a>`PA5-TC-010-004-05` | Fixture | Duplicate or linked identity: Use the Login With Google fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-004-06"></a>`PA5-TC-010-004-06` | Fixture | Authentication failure: Use the Login With Google fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-004-07"></a>`PA5-TC-010-004-07` | Fixture | Role and account isolation: Use the Login With Google fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-004-08"></a>`PA5-TC-010-004-08` | Fixture | Session lifecycle: Use the Login With Google fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-004-09"></a>`PA5-TC-010-004-09` | Fallback | Dependency unavailable: Use the Login With Google fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-004-10"></a>`PA5-TC-010-004-10` | Dịch vụ thật · nhà cung cấp thật | Recovery and readback: Use the Login With Google fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-005 · Login With Facebook

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-005-login-with-facebook.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu flow OAuth Facebook trong UC/spec 012. Kiểm callback thành công, cancel/deny, account đã liên kết, provider outage và session/readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-005-01"></a>`PA5-TC-010-005-01` | Dịch vụ thật · nhà cung cấp thật | Successful flow: Use the Login With Facebook fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-005-02"></a>`PA5-TC-010-005-02` | Dịch vụ thật · nhà cung cấp thật | Required input: Use the Login With Facebook fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-005-03"></a>`PA5-TC-010-005-03` | Dịch vụ thật · nhà cung cấp thật | Invalid format: Use the Login With Facebook fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-005-04"></a>`PA5-TC-010-005-04` | Dịch vụ thật · nhà cung cấp thật | Boundary value: Use the Login With Facebook fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-005-05"></a>`PA5-TC-010-005-05` | Fixture | Duplicate or linked identity: Use the Login With Facebook fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-005-06"></a>`PA5-TC-010-005-06` | Fixture | Authentication failure: Use the Login With Facebook fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-005-07"></a>`PA5-TC-010-005-07` | Fixture | Role and account isolation: Use the Login With Facebook fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-005-08"></a>`PA5-TC-010-005-08` | Fallback | Session lifecycle: Use the Login With Facebook fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-005-09"></a>`PA5-TC-010-005-09` | Fixture | Dependency unavailable: Use the Login With Facebook fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-005-10"></a>`PA5-TC-010-005-10` | Dịch vụ thật · nhà cung cấp thật | Recovery and readback: Use the Login With Facebook fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-006 · Logout

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-006-logout.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC logout và session quickstart 013. Kiểm thu hồi session, xóa profile/private queue phía client, reload/back navigation và không lộ dữ liệu user cũ.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-006-01"></a>`PA5-TC-010-006-01` | Dịch vụ thật | Successful flow: Use the Logout fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-006-02"></a>`PA5-TC-010-006-02` | Dịch vụ thật | Required input: Use the Logout fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-006-03"></a>`PA5-TC-010-006-03` | Dịch vụ thật | Invalid format: Use the Logout fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-006-04"></a>`PA5-TC-010-006-04` | Dịch vụ thật | Boundary value: Use the Logout fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-006-05"></a>`PA5-TC-010-006-05` | Dịch vụ thật | Duplicate or linked identity: Use the Logout fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-006-06"></a>`PA5-TC-010-006-06` | Dịch vụ thật | Authentication failure: Use the Logout fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-006-07"></a>`PA5-TC-010-006-07` | Fixture | Role and account isolation: Use the Logout fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-006-08"></a>`PA5-TC-010-006-08` | Fallback | Session lifecycle: Use the Logout fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-006-09"></a>`PA5-TC-010-006-09` | Dịch vụ thật | Dependency unavailable: Use the Logout fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-006-10"></a>`PA5-TC-010-006-10` | Dịch vụ thật | Recovery and readback: Use the Logout fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-007 · View Active Sessions

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-007-view-active-sessions.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC active sessions và session quickstart 013. Kiểm list của owner, thiết bị/phiên hiện tại, revoke một phiên, trạng thái stale và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-007-01"></a>`PA5-TC-010-007-01` | Dịch vụ thật | Successful flow: Use the View Active Sessions fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-007-02"></a>`PA5-TC-010-007-02` | Dịch vụ thật | Required input: Use the View Active Sessions fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-007-03"></a>`PA5-TC-010-007-03` | Dịch vụ thật | Invalid format: Use the View Active Sessions fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-007-04"></a>`PA5-TC-010-007-04` | Dịch vụ thật | Boundary value: Use the View Active Sessions fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-007-05"></a>`PA5-TC-010-007-05` | Dịch vụ thật | Duplicate or linked identity: Use the View Active Sessions fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-007-06"></a>`PA5-TC-010-007-06` | Fixture | Authentication failure: Use the View Active Sessions fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-007-07"></a>`PA5-TC-010-007-07` | Dịch vụ thật | Role and account isolation: Use the View Active Sessions fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-007-08"></a>`PA5-TC-010-007-08` | Dịch vụ thật | Session lifecycle: Use the View Active Sessions fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-007-09"></a>`PA5-TC-010-007-09` | Fallback | Dependency unavailable: Use the View Active Sessions fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-007-10"></a>`PA5-TC-010-007-10` | Dịch vụ thật | Recovery and readback: Use the View Active Sessions fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-008 · Logout All Devices

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-008-logout-all-devices.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC logout-all và session quickstart 013. Kiểm revoke mọi phiên, access token cũ, phiên mới sau login và readback danh sách session.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-008-01"></a>`PA5-TC-010-008-01` | Dịch vụ thật | Successful flow: Use the Logout All Devices fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-008-02"></a>`PA5-TC-010-008-02` | Dịch vụ thật | Required input: Use the Logout All Devices fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-008-03"></a>`PA5-TC-010-008-03` | Dịch vụ thật | Invalid format: Use the Logout All Devices fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-008-04"></a>`PA5-TC-010-008-04` | Dịch vụ thật | Boundary value: Use the Logout All Devices fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-008-05"></a>`PA5-TC-010-008-05` | Dịch vụ thật | Duplicate or linked identity: Use the Logout All Devices fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-008-06"></a>`PA5-TC-010-008-06` | Dịch vụ thật | Authentication failure: Use the Logout All Devices fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-008-07"></a>`PA5-TC-010-008-07` | Fixture | Role and account isolation: Use the Logout All Devices fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-008-08"></a>`PA5-TC-010-008-08` | Fixture | Session lifecycle: Use the Logout All Devices fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-008-09"></a>`PA5-TC-010-008-09` | Fallback | Dependency unavailable: Use the Logout All Devices fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-008-10"></a>`PA5-TC-010-008-10` | Dịch vụ thật | Recovery and readback: Use the Logout All Devices fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-010-009 · Unlink Oauth Provider

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-009-unlink-oauth-provider.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trạng thái ban đầu theo UC; dùng visitor/listener thử riêng, email alias disposable và DB thử. Ca provider/session dùng cấu hình thử được duyệt; cô lập lockout khỏi A/B.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC unlink provider với quy tắc account-link trong spec 012. Kiểm provider linked/unlinked, phương thức đăng nhập còn lại, unauthorized và lỗi persistence.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-009-01"></a>`PA5-TC-010-009-01` | Dịch vụ thật · nhà cung cấp thật | Successful flow: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. |
| <a id="pa5-tc-010-009-02"></a>`PA5-TC-010-009-02` | Dịch vụ thật · nhà cung cấp thật | Required input: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. |
| <a id="pa5-tc-010-009-03"></a>`PA5-TC-010-009-03` | Dịch vụ thật | Invalid format: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. |
| <a id="pa5-tc-010-009-04"></a>`PA5-TC-010-009-04` | Dịch vụ thật | Boundary value: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. |
| <a id="pa5-tc-010-009-05"></a>`PA5-TC-010-009-05` | Dịch vụ thật | Duplicate or linked identity: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. |
| <a id="pa5-tc-010-009-06"></a>`PA5-TC-010-009-06` | Fixture | Authentication failure: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. |
| <a id="pa5-tc-010-009-07"></a>`PA5-TC-010-009-07` | Dịch vụ thật · nhà cung cấp thật | Role and account isolation: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. |
| <a id="pa5-tc-010-009-08"></a>`PA5-TC-010-009-08` | Dịch vụ thật | Session lifecycle: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. |
| <a id="pa5-tc-010-009-09"></a>`PA5-TC-010-009-09` | Fallback | Dependency unavailable: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. |
| <a id="pa5-tc-010-009-10"></a>`PA5-TC-010-009-10` | Dịch vụ thật · nhà cung cấp thật | Recovery and readback: Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. |

## UC-060-001 · View Playlists In Library

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-001-view-playlists-in-library.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061 và UC library list: danh sách owner, rỗng, phân trang/refresh nếu có, private/public state và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-001-01"></a>`PA5-TC-060-001-01` | Dịch vụ thật | Successful flow: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-001-02"></a>`PA5-TC-060-001-02` | Dịch vụ thật | Empty or missing target: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-001-03"></a>`PA5-TC-060-001-03` | Dịch vụ thật | Field and collection boundaries: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-001-04"></a>`PA5-TC-060-001-04` | Dịch vụ thật | Duplicate and idempotency: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-001-05"></a>`PA5-TC-060-001-05` | Dịch vụ thật | Permission boundary: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-001-06"></a>`PA5-TC-060-001-06` | Dịch vụ thật | Concurrent revision: Use the View Playlists In Library fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-001-07"></a>`PA5-TC-060-001-07` | Dịch vụ thật | Unavailable item: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-001-08"></a>`PA5-TC-060-001-08` | Dịch vụ thật | Persisted readback: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-001-09"></a>`PA5-TC-060-001-09` | Fixture | Dependency failure and retry: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-001-10"></a>`PA5-TC-060-001-10` | Fallback | Cross-account privacy: Use the View Playlists In Library fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-002 · Create Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-002-create-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, create flow: title/description, giới hạn 80/300, private default, cover, validation, retry và readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-002-01"></a>`PA5-TC-060-002-01` | Dịch vụ thật | Successful flow: Use the Create Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-002-02"></a>`PA5-TC-060-002-02` | Dịch vụ thật | Empty or missing target: Use the Create Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-002-03"></a>`PA5-TC-060-002-03` | Dịch vụ thật | Field and collection boundaries: Use the Create Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-002-04"></a>`PA5-TC-060-002-04` | Dịch vụ thật | Duplicate and idempotency: Use the Create Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-002-05"></a>`PA5-TC-060-002-05` | Dịch vụ thật | Permission boundary: Use the Create Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-002-06"></a>`PA5-TC-060-002-06` | Dịch vụ thật | Concurrent revision: Use the Create Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-002-07"></a>`PA5-TC-060-002-07` | Dịch vụ thật | Unavailable item: Use the Create Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-002-08"></a>`PA5-TC-060-002-08` | Dịch vụ thật | Persisted readback: Use the Create Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-002-09"></a>`PA5-TC-060-002-09` | Fixture | Dependency failure and retry: Use the Create Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-002-10"></a>`PA5-TC-060-002-10` | Fallback | Cross-account privacy: Use the Create Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-003 · View Playlist Details

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-003-view-playlist-details.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, detail/visibility flows: public, owner-private, unrelated listener, missing playlist và metadata/count readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-003-01"></a>`PA5-TC-060-003-01` | Dịch vụ thật | Successful flow: Use the View Playlist Details fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-003-02"></a>`PA5-TC-060-003-02` | Dịch vụ thật | Empty or missing target: Use the View Playlist Details fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-003-03"></a>`PA5-TC-060-003-03` | Dịch vụ thật | Field and collection boundaries: Use the View Playlist Details fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-003-04"></a>`PA5-TC-060-003-04` | Dịch vụ thật | Duplicate and idempotency: Use the View Playlist Details fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-003-05"></a>`PA5-TC-060-003-05` | Dịch vụ thật | Permission boundary: Use the View Playlist Details fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-003-06"></a>`PA5-TC-060-003-06` | Fixture | Concurrent revision: Use the View Playlist Details fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-003-07"></a>`PA5-TC-060-003-07` | Dịch vụ thật | Unavailable item: Use the View Playlist Details fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-003-08"></a>`PA5-TC-060-003-08` | Dịch vụ thật | Persisted readback: Use the View Playlist Details fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-003-09"></a>`PA5-TC-060-003-09` | Dịch vụ thật | Dependency failure and retry: Use the View Playlist Details fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-003-10"></a>`PA5-TC-060-003-10` | Fallback | Cross-account privacy: Use the View Playlist Details fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-004 · Edit Playlist Metadata

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-004-edit-playlist-metadata.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, edit metadata: owner update, boundary/invalid values, non-owner denial, conflict và persistence sau reload.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-004-01"></a>`PA5-TC-060-004-01` | Dịch vụ thật | Successful flow: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-004-02"></a>`PA5-TC-060-004-02` | Dịch vụ thật | Empty or missing target: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-004-03"></a>`PA5-TC-060-004-03` | Dịch vụ thật | Field and collection boundaries: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-004-04"></a>`PA5-TC-060-004-04` | Dịch vụ thật | Duplicate and idempotency: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-004-05"></a>`PA5-TC-060-004-05` | Dịch vụ thật | Permission boundary: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-004-06"></a>`PA5-TC-060-004-06` | Dịch vụ thật | Concurrent revision: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-004-07"></a>`PA5-TC-060-004-07` | Dịch vụ thật | Unavailable item: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-004-08"></a>`PA5-TC-060-004-08` | Dịch vụ thật | Persisted readback: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-004-09"></a>`PA5-TC-060-004-09` | Dịch vụ thật | Dependency failure and retry: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-004-10"></a>`PA5-TC-060-004-10` | Fallback | Cross-account privacy: Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-005 · Delete Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-005-delete-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, delete flow: confirm/cancel, owner permission, deleted resource readback và không xóa nhầm playlist khác.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-005-01"></a>`PA5-TC-060-005-01` | Dịch vụ thật | Successful flow: Use the Delete Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-005-02"></a>`PA5-TC-060-005-02` | Dịch vụ thật | Empty or missing target: Use the Delete Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-005-03"></a>`PA5-TC-060-005-03` | Dịch vụ thật | Field and collection boundaries: Use the Delete Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-005-04"></a>`PA5-TC-060-005-04` | Dịch vụ thật | Duplicate and idempotency: Use the Delete Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-005-05"></a>`PA5-TC-060-005-05` | Dịch vụ thật | Permission boundary: Use the Delete Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-005-06"></a>`PA5-TC-060-005-06` | Dịch vụ thật | Concurrent revision: Use the Delete Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-005-07"></a>`PA5-TC-060-005-07` | Dịch vụ thật | Unavailable item: Use the Delete Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-005-08"></a>`PA5-TC-060-005-08` | Fixture | Persisted readback: Use the Delete Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-005-09"></a>`PA5-TC-060-005-09` | Fixture | Dependency failure and retry: Use the Delete Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-005-10"></a>`PA5-TC-060-005-10` | Fallback | Cross-account privacy: Use the Delete Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-006 · Bookmark Public Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-006-bookmark-public-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, bookmark public playlist: public/private boundary, repeat save, remove bookmark, library readback và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-006-01"></a>`PA5-TC-060-006-01` | Dịch vụ thật | Successful flow: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-006-02"></a>`PA5-TC-060-006-02` | Dịch vụ thật | Empty or missing target: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-006-03"></a>`PA5-TC-060-006-03` | Dịch vụ thật | Field and collection boundaries: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-006-04"></a>`PA5-TC-060-006-04` | Dịch vụ thật | Duplicate and idempotency: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-006-05"></a>`PA5-TC-060-006-05` | Dịch vụ thật | Permission boundary: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-006-06"></a>`PA5-TC-060-006-06` | Fixture | Concurrent revision: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-006-07"></a>`PA5-TC-060-006-07` | Fixture | Unavailable item: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-006-08"></a>`PA5-TC-060-006-08` | Dịch vụ thật | Persisted readback: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-006-09"></a>`PA5-TC-060-006-09` | Dịch vụ thật | Dependency failure and retry: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-006-10"></a>`PA5-TC-060-006-10` | Fallback | Cross-account privacy: Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-007 · Add Songs To Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-007-add-songs-to-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, add-song flows: playable item, duplicate, unavailable item, permission, totals/duration, two-session edit và persisted order.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-007-01"></a>`PA5-TC-060-007-01` | Dịch vụ thật | Successful flow: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-007-02"></a>`PA5-TC-060-007-02` | Dịch vụ thật | Empty or missing target: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-007-03"></a>`PA5-TC-060-007-03` | Dịch vụ thật | Field and collection boundaries: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-007-04"></a>`PA5-TC-060-007-04` | Dịch vụ thật | Duplicate and idempotency: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-007-05"></a>`PA5-TC-060-007-05` | Dịch vụ thật | Permission boundary: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-007-06"></a>`PA5-TC-060-007-06` | Dịch vụ thật | Concurrent revision: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-007-07"></a>`PA5-TC-060-007-07` | Fixture | Unavailable item: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-007-08"></a>`PA5-TC-060-007-08` | Dịch vụ thật | Persisted readback: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-007-09"></a>`PA5-TC-060-007-09` | Fixture | Dependency failure and retry: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-007-10"></a>`PA5-TC-060-007-10` | Fallback | Cross-account privacy: Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-008 · Remove Song From Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-008-remove-song-from-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, remove-song flows: present/missing item, owner/editor, denied write, derived count/duration and readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-008-01"></a>`PA5-TC-060-008-01` | Dịch vụ thật | Successful flow: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-008-02"></a>`PA5-TC-060-008-02` | Dịch vụ thật | Empty or missing target: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-008-03"></a>`PA5-TC-060-008-03` | Dịch vụ thật | Field and collection boundaries: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-008-04"></a>`PA5-TC-060-008-04` | Dịch vụ thật | Duplicate and idempotency: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-008-05"></a>`PA5-TC-060-008-05` | Dịch vụ thật | Permission boundary: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-008-06"></a>`PA5-TC-060-008-06` | Fixture | Concurrent revision: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-008-07"></a>`PA5-TC-060-008-07` | Dịch vụ thật | Unavailable item: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-008-08"></a>`PA5-TC-060-008-08` | Fixture | Persisted readback: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-008-09"></a>`PA5-TC-060-008-09` | Dịch vụ thật | Dependency failure and retry: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-008-10"></a>`PA5-TC-060-008-10` | Fallback | Cross-account privacy: Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-009 · Reorder Songs In Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-009-reorder-songs-in-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, reorder flows: valid order, stale revision, concurrent A/B write, denied editor and order after reload.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-009-01"></a>`PA5-TC-060-009-01` | Dịch vụ thật | Successful flow: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-009-02"></a>`PA5-TC-060-009-02` | Dịch vụ thật | Empty or missing target: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-009-03"></a>`PA5-TC-060-009-03` | Dịch vụ thật | Field and collection boundaries: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-009-04"></a>`PA5-TC-060-009-04` | Dịch vụ thật | Duplicate and idempotency: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-009-05"></a>`PA5-TC-060-009-05` | Dịch vụ thật | Permission boundary: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-009-06"></a>`PA5-TC-060-009-06` | Fixture | Concurrent revision: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-009-07"></a>`PA5-TC-060-009-07` | Fixture | Unavailable item: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-009-08"></a>`PA5-TC-060-009-08` | Fixture | Persisted readback: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-009-09"></a>`PA5-TC-060-009-09` | Dịch vụ thật | Dependency failure and retry: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-009-10"></a>`PA5-TC-060-009-10` | Fallback | Cross-account privacy: Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-010 · Toggle Like Song

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-010-toggle-like-song.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062, like toggle: like/unlike transition, repeated action, Liked Songs synchronization, auth boundary and reload state.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-010-01"></a>`PA5-TC-060-010-01` | Dịch vụ thật | Successful flow: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-010-02"></a>`PA5-TC-060-010-02` | Dịch vụ thật | Empty or missing target: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-010-03"></a>`PA5-TC-060-010-03` | Dịch vụ thật | Field and collection boundaries: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-010-04"></a>`PA5-TC-060-010-04` | Dịch vụ thật | Duplicate and idempotency: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-010-05"></a>`PA5-TC-060-010-05` | Dịch vụ thật | Permission boundary: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-010-06"></a>`PA5-TC-060-010-06` | Dịch vụ thật | Concurrent revision: Use the Toggle Like Song fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-010-07"></a>`PA5-TC-060-010-07` | Dịch vụ thật | Unavailable item: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-010-08"></a>`PA5-TC-060-010-08` | Fixture | Persisted readback: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-010-09"></a>`PA5-TC-060-010-09` | Fixture | Dependency failure and retry: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-010-10"></a>`PA5-TC-060-010-10` | Fallback | Cross-account privacy: Use the Toggle Like Song fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-011 · Enable Collaboration On Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-011-enable-collaboration-on-playlist.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, collaboration state: owner enable/disable, public visibility, member write boundary, repeated toggle and readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-011-01"></a>`PA5-TC-060-011-01` | Dịch vụ thật | Successful flow: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-011-02"></a>`PA5-TC-060-011-02` | Dịch vụ thật | Empty or missing target: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-011-03"></a>`PA5-TC-060-011-03` | Dịch vụ thật | Field and collection boundaries: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-011-04"></a>`PA5-TC-060-011-04` | Dịch vụ thật | Duplicate and idempotency: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-011-05"></a>`PA5-TC-060-011-05` | Dịch vụ thật | Permission boundary: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-011-06"></a>`PA5-TC-060-011-06` | Dịch vụ thật | Concurrent revision: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-011-07"></a>`PA5-TC-060-011-07` | Dịch vụ thật | Unavailable item: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-011-08"></a>`PA5-TC-060-011-08` | Fixture | Persisted readback: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-011-09"></a>`PA5-TC-060-011-09` | Fixture | Dependency failure and retry: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-011-10"></a>`PA5-TC-060-011-10` | Fallback | Cross-account privacy: Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-012 · Invite Collaborators

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-012-invite-collaborators.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, invitations: registered/unknown email, duplicate invite, immediate access, owner-only invite and two-session readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-012-01"></a>`PA5-TC-060-012-01` | Dịch vụ thật | Successful flow: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-012-02"></a>`PA5-TC-060-012-02` | Dịch vụ thật | Empty or missing target: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-012-03"></a>`PA5-TC-060-012-03` | Dịch vụ thật | Field and collection boundaries: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-012-04"></a>`PA5-TC-060-012-04` | Dịch vụ thật | Duplicate and idempotency: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-012-05"></a>`PA5-TC-060-012-05` | Dịch vụ thật | Permission boundary: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-012-06"></a>`PA5-TC-060-012-06` | Dịch vụ thật | Concurrent revision: Use the Invite Collaborators fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-012-07"></a>`PA5-TC-060-012-07` | Dịch vụ thật | Unavailable item: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-012-08"></a>`PA5-TC-060-012-08` | Fixture | Persisted readback: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-012-09"></a>`PA5-TC-060-012-09` | Fixture | Dependency failure and retry: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-012-10"></a>`PA5-TC-060-012-10` | Fallback | Cross-account privacy: Use the Invite Collaborators fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-013 · Manage Collaborators

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-013-manage-collaborators.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, member management: list/revoke, owner-only controls, stale member write denial and membership readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-013-01"></a>`PA5-TC-060-013-01` | Dịch vụ thật | Successful flow: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-013-02"></a>`PA5-TC-060-013-02` | Dịch vụ thật | Empty or missing target: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-013-03"></a>`PA5-TC-060-013-03` | Dịch vụ thật | Field and collection boundaries: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-013-04"></a>`PA5-TC-060-013-04` | Dịch vụ thật | Duplicate and idempotency: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-013-05"></a>`PA5-TC-060-013-05` | Dịch vụ thật | Permission boundary: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-013-06"></a>`PA5-TC-060-013-06` | Dịch vụ thật | Concurrent revision: Use the Manage Collaborators fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-013-07"></a>`PA5-TC-060-013-07` | Fixture | Unavailable item: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-013-08"></a>`PA5-TC-060-013-08` | Fixture | Persisted readback: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-013-09"></a>`PA5-TC-060-013-09` | Dịch vụ thật | Dependency failure and retry: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-013-10"></a>`PA5-TC-060-013-10` | Fallback | Cross-account privacy: Use the Manage Collaborators fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-014 · View Collaborative Playlist Details

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-014-view-collaborative-playlist-details.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, collaborative detail: public read, member edit, contribution attribution, revision/readback and unrelated-user boundary.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-014-01"></a>`PA5-TC-060-014-01` | Dịch vụ thật | Successful flow: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-014-02"></a>`PA5-TC-060-014-02` | Dịch vụ thật | Empty or missing target: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-014-03"></a>`PA5-TC-060-014-03` | Dịch vụ thật | Field and collection boundaries: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-014-04"></a>`PA5-TC-060-014-04` | Dịch vụ thật | Duplicate and idempotency: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-014-05"></a>`PA5-TC-060-014-05` | Dịch vụ thật | Permission boundary: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-014-06"></a>`PA5-TC-060-014-06` | Dịch vụ thật | Concurrent revision: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-014-07"></a>`PA5-TC-060-014-07` | Fixture | Unavailable item: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-014-08"></a>`PA5-TC-060-014-08` | Dịch vụ thật | Persisted readback: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-014-09"></a>`PA5-TC-060-014-09` | Fixture | Dependency failure and retry: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-014-10"></a>`PA5-TC-060-014-10` | Fallback | Cross-account privacy: Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-015 · Play Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-015-play-playlist.md) · Nhóm `060` · [Spec Kit `063`](../../../../specs/060-playlist-management/063-playlist-playback/spec.md) · [Quickstart](../../../../specs/060-playlist-management/063-playlist-playback/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 063, playlist playback: start, shuffle, selected track, append, unavailable/empty playlist and playback context.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-015-01"></a>`PA5-TC-060-015-01` | Dịch vụ thật | Successful flow: Use the Play Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-015-02"></a>`PA5-TC-060-015-02` | Dịch vụ thật | Empty or missing target: Use the Play Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-015-03"></a>`PA5-TC-060-015-03` | Dịch vụ thật | Field and collection boundaries: Use the Play Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-015-04"></a>`PA5-TC-060-015-04` | Dịch vụ thật | Duplicate and idempotency: Use the Play Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-015-05"></a>`PA5-TC-060-015-05` | Dịch vụ thật | Permission boundary: Use the Play Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-015-06"></a>`PA5-TC-060-015-06` | Dịch vụ thật | Concurrent revision: Use the Play Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-015-07"></a>`PA5-TC-060-015-07` | Dịch vụ thật | Unavailable item: Use the Play Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-015-08"></a>`PA5-TC-060-015-08` | Dịch vụ thật | Persisted readback: Use the Play Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-015-09"></a>`PA5-TC-060-015-09` | Fixture | Dependency failure and retry: Use the Play Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-015-10"></a>`PA5-TC-060-015-10` | Fallback | Cross-account privacy: Use the Play Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-060-016 · Generate Ai Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-016-generate-ai-playlist.md) · Nhóm `060` · [Spec Kit `064`](../../../../specs/060-playlist-management/064-ai-playlist-generation/spec.md) · [Quickstart](../../../../specs/060-playlist-management/064-ai-playlist-generation/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Playlist/catalog disposable theo UC, có ID bài và quyền ghi trong fixture. Với UC cộng tác, A là owner và B là collaborator trong hai profile/session độc lập; kiểm revision và readback.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 064 scenarios 1–7: 200-char prompt, 10–20 playable tracks with rationale, preview/refine/save, private readback, no match and manual fallback. Keep Gemini live separate from fallback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-016-01"></a>`PA5-TC-060-016-01` | Gemini thật | Successful flow: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. |
| <a id="pa5-tc-060-016-02"></a>`PA5-TC-060-016-02` | Gemini thật | Empty or missing target: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. |
| <a id="pa5-tc-060-016-03"></a>`PA5-TC-060-016-03` | Fixture | Field and collection boundaries: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. |
| <a id="pa5-tc-060-016-04"></a>`PA5-TC-060-016-04` | Fixture | Duplicate and idempotency: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. |
| <a id="pa5-tc-060-016-05"></a>`PA5-TC-060-016-05` | Dịch vụ thật | Permission boundary: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. |
| <a id="pa5-tc-060-016-06"></a>`PA5-TC-060-016-06` | Fixture | Concurrent revision: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. |
| <a id="pa5-tc-060-016-07"></a>`PA5-TC-060-016-07` | Fixture | Unavailable item: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. |
| <a id="pa5-tc-060-016-08"></a>`PA5-TC-060-016-08` | Gemini thật | Persisted readback: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. |
| <a id="pa5-tc-060-016-09"></a>`PA5-TC-060-016-09` | Fixture | Dependency failure and retry: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. |
| <a id="pa5-tc-060-016-10"></a>`PA5-TC-060-016-10` | Fallback | Cross-account privacy: Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. |

## UC-070-001 · Record Track Play Event

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-001-record-track-play-event.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, record-event flow: 30-second threshold, short-track 90% rule, timestamp/owner, repeat event and persisted row.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-001-01"></a>`PA5-TC-070-001-01` | Dịch vụ thật | Qualifying event or normal range: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. |
| <a id="pa5-tc-070-001-02"></a>`PA5-TC-070-001-02` | Dịch vụ thật | Below threshold or empty data: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. |
| <a id="pa5-tc-070-001-03"></a>`PA5-TC-070-001-03` | Dịch vụ thật | Boundary and time window: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. |
| <a id="pa5-tc-070-001-04"></a>`PA5-TC-070-001-04` | Fixture | Ordering and pagination: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. |
| <a id="pa5-tc-070-001-05"></a>`PA5-TC-070-001-05` | Dịch vụ thật | Owner isolation: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. |
| <a id="pa5-tc-070-001-06"></a>`PA5-TC-070-001-06` | Dịch vụ thật | Removal or clear confirmation: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. |
| <a id="pa5-tc-070-001-07"></a>`PA5-TC-070-001-07` | Dịch vụ thật | Retention and expiry: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. |
| <a id="pa5-tc-070-001-08"></a>`PA5-TC-070-001-08` | Fixture | Analytics aggregation: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. |
| <a id="pa5-tc-070-001-09"></a>`PA5-TC-070-001-09` | Fallback | Persistence and downstream exclusion: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. |
| <a id="pa5-tc-070-001-10"></a>`PA5-TC-070-001-10` | Dịch vụ thật | Replay, retry and service error: Use the Record Track Play Event fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. |

## UC-070-002 · View Listening History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-002-view-listening-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, history list: newest-first, metadata, pagination, replay, empty state, owner boundary and stable page readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-002-01"></a>`PA5-TC-070-002-01` | Dịch vụ thật | Qualifying event or normal range: Use the View Listening History fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. |
| <a id="pa5-tc-070-002-02"></a>`PA5-TC-070-002-02` | Dịch vụ thật | Below threshold or empty data: Use the View Listening History fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. |
| <a id="pa5-tc-070-002-03"></a>`PA5-TC-070-002-03` | Dịch vụ thật | Boundary and time window: Use the View Listening History fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. |
| <a id="pa5-tc-070-002-04"></a>`PA5-TC-070-002-04` | Dịch vụ thật | Ordering and pagination: Use the View Listening History fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. |
| <a id="pa5-tc-070-002-05"></a>`PA5-TC-070-002-05` | Dịch vụ thật | Owner isolation: Use the View Listening History fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. |
| <a id="pa5-tc-070-002-06"></a>`PA5-TC-070-002-06` | Dịch vụ thật | Removal or clear confirmation: Use the View Listening History fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. |
| <a id="pa5-tc-070-002-07"></a>`PA5-TC-070-002-07` | Fixture | Retention and expiry: Use the View Listening History fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. |
| <a id="pa5-tc-070-002-08"></a>`PA5-TC-070-002-08` | Fixture | Analytics aggregation: Use the View Listening History fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. |
| <a id="pa5-tc-070-002-09"></a>`PA5-TC-070-002-09` | Dịch vụ thật | Persistence and downstream exclusion: Use the View Listening History fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. |
| <a id="pa5-tc-070-002-10"></a>`PA5-TC-070-002-10` | Fallback | Replay, retry and service error: Use the View Listening History fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. |

## UC-070-003 · Delete History Record

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-003-delete-history-record.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC delete-one-history-record: own row, missing/other-owner row, repeat delete và loại khỏi analytics sau readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-003-01"></a>`PA5-TC-070-003-01` | Dịch vụ thật | Qualifying event or normal range: Use the Delete History Record fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. |
| <a id="pa5-tc-070-003-02"></a>`PA5-TC-070-003-02` | Dịch vụ thật | Below threshold or empty data: Use the Delete History Record fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. |
| <a id="pa5-tc-070-003-03"></a>`PA5-TC-070-003-03` | Dịch vụ thật | Boundary and time window: Use the Delete History Record fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. |
| <a id="pa5-tc-070-003-04"></a>`PA5-TC-070-003-04` | Dịch vụ thật | Ordering and pagination: Use the Delete History Record fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. |
| <a id="pa5-tc-070-003-05"></a>`PA5-TC-070-003-05` | Dịch vụ thật | Owner isolation: Use the Delete History Record fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. |
| <a id="pa5-tc-070-003-06"></a>`PA5-TC-070-003-06` | Dịch vụ thật | Removal or clear confirmation: Use the Delete History Record fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. |
| <a id="pa5-tc-070-003-07"></a>`PA5-TC-070-003-07` | Fixture | Retention and expiry: Use the Delete History Record fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. |
| <a id="pa5-tc-070-003-08"></a>`PA5-TC-070-003-08` | Fixture | Analytics aggregation: Use the Delete History Record fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. |
| <a id="pa5-tc-070-003-09"></a>`PA5-TC-070-003-09` | Dịch vụ thật | Persistence and downstream exclusion: Use the Delete History Record fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. |
| <a id="pa5-tc-070-003-10"></a>`PA5-TC-070-003-10` | Fallback | Replay, retry and service error: Use the Delete History Record fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. |

## UC-070-004 · Purge Entire History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-004-purge-entire-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, clear-history confirmation: cancel, confirm, owner-only scope, empty state and exclusion from personal statistics.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-004-01"></a>`PA5-TC-070-004-01` | Dịch vụ thật | Qualifying event or normal range: Use the Purge Entire History fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. |
| <a id="pa5-tc-070-004-02"></a>`PA5-TC-070-004-02` | Dịch vụ thật | Below threshold or empty data: Use the Purge Entire History fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. |
| <a id="pa5-tc-070-004-03"></a>`PA5-TC-070-004-03` | Dịch vụ thật | Boundary and time window: Use the Purge Entire History fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. |
| <a id="pa5-tc-070-004-04"></a>`PA5-TC-070-004-04` | Dịch vụ thật | Ordering and pagination: Use the Purge Entire History fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. |
| <a id="pa5-tc-070-004-05"></a>`PA5-TC-070-004-05` | Dịch vụ thật | Owner isolation: Use the Purge Entire History fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. |
| <a id="pa5-tc-070-004-06"></a>`PA5-TC-070-004-06` | Dịch vụ thật | Removal or clear confirmation: Use the Purge Entire History fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. |
| <a id="pa5-tc-070-004-07"></a>`PA5-TC-070-004-07` | Dịch vụ thật | Retention and expiry: Use the Purge Entire History fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. |
| <a id="pa5-tc-070-004-08"></a>`PA5-TC-070-004-08` | Fixture | Analytics aggregation: Use the Purge Entire History fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. |
| <a id="pa5-tc-070-004-09"></a>`PA5-TC-070-004-09` | Fixture | Persistence and downstream exclusion: Use the Purge Entire History fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. |
| <a id="pa5-tc-070-004-10"></a>`PA5-TC-070-004-10` | Fallback | Replay, retry and service error: Use the Purge Entire History fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. |

## UC-070-005 · View Duration Analytics

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-005-view-duration-analytics.md) · Nhóm `070` · [Spec Kit `072`](../../../../specs/070-listening-history/072-listening-duration-analytics/spec.md) · [Quickstart](../../../../specs/070-listening-history/072-listening-duration-analytics/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 072: 7/30/all-time windows, duration/top-five artists, daily totals, <30-second exclusion, deletion and owner isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-005-01"></a>`PA5-TC-070-005-01` | Dịch vụ thật | Qualifying event or normal range: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. |
| <a id="pa5-tc-070-005-02"></a>`PA5-TC-070-005-02` | Dịch vụ thật | Below threshold or empty data: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. |
| <a id="pa5-tc-070-005-03"></a>`PA5-TC-070-005-03` | Dịch vụ thật | Boundary and time window: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. |
| <a id="pa5-tc-070-005-04"></a>`PA5-TC-070-005-04` | Fixture | Ordering and pagination: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. |
| <a id="pa5-tc-070-005-05"></a>`PA5-TC-070-005-05` | Dịch vụ thật | Owner isolation: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. |
| <a id="pa5-tc-070-005-06"></a>`PA5-TC-070-005-06` | Dịch vụ thật | Removal or clear confirmation: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. |
| <a id="pa5-tc-070-005-07"></a>`PA5-TC-070-005-07` | Dịch vụ thật | Retention and expiry: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. |
| <a id="pa5-tc-070-005-08"></a>`PA5-TC-070-005-08` | Dịch vụ thật | Analytics aggregation: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. |
| <a id="pa5-tc-070-005-09"></a>`PA5-TC-070-005-09` | Fixture | Persistence and downstream exclusion: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. |
| <a id="pa5-tc-070-005-10"></a>`PA5-TC-070-005-10` | Fallback | Replay, retry and service error: Use the View Duration Analytics fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. |

## UC-070-006 · View Top Artists And Genres

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-006-view-top-artists-and-genres.md) · Nhóm `070` · [Spec Kit `073`](../../../../specs/070-listening-history/073-top-artists-and-genres/spec.md) · [Quickstart](../../../../specs/070-listening-history/073-top-artists-and-genres/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 073 scenarios 1–9: 7/30/365-day ranges, duration-first artist ranking, multi-genre counts, Other, top tracks/playback, deleted/short exclusion, empty state and responsive layout.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-006-01"></a>`PA5-TC-070-006-01` | Dịch vụ thật | Qualifying event or normal range: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. |
| <a id="pa5-tc-070-006-02"></a>`PA5-TC-070-006-02` | Dịch vụ thật | Below threshold or empty data: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. |
| <a id="pa5-tc-070-006-03"></a>`PA5-TC-070-006-03` | Dịch vụ thật | Boundary and time window: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. |
| <a id="pa5-tc-070-006-04"></a>`PA5-TC-070-006-04` | Dịch vụ thật | Ordering and pagination: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. |
| <a id="pa5-tc-070-006-05"></a>`PA5-TC-070-006-05` | Dịch vụ thật | Owner isolation: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. |
| <a id="pa5-tc-070-006-06"></a>`PA5-TC-070-006-06` | Fixture | Removal or clear confirmation: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. |
| <a id="pa5-tc-070-006-07"></a>`PA5-TC-070-006-07` | Fixture | Retention and expiry: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. |
| <a id="pa5-tc-070-006-08"></a>`PA5-TC-070-006-08` | Dịch vụ thật | Analytics aggregation: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. |
| <a id="pa5-tc-070-006-09"></a>`PA5-TC-070-006-09` | Dịch vụ thật | Persistence and downstream exclusion: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. |
| <a id="pa5-tc-070-006-10"></a>`PA5-TC-070-006-10` | Fallback | Replay, retry and service error: Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. |

## UC-070-007 · Purge Expired History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-007-purge-expired-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng ledger lịch sử do ca tạo với user, song, timestamp và thời lượng đã biết. Tạo dữ liệu hai phía ngưỡng/range; kiểm UI và API/readback trên DB disposable.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071 retention rule: 365-day cutoff, exact boundary, expired versus retained rows, account isolation and safe repeated purge.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-007-01"></a>`PA5-TC-070-007-01` | Fixture | Qualifying event or normal range: Use the Purge Expired History fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. |
| <a id="pa5-tc-070-007-02"></a>`PA5-TC-070-007-02` | Fixture | Below threshold or empty data: Use the Purge Expired History fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. |
| <a id="pa5-tc-070-007-03"></a>`PA5-TC-070-007-03` | Fixture | Boundary and time window: Use the Purge Expired History fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. |
| <a id="pa5-tc-070-007-04"></a>`PA5-TC-070-007-04` | Fixture | Ordering and pagination: Use the Purge Expired History fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. |
| <a id="pa5-tc-070-007-05"></a>`PA5-TC-070-007-05` | Fixture | Owner isolation: Use the Purge Expired History fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. |
| <a id="pa5-tc-070-007-06"></a>`PA5-TC-070-007-06` | Fixture | Removal or clear confirmation: Use the Purge Expired History fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. |
| <a id="pa5-tc-070-007-07"></a>`PA5-TC-070-007-07` | Fixture | Retention and expiry: Use the Purge Expired History fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. |
| <a id="pa5-tc-070-007-08"></a>`PA5-TC-070-007-08` | Fixture | Analytics aggregation: Use the Purge Expired History fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. |
| <a id="pa5-tc-070-007-09"></a>`PA5-TC-070-007-09` | Fixture | Persistence and downstream exclusion: Use the Purge Expired History fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. |
| <a id="pa5-tc-070-007-10"></a>`PA5-TC-070-007-10` | Fallback | Replay, retry and service error: Use the Purge Expired History fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. |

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
- [Mẫu test case](../../../../pa5/templates/test-case.md) · [QA-26](../../../../src/frontend/e2e/qa-regressions.spec.js) · [QA-26 fixture](../../../../src/backend/tests/fixtures/qa-playlist.sql).
