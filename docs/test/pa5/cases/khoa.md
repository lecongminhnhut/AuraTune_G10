# PA5-15 · Xác thực, playlist và lịch sử nghe

Mai Đăng Khoa · Người duyệt Nguyễn Thanh Huy · Bộ ca gồm 32 UC, 320 mã. [Test Plan](../test-plan.md) · Kết quả chạy được ghi tại `docs/test/pa5/results/khoa.md`.

## Cách chạy

Mỗi hàng là một ca độc lập. Mỗi UC ghi điều kiện, dữ liệu và nguồn Spec Kit phía trên bảng. Ghi SHA, migration, seed, tài khoản, profile, giờ UTC+7, chế độ thực tế và evidence đã lược thông tin nhạy cảm. Chế độ dự kiến không phải kết quả.

**Khởi động (E2).** Chạy ở thư mục gốc của repository:

```sh
node docs/test/pa5/local-stack/start.mjs --data khoa          # DB mới, năm tài khoản và data-khoa.sql
node docs/test/pa5/local-stack/start.mjs --keep --data khoa   # chạy lại với DB cũ và nạp lại data-khoa.sql
node docs/test/pa5/local-stack/start.mjs --sql "SELECT 1"     # cửa sổ thứ hai, khi hệ thống đang chạy
```

Sau `--sql` có thể là một câu SQL hoặc đường dẫn tới một tệp `.sql`. SQL có `$$` hoặc nhiều dòng thì lưu thành tệp ngoài repository rồi truyền tên tệp. Ghi câu SQL đã chạy vào evidence.

**Tài khoản.** `start.mjs` in ra một mật khẩu dùng chung cho năm tài khoản, chỉ có trên máy đang chạy. A là `pa5-listener-a@example.test`, B là `pa5-listener-b@example.test`, Artist là `pa5-artist-public@example.test`, Admin là `pa5-admin-demo@example.test`, Lockout là `pa5-lockout-demo@example.test`. Khách là profile chưa đăng nhập.

**Đặt lại dữ liệu.** Nếu ca trước đã sửa dữ liệu, dừng hệ thống bằng Ctrl+C, chạy lại với `--keep --data khoa` rồi F5 các profile. Lệnh này trả lại lịch sử của A và Artist, playlist 9400101 đến 9400106 và tổng lượt phát của các bài. Lệnh không trả lại lịch sử của B, Lockout và Admin, playlist có sẵn của seed, bài đã thích, phiên, mật khẩu và những gì ca đã tạo mới. Ca nào sửa những phần này thì có cách trả lại ghi trong ca hoặc trong công thức. Chạy không kèm `--keep` thì có DB mới hoàn toàn.

**Token và User-Agent.** Access token chỉ nằm trong bộ nhớ của trang và mỗi phiên gắn với User-Agent của trình duyệt đã đăng nhập. Vì vậy gọi API trong Console của đúng profile (công thức K2), không dùng curl hay Postman (trừ ca 010-007-03). Khởi động lại hệ thống thì token cũ hết hiệu lực, F5 để có token mới.

Ca “nhà cung cấp thật” cần môi trường E3. Thiếu E3 thì ghi `Bị chặn`. Trên E3, thay địa chỉ API trong K2 bằng địa chỉ của E3 và đọc DB bằng SQL editor của project staging.

- Dùng tài khoản thử tách biệt cho Listener A/B và profile trình duyệt riêng. Dùng danh tính riêng cho lockout. Không ghi mật khẩu, cookie, refresh token hay secret vào tài liệu/evidence.
- Chỉ seed hoặc sửa dữ liệu trong DB thử dùng một lần. Với QA-26, chạy tay bằng Listener A và Listener B trong hai browser profile; xác nhận playlist, bài và session qua UI/API thay vì dựa vào selector/account cũ của automated test.
- Ca OAuth/Gemini cần cấu hình nhà cung cấp được duyệt. Không dùng fixture hoặc fallback thay kết quả live-provider. Ca lịch sử và thống kê so với số liệu của [data-khoa.sql](../local-stack/data-khoa.sql) đã ghi trong từng ca.
- Trước khi chạy, chờ Huy duyệt bộ theo UC. Ghi Pass/Fail/Bị chặn/Chưa chạy riêng cho từng mã; nối Fail với bug và SHA.

### Dữ liệu riêng của ca đăng ký và ca phiên

Ca cần tài khoản mới thì đăng ký `khoa-<mã ca>@example.test`, ví dụ `khoa-010-001-01@example.test`, với mật khẩu `Abcdef1!` khi ca không ghi khác. Chạy lại ca đó trên cùng DB thì thêm số lần vào email, ví dụ `khoa-010-001-01-lan2@example.test`. Ca giới hạn phiên dùng sáu profile. Không chép access token, cookie, refresh token hoặc token đặt lại mật khẩu vào evidence.

### Công thức dùng chung cho nhóm 010 và 070

Ca chỉ ghi tên ngắn, ví dụ “công thức K1”. Thay email, ID và số trong mẫu theo ca. SQL chạy ở cửa sổ thứ hai.

**K1. Kết thúc mọi phiên của một tài khoản.** `start.mjs` đã tạo sẵn hai phiên cho mỗi tài khoản, nên chạy công thức này trước mọi ca đếm số phiên. Sau đó F5 các trang đang mở rồi mới đăng nhập lại, trừ ca 070-003-07 và 070-004-09.

```sql
UPDATE public.user_sessions SET is_revoked = true
WHERE NOT is_revoked AND user_id = (SELECT id FROM public.users WHERE email = 'pa5-listener-a@example.test');
```

**K2. Gọi API trong Console của profile đang mở `http://localhost:5173`.**

```js
goi = async (method, path, body, token, them) => {
  const r = await fetch('http://localhost:5000/api/v1' + path, {
    method,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }), ...them },
    body: body ? JSON.stringify(body) : undefined,
  })
  return [r.status, await r.json().catch(() => null)]
}
t = (await goi('POST', '/auth/refresh'))[1].data.access_token   // token của profile này
await goi('GET', '/auth/me', null, t)                           // mã HTTP và nội dung
```

`t` dùng được 15 phút. F5 làm mất `goi` và `t`. Khi ca cần token cũ, gọi API bằng token cũ trước rồi mới F5.

**K3. Trạng thái khóa đăng nhập.** Dòng đầu đưa tài khoản về 0 lần sai và không khóa. Dòng sau tạo trạng thái đã sai bốn lần và hạn khóa đã qua 1 giây (ca 010-002-06).

```sql
UPDATE public.users SET failed_login_attempts = 0, lockout_until = NULL WHERE email = 'pa5-lockout-demo@example.test';
UPDATE public.users SET failed_login_attempts = 4, lockout_until = now() - interval '1 second' WHERE email = 'pa5-lockout-demo@example.test';
```

Đọc lại: `SELECT failed_login_attempts, lockout_until FROM public.users WHERE email = 'pa5-lockout-demo@example.test'`.

**K4. Đọc phiên và đổi hạn của một phiên.** Cột `con_hieu_luc` cho biết phiên còn dùng được hay không. Câu thứ hai làm một phiên hết hạn. Để phiên còn 30 giây thì thay bằng `now() + interval '30 seconds'`.

```sql
SELECT session_id, remember_me, (NOT is_revoked AND expires_at > now() AND inactive_at > now()) AS con_hieu_luc,
  (expires_at - created_at)::text AS thoi_han, (inactive_at - created_at)::text AS khong_dung
FROM public.user_sessions WHERE user_id = (SELECT id FROM public.users WHERE email = 'pa5-listener-a@example.test')
ORDER BY created_at DESC LIMIT 6;

UPDATE public.user_sessions SET expires_at = now() - interval '1 minute' WHERE session_id = 'SESSION_ID';
```

**K5. Gây lỗi khi ghi.** Lưu vào tệp `.sql` hai câu đầu và đúng một câu `CREATE TRIGGER` của ca.

```sql
DROP FUNCTION IF EXISTS public.pa5_fail() CASCADE;
CREATE FUNCTION public.pa5_fail() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RAISE EXCEPTION 'pa5 fault'; END$$;
-- 010-001-10: không tạo được user
CREATE TRIGGER pa5_fail BEFORE INSERT ON public.users FOR EACH ROW EXECUTE FUNCTION public.pa5_fail();
-- 010-008-09: không thu hồi được một phiên
CREATE TRIGGER pa5_fail BEFORE UPDATE ON public.user_sessions FOR EACH ROW WHEN (OLD.session_id = 'SESSION_ID') EXECUTE FUNCTION public.pa5_fail();
-- 070-007-10: không xóa được lượt nghe
CREATE TRIGGER pa5_fail BEFORE DELETE ON public.listening_history FOR EACH ROW EXECUTE FUNCTION public.pa5_fail();
```

Gỡ lỗi: `DROP FUNCTION public.pa5_fail() CASCADE`.

**K6. Gây lỗi khi đọc, khi xóa hoặc làm chậm.** Chạy câu của ca, xem kết quả, rồi trả lại ngay.

| Ca | Gây lỗi | Trả lại |
| --- | --- | --- |
| 010-002-10 | `REVOKE SELECT ON public.users FROM service_role` | `GRANT SELECT ON public.users TO service_role` |
| 010-006-08 | `BEGIN; LOCK TABLE public.user_sessions IN ACCESS EXCLUSIVE MODE; SELECT pg_sleep(20); COMMIT` | Tự hết sau 20 giây |
| 010-007-09 | `ALTER TABLE public.user_sessions RENAME COLUMN inactive_at TO inactive_at_off` | `ALTER TABLE public.user_sessions RENAME COLUMN inactive_at_off TO inactive_at` |
| 010-009-09 | `REVOKE DELETE ON public.oauth_links FROM service_role` | `GRANT DELETE ON public.oauth_links TO service_role` |
| 070-002-10, 070-005-10, 070-006-10 | `REVOKE SELECT ON public.listening_history FROM service_role` | `GRANT SELECT ON public.listening_history TO service_role` |
| 070-003-10, 070-004-10 | `REVOKE DELETE ON public.listening_history FROM service_role` | `GRANT DELETE ON public.listening_history TO service_role` |

**K7. Token đặt lại mật khẩu.** E2 không gửi email, nên tạo token trong DB. Với mẫu này link là `http://localhost:5173/reset-password?token=khoa-010-003-04`. Token quá hạn dùng `now() - interval '1 minute'`.

```sql
INSERT INTO public.password_reset_tokens (token_hash, user_id, expires_at)
SELECT encode(sha256('khoa-010-003-04'::bytea), 'hex'), id, now() + interval '30 minutes'
FROM public.users WHERE email = 'khoa-010-003-04@example.test';
```

**K8. Token Google và Facebook giả, dịch vụ gửi thư luôn lỗi.** Chỉ dùng cho ca Fixture của 010-004, 010-005 và ca 010-003-10. Lưu đoạn sau thành `C:\pa5-khoa\khoa-gia.mjs`, ngoài repository:

```js
import { pathToFileURL } from 'node:url'

if (process.argv[1]?.replaceAll('\\', '/').endsWith('/src/backend/server.js')) {
  const { adminAuth } = await import(new URL('./config/firebaseAdmin.js', pathToFileURL(process.argv[1])))
  adminAuth.verifyIdToken = async (token) => {
    const claims = JSON.parse(Buffer.from(token, 'base64').toString('utf8'))
    if (claims.loi) throw Object.assign(new Error(claims.loi), { code: claims.loi })
    return claims
  }
  process.env.RESEND_API_KEY = 'khoa-gia'
  process.env.MAIL_FROM = 'khoa@example.test'
  const fetchThat = globalThis.fetch
  globalThis.fetch = (url, ...rest) => String(url).startsWith('https://api.resend.com/')
    ? Promise.resolve(new Response('{}', { status: 500 }))
    : fetchThat(url, ...rest)
}
```

Dừng hệ thống rồi chạy lại trong PowerShell:

```powershell
$env:NODE_OPTIONS = '--import=file:///C:/pa5-khoa/khoa-gia.mjs'
node docs/test/pa5/local-stack/start.mjs --keep --data khoa
```

Trong Console, sau khi dán `goi` của K2, tạo token giả và trao đổi:

```js
gia = (nha, uid, email, them) => btoa(JSON.stringify({ uid, email, email_verified: true, firebase: { sign_in_provider: nha + '.com' }, ...them }))
await goi('POST', '/auth/firebase/exchange', { terms_accepted: true }, gia('google', 'khoa-gg-05', 'khoa-010-004-05@example.test'))
```

Tham số cuối của `gia` đổi nội dung token: `{ loi: 'auth/id-token-expired' }` là token hết hạn, `{ email_verified: false }` là email chưa xác minh. Token không có email thì truyền `undefined` ở vị trí email. Trao đổi thành công thì F5 trang sẽ thấy tài khoản đó. Xong ca, dừng hệ thống, chạy `Remove-Item Env:NODE_OPTIONS` rồi khởi động lại như thường.

**K9. Thêm liên kết Google hoặc Facebook vào DB.** Đổi `google` thành `facebook` khi ca cần Facebook. Dùng một `provider_user_id` riêng cho mỗi tài khoản, rồi F5 trang. Câu thứ hai chỉ dùng cho ca 010-009-03, để tài khoản không còn mật khẩu.

```sql
INSERT INTO public.oauth_links (user_id, provider, provider_user_id)
SELECT id, 'google', 'khoa-gg-010-009-03' FROM public.users WHERE email = 'khoa-010-009-03@example.test';

UPDATE public.users SET password_hash = NULL, has_local_password = false WHERE email = 'khoa-010-009-03@example.test';
```

Đọc liên kết: `SELECT provider, provider_user_id FROM public.oauth_links WHERE user_id = (SELECT id FROM public.users WHERE email = '…')`.

**K10. Lượt nghe theo tuổi, hàm dọn và số liệu.** Câu 1 thêm một lượt 60 giây của bài 9300002 cách đây 366 ngày. Câu 2 chạy hàm dọn. Câu 3 đọc số dòng của A, số dòng quá hạn, số dòng của cả bảng, số lượt phát công khai và `total_plays` của một bài.

```sql
INSERT INTO public.listening_history (user_id, song_id, played_at, duration_listened, event_id)
SELECT id, 9300002, now() - interval '366 days', 60, gen_random_uuid() FROM public.users WHERE email = 'pa5-listener-a@example.test';

SELECT public.purge_expired_listening_history() AS da_xoa;

SELECT (SELECT count(*) FROM public.listening_history WHERE user_id = (SELECT id FROM public.users WHERE email = 'pa5-listener-a@example.test')) AS dong_cua_a,
  (SELECT count(*) FROM public.listening_history WHERE played_at < now() - interval '365 days') AS qua_han,
  (SELECT count(*) FROM public.listening_history) AS ca_bang,
  (SELECT count(*) FROM public.public_play_events) AS su_kien_cong_khai,
  (SELECT total_plays FROM public.songs WHERE song_id = 9300002) AS total_plays;
```

Mốc đúng 365 ngày (ca 070-007-03) phải chèn và dọn trong cùng một giao dịch:

```sql
BEGIN;
INSERT INTO public.listening_history (user_id, song_id, played_at, duration_listened, event_id)
SELECT id, 9300002, now() - interval '365 days', 60, gen_random_uuid() FROM public.users WHERE email = 'pa5-listener-a@example.test';
SELECT public.purge_expired_listening_history() AS da_xoa;
SELECT count(*) AS con_lai FROM public.listening_history WHERE played_at = now() - interval '365 days';
COMMIT;
```

**K11. Chặn một địa chỉ.** Trong DevTools > Network bấm chuột phải vào một yêu cầu, chọn “Block request URL”, rồi sửa địa chỉ trong bảng vừa mở thành địa chỉ của ca. Bỏ chặn khi xong ca.

### Dữ liệu lịch sử nghe của nhóm 070

Nạp `--data khoa` trong ngày chạy ca và sau 1 giờ sáng, vì các lượt được tính lùi từ lúc nạp.

| Tài khoản | Lịch sử sau khi nạp |
| --- | --- |
| A | 51 lượt trong 51 giờ gần nhất. Từ mới đến cũ: 9300001, 9300001, rồi mỗi bài một lượt từ 9300002 đến 9300048, cuối cùng là hai lượt 9300063 dài 18 và 17 giây. 49 lượt đầu đều dài 60 giây. 9300012 và 9300011 có cùng giờ nghe, 9300012 đứng trước |
| Artist | 12 lượt cách đây 1 đến 60 ngày theo lịch, lúc 12:00 hoặc 13:00 giờ Việt Nam, trong đó một lượt 29 giây, một lượt 30 giây và một lượt 9300063 dài 20 giây |
| B | Một lượt 9300052, 180 giây, ngày 28/12/2026 |
| Lockout, Admin | Chưa có lượt nào |

9300063 dài 20 giây, ở album 9200023. 9300071 là của Khoa Artist Two, 9300072 có hai thể loại và là của Khoa Artist Three. Các bài còn lại trong dữ liệu này là của AuraTune Public Artist (9100001).

## Phân bổ

| Nhóm | Wave 1 | Wave 2 | Tổng |
| --- | ---: | ---: | ---: |
| 010 · Authentication | 5 UC / 50 ca | 4 UC / 40 ca | 9 UC / 90 ca |
| 060 · Playlists | 10 UC / 100 ca | 6 UC / 60 ca | 16 UC / 160 ca |
| 070 · Listening History | 4 UC / 40 ca | 3 UC / 30 ca | 7 UC / 70 ca |
| **Tổng** | **19 UC / 190 ca** | **13 UC / 130 ca** | **32 UC / 320 ca** |

## UC-010-001 · Register With Email

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-001-register-with-email.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Khách mở /register. Form có hai ô đồng ý, một ô về chính sách quyền riêng tư và một ô về điều khoản sử dụng. “Tick đồng ý” nghĩa là chọn cả hai ô. Gọi thẳng API bằng công thức K2. Đếm user bằng `SELECT count(*) FROM public.users WHERE email = '…'`. Ca 09 đặt `d = { email: 'khoa-010-001-09@example.test', password: 'Abcdef1!', display_name: 'Khoa', terms_accepted: true }` rồi gửi `await Promise.all([goi('POST', '/auth/register', d), goi('POST', '/auth/register', d)])`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 011, Test Case 1: đăng ký thành công và lỗi validation. Tách kiểm tra consent, email trùng, password strength và lỗi DB; không lưu account khi fail.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-001-01"></a>`PA5-TC-010-001-01` | Dịch vụ thật | Ở /register nhập email mới khoa-010-001-01@example.test, tên Khoa Case 01, mật khẩu đủ 8 ký tự gồm hoa/thường/số/ký tự đặc biệt và tick đồng ý. Gửi form. | POST /auth/register trả 201; user có role user; phiên trả expires_in 900; GET /auth/me trả đúng email; chỉ có một user cho email này. |
| <a id="pa5-tc-010-001-02"></a>`PA5-TC-010-001-02` | Dịch vụ thật | Ở /register dùng email đã có của Listener A, mật khẩu hợp lệ và tick đồng ý. Gửi một lần. | POST /auth/register trả 400 với “Email đã được sử dụng.”; user A không đổi và không có user hoặc phiên mới. |
| <a id="pa5-tc-010-001-03"></a>`PA5-TC-010-001-03` | Dịch vụ thật | Khách ở /register nhập email `khoa-invalid`, tên Khoa, mật khẩu `Abcdef1!`, tick đồng ý rồi bấm Tạo tài khoản. Sau đó gọi thẳng POST /auth/register (K2) với `{ email: 'khoa-invalid', password: 'Abcdef1!', display_name: 'Khoa', terms_accepted: true }`. | Form: dưới ô Email hiện “Email không đúng định dạng (ví dụ: ten@email.com).” và không có POST /auth/register. Gọi thẳng: 400 với “Địa chỉ email không hợp lệ.”. Không có user `khoa-invalid`, không có cookie hay phiên mới. |
| <a id="pa5-tc-010-001-04"></a>`PA5-TC-010-001-04` | Dịch vụ thật | Khách ở /register để trống email, nhập tên Khoa và mật khẩu `Abcdef1!`, tick đồng ý rồi bấm Tạo tài khoản. | Dưới ô Email hiện “Email không đúng định dạng (ví dụ: ten@email.com).”. Không có POST /auth/register, không có user hay phiên mới. |
| <a id="pa5-tc-010-001-05"></a>`PA5-TC-010-001-05` | Dịch vụ thật | Khách ở /register nhập email khoa-010-001-05@example.test, tên Khoa, mật khẩu 7 ký tự `Abc123!`, tick đồng ý rồi bấm Tạo tài khoản. Sau đó gọi thẳng POST /auth/register (K2) với cùng dữ liệu và `terms_accepted: true`. | Form: dưới ô Mật khẩu hiện “Mật khẩu chưa đủ mạnh: cần ít nhất 8 ký tự, gồm cả chữ và số.”, dòng “Ít nhất 8 ký tự” chưa đạt và không có POST. Gọi thẳng: 400 với “Mật khẩu phải có ít nhất 8 ký tự, gồm chữ hoa, chữ thường, chữ số và ký tự đặc biệt.”. Email không có trong users. |
| <a id="pa5-tc-010-001-06"></a>`PA5-TC-010-001-06` | Dịch vụ thật | Nhập email mới, tick đồng ý và dùng mật khẩu đúng 8 ký tự `Abcdef1!`. | POST /auth/register trả 201; user mới có role user; GET /auth/me trả cùng user_id; mật khẩu được lưu dạng hash, không lưu nguyên văn. |
| <a id="pa5-tc-010-001-07"></a>`PA5-TC-010-001-07` | Dịch vụ thật | Khách ở /register nhập email khoa-010-001-07@example.test, tên Khoa và mật khẩu `Abcdef1!`. Lần lượt để trống ô chính sách quyền riêng tư, để trống ô điều khoản sử dụng, rồi để trống cả hai, mỗi lần bấm Tạo tài khoản. Sau đó gọi thẳng POST /auth/register (K2) với cùng dữ liệu và `terms_accepted: false`. | Lần 1 hiện “Bạn cần đồng ý với chính sách quyền riêng tư để tạo tài khoản.”, lần 2 hiện “Bạn cần đồng ý với điều khoản đăng ký AuraTune.”, lần 3 hiện cả hai câu. Cả ba lần không có POST. Gọi thẳng: 400 với “Bạn cần đồng ý với Điều khoản dịch vụ và Chính sách bảo mật để đăng ký.”. Không có user mới. |
| <a id="pa5-tc-010-001-08"></a>`PA5-TC-010-001-08` | Dịch vụ thật | Đăng ký email mới với display name `Listener A`, trùng tên hiển thị của A nhưng khác email. | POST /auth/register trả 201; user_id mới khác A và giữ đúng display_name `Listener A`; email A vẫn trỏ tới user cũ. |
| <a id="pa5-tc-010-001-09"></a>`PA5-TC-010-001-09` | Fixture | Gửi đồng thời hai POST /auth/register cùng email mới khoa-010-001-09@example.test, cùng mật khẩu hợp lệ và consent=true. | Có đúng một phản hồi 201; phản hồi còn lại báo email đã dùng; DB có đúng một user và tối đa một phiên cho email đó. |
| <a id="pa5-tc-010-001-10"></a>`PA5-TC-010-001-10` | Fallback | Tạo lỗi ghi user bằng công thức K5. Khách đăng ký hợp lệ ở /register với email khoa-010-001-10@example.test. Gỡ lỗi (K5) rồi gửi lại cùng form. | Lần 1: trang báo dịch vụ tạm thời không khả dụng và mời thử lại sau (UC EF-01). Không có user với email này, không có cookie hay phiên mới. Lần 2: POST /auth/register trả 201 và users có đúng một dòng cho email này. |

## UC-010-002 · Login With Email

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-002-login-with-email.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Khách mở /login. Remember Me là ô “Ghi nhớ đăng nhập”, được chọn sẵn, nên phải bỏ chọn khi ca ghi tắt. Trước ca 03 chạy công thức K3 (dòng đầu) với email của A. Sau ca 05 chạy K3 (dòng đầu) cho Lockout để mở khóa. Đọc phiên bằng công thức K4. UC-010-002 và 013 chưa nói phiên không chọn Remember Me có phải mất khi đóng trình duyệt hay không, nên ca 08 không kiểm việc này. Khi chạy ca 08, đóng rồi mở lại trình duyệt và chỉ ghi lại A còn đăng nhập hay không.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 011, Test Case 2–3: login/lockout và role redirect. Bổ sung sai mật khẩu, ranh giới số lần thử, reload phiên và tách trạng thái tài khoản.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-002-01"></a>`PA5-TC-010-002-01` | Dịch vụ thật | Trong profile A vào /login, nhập email và mật khẩu đúng của Listener A, để Remember Me tắt và gửi form. | POST /auth/login trả 200, data.user là A, access token có expires_in 900; cookie refresh được đặt; GET /auth/me bằng token trả đúng user_id A. |
| <a id="pa5-tc-010-002-02"></a>`PA5-TC-010-002-02` | Fixture | Nhập email sai định dạng `listener.a.example.test` và mật khẩu bất kỳ rồi gửi form. | Validation dừng tại ô email trước POST /auth/login; không tạo phiên và không đặt refresh cookie. |
| <a id="pa5-tc-010-002-03"></a>`PA5-TC-010-002-03` | Dịch vụ thật | Dùng email Listener A và mật khẩu sai một lần trên tài khoản vừa reset về 0 lần sai. | POST /auth/login trả 401 với “Mật khẩu không chính xác. Bạn còn 4 lần thử trước khi tài khoản bị khóa.” và remainingAttempts=4; không có token/cookie mới. |
| <a id="pa5-tc-010-002-04"></a>`PA5-TC-010-002-04` | Dịch vụ thật | Dùng email chưa đăng ký `khoa-missing-010-002-04@example.test` và mật khẩu hợp lệ về định dạng. | POST /auth/login trả 401 với “Email hoặc mật khẩu không chính xác.”; không tạo user hoặc phiên và không đặt cookie. |
| <a id="pa5-tc-010-002-05"></a>`PA5-TC-010-002-05` | Fixture | Chạy K3 (dòng đầu) cho Lockout. Ở /login gửi sai mật khẩu bốn lần và đọc remainingAttempts, gửi sai lần thứ năm, rồi gửi đúng mật khẩu ngay sau đó. Ở profile khác đăng nhập B. | Bốn lần đầu trả 401 với remainingAttempts lần lượt 4, 3, 2, 1. Lần thứ năm trả 423 và lockout_until cách hiện tại 15 phút. Gửi đúng mật khẩu trong lúc khóa vẫn trả 423. Lockout không có phiên mới, B đăng nhập trả 200. |
| <a id="pa5-tc-010-002-06"></a>`PA5-TC-010-002-06` | Fixture | Chạy K3 (dòng thứ hai) cho Lockout, rồi đăng nhập Lockout bằng mật khẩu đúng. | POST /auth/login trả 200. failed_login_attempts về 0, lockout_until là NULL, Lockout có thêm đúng một phiên còn hiệu lực. |
| <a id="pa5-tc-010-002-07"></a>`PA5-TC-010-002-07` | Dịch vụ thật | Ở /login để ô “Ghi nhớ đăng nhập” được chọn và đăng nhập A. Đọc phiên mới nhất bằng K4, rồi đóng hẳn và mở lại trình duyệt. | Phản hồi đăng nhập đặt cookie auratune_refresh_token có HttpOnly và SameSite=Strict. Phiên có remember_me=true, thoi_han là 30 ngày. Sau khi mở lại, trang vẫn là A và GET /auth/me trả 200. |
| <a id="pa5-tc-010-002-08"></a>`PA5-TC-010-002-08` | Dịch vụ thật | Ở /login bỏ chọn “Ghi nhớ đăng nhập” và đăng nhập A. Đọc phiên mới nhất bằng K4, rồi F5. | Phiên có remember_me=false, thoi_han và khong_dung đều là 7 ngày. Cookie auratune_refresh_token hết hạn sau 7 ngày. Sau F5 trang vẫn là A. |
| <a id="pa5-tc-010-002-09"></a>`PA5-TC-010-002-09` | Dịch vụ thật | Đăng nhập A, dán `goi` của K2 rồi gửi hai yêu cầu cùng lúc: `kq = await Promise.all([goi('POST', '/auth/refresh'), goi('POST', '/auth/refresh')])`. Gọi GET /auth/me bằng `kq[0][1].data.access_token` và bằng `kq[1][1].data.access_token`. Đọc phiên bằng K4 trước và sau, rồi F5. | Cả hai yêu cầu refresh trả 200. Cả hai token gọi GET /auth/me trả 200 với đúng user_id của A. Số phiên còn hiệu lực của A không đổi. Sau F5 trang vẫn là A. |
| <a id="pa5-tc-010-002-10"></a>`PA5-TC-010-002-10` | Fixture | Gây lỗi đọc bảng users bằng công thức K6, rồi đăng nhập A bằng mật khẩu đúng. Trả lại quyền (K6) và đăng nhập lại. | Lần 1: phản hồi có mã 503 hoặc trang báo dịch vụ tạm thời không khả dụng (UC EF-01). Không có access token, cookie hay phiên mới. Lần 2: POST /auth/login trả 200. |

## UC-010-003 · Recover Password

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-003-recover-password.md) · Nhóm `010` · [Spec Kit `011`](../../../../specs/010-authentication/011-local-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/011-local-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Ca 04, 05, 06, 07 và 09: đăng ký trước một tài khoản mới theo mã ca, ví dụ khoa-010-003-04@example.test, với mật khẩu cũ `Abcdef1!`, rồi đăng xuất và tạo token bằng công thức K7. Ca 01 cần E3 và hộp thư thật. Mỗi IP gửi được tối đa 5 yêu cầu quên mật khẩu trong 15 phút, yêu cầu sau đó trả 429. Khởi động lại hệ thống thì đếm lại từ đầu.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC recovery và đặc tả 011. Tách email không tồn tại, yêu cầu reset hợp lệ, token hết hạn/đã dùng và xác nhận không tiết lộ account.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-003-01"></a>`PA5-TC-010-003-01` | Dịch vụ thật · nhà cung cấp thật | Dùng tài khoản local-auth đã tồn tại và hộp thư thử được duyệt cho chính email đó; tại /forgot-password gửi yêu cầu, mở email nhận được và bấm link /reset-password có token. Đặt mật khẩu mới đủ chuẩn, rồi về /login. | Email reset đến đúng hộp thư của tài khoản có sẵn; link mở form cho đúng account và dùng được một lần. Sau đổi mật khẩu, login mật khẩu mới trả 200; mật khẩu cũ trả 401; session cũ bị thu hồi; không tạo user mới. |
| <a id="pa5-tc-010-003-02"></a>`PA5-TC-010-003-02` | Dịch vụ thật | Khách ở /forgot-password gửi khoa-missing@example.test, đếm dòng của password_reset_tokens trước và sau lần gửi này. Sau đó gửi email của A. | Cả hai lần trả 200 và trang hiện cùng một câu “Nếu email này có tài khoản AuraTune, hướng dẫn đặt mật khẩu sẽ được gửi đến hộp thư. Nếu chưa nhận được, hãy thử lại sau.”. Sau lần gửi khoa-missing không có user mới và password_reset_tokens không thêm dòng nào (UC AF-01). |
| <a id="pa5-tc-010-003-03"></a>`PA5-TC-010-003-03` | Dịch vụ thật | Khách ở /forgot-password nhập `khoa-invalid` rồi bấm Gửi liên kết đặt lại. Sau đó gọi thẳng POST /auth/forgot-password (K2) với `{ email: 'khoa-invalid' }`. | Form: trình duyệt báo lỗi ngay tại ô Email và không có POST. Gọi thẳng: 400 với “Vui lòng nhập địa chỉ email hợp lệ.”. |
| <a id="pa5-tc-010-003-04"></a>`PA5-TC-010-003-04` | Fixture | Tạo token còn hạn 30 phút cho khoa-010-003-04@example.test (K7), mở link /reset-password của token và đặt mật khẩu mới `Abcdef2!`. | Trang “Đặt mật khẩu mới” có ô Mật khẩu mới và ô Xác nhận mật khẩu. POST /auth/reset-password trả 200. Tài khoản này đăng nhập được bằng `Abcdef2!`, A vẫn đăng nhập được bằng mật khẩu cũ. |
| <a id="pa5-tc-010-003-05"></a>`PA5-TC-010-003-05` | Fixture | Tạo token đã quá hạn 1 phút cho khoa-010-003-05@example.test (K7) và mở link /reset-password của token. Sau đó gọi thẳng POST /auth/reset-password (K2) với token này và new_password `Abcdef2!`. | Khi mở link, trang báo link không hợp lệ hoặc đã hết hạn và có đường tới trang Quên mật khẩu (UC AF-02). Gọi thẳng trả 400. Mật khẩu cũ `Abcdef1!` vẫn đăng nhập được, `Abcdef2!` thì không. |
| <a id="pa5-tc-010-003-06"></a>`PA5-TC-010-003-06` | Fixture | Mở /reset-password?token=khoa-sai, token này không có trong DB. Nhập mật khẩu mới `Abcdef2!` ở cả hai ô rồi bấm Cập nhật mật khẩu. | POST /auth/reset-password trả 400 và trang hiện “Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.”. Tài khoản khoa-010-003-06@example.test vẫn đăng nhập được bằng `Abcdef1!`. |
| <a id="pa5-tc-010-003-07"></a>`PA5-TC-010-003-07` | Fixture | Tạo token còn hạn cho khoa-010-003-07@example.test (K7), đặt mật khẩu mới `Abcdef2!` bằng link. Mở lại đúng link đó và đặt `Abcdef3!`. | Lần 1 trả 200. Lần 2 trả 400 với “Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.”. `Abcdef2!` đăng nhập được, `Abcdef3!` trả 401. |
| <a id="pa5-tc-010-003-08"></a>`PA5-TC-010-003-08` | Dịch vụ thật | Mở /reset-password?token=khoa-010-003-08. Lần 1 nhập `Abc123!` ở cả hai ô. Lần 2 nhập `Abcdef2!` ở ô Mật khẩu mới và `Abcdef3!` ở ô Xác nhận mật khẩu. | Lần 1: dòng “Ít nhất 8 ký tự” chưa đạt. Lần 2: hiện “Mật khẩu chưa khớp.”. Cả hai lần nút Cập nhật mật khẩu bị khóa và không có POST /auth/reset-password. |
| <a id="pa5-tc-010-003-09"></a>`PA5-TC-010-003-09` | Dịch vụ thật | Đăng nhập khoa-010-003-09@example.test ở profile 2 và lấy token (K2). Ở profile 1 tạo token đặt lại (K7), mở link và đặt mật khẩu mới `Abcdef2!`. Ở profile 2 gọi GET /auth/me bằng token đã lấy. | Trang hiện “Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.” rồi về /login. Đăng nhập bằng `Abcdef2!` trả 200, bằng `Abcdef1!` trả 401. Token của profile 2 trả 401. |
| <a id="pa5-tc-010-003-10"></a>`PA5-TC-010-003-10` | Fallback | Khởi động hệ thống theo công thức K8 (dịch vụ gửi thư luôn lỗi). Khách ở /forgot-password gửi email của A, rồi gửi khoa-missing@example.test. | Cả hai lần trả 200 và trang hiện cùng một câu, có phần “Nếu chưa nhận được, hãy thử lại sau.”. Log của backend ghi lỗi giao thư. Nhựt chốt ở review #160 là không để lộ email nào có tài khoản, nên UC EF-01 cần sửa theo. Bảng password_reset_tokens không còn dòng nào của A. Mật khẩu cũ của A vẫn đăng nhập được. |

## UC-010-004 · Login With Google

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-004-login-with-google.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Ca “nhà cung cấp thật” và ca 09 chạy trên E3 với tài khoản Google thử. Ca 05 đến 08 chạy trên E2 với token giả của công thức K8. Ở các ca này “trao đổi token” là gọi POST /auth/firebase/exchange, và kết quả đọc ở phản hồi, DB và trang sau F5.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu flow OAuth Google trong UC/spec 012. Kiểm callback thành công, cancel/deny, account đã liên kết, provider outage và session/readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-004-01"></a>`PA5-TC-010-004-01` | Dịch vụ thật · nhà cung cấp thật | Khách ở /register bấm Google, chọn tài khoản Google thử chưa có trong AuraTune, chọn hai ô đồng ý rồi bấm Tạo tài khoản. | POST /auth/firebase/exchange trả 201, role là user, linked_providers có google. Bảng users có thêm đúng một dòng với email của tài khoản Google. Trang về trang chủ và đã đăng nhập. |
| <a id="pa5-tc-010-004-02"></a>`PA5-TC-010-004-02` | Dịch vụ thật · nhà cung cấp thật | Dùng tài khoản Google đã liên kết với một tài khoản AuraTune. Đăng xuất, mở /login và bấm Google. | POST /auth/firebase/exchange trả 200 với đúng user_id đã liên kết. Số dòng của bảng users không đổi. |
| <a id="pa5-tc-010-004-03"></a>`PA5-TC-010-004-03` | Dịch vụ thật · nhà cung cấp thật | Khách ở /login bấm Google rồi đóng cửa sổ Google. | Trang vẫn ở /login, báo đã hủy đăng nhập và mời thử lại (UC AF-01). Không có POST /auth/firebase/exchange, không có cookie auratune_refresh_token. |
| <a id="pa5-tc-010-004-04"></a>`PA5-TC-010-004-04` | Dịch vụ thật · nhà cung cấp thật | Khách ở /login bấm Google, chọn tài khoản rồi bấm từ chối ở màn hình cấp quyền. | Trang ở /login, báo đã hủy đăng nhập và mời thử lại (UC AF-01). Không có POST /auth/firebase/exchange, trang vẫn là khách. |
| <a id="pa5-tc-010-004-05"></a>`PA5-TC-010-004-05` | Fixture | Đăng ký khoa-010-004-05@example.test bằng mật khẩu `Abcdef1!` rồi đăng xuất. Trao đổi token giả google (K8) có uid khoa-gg-05, email này, email_verified=true. | 200 với đúng user_id của tài khoản đã đăng ký. oauth_links thêm một dòng google, users vẫn một dòng cho email này. Đăng nhập bằng mật khẩu `Abcdef1!` vẫn trả 200 (UC AF-02). |
| <a id="pa5-tc-010-004-06"></a>`PA5-TC-010-004-06` | Fixture | Đăng ký khoa-010-004-06@example.test, thêm liên kết facebook cho tài khoản này bằng K9 rồi đăng xuất. Trao đổi token giả google (K8) có uid khoa-gg-06, cùng email, email_verified=true. | 200 với đúng user_id của tài khoản đó. linked_providers có cả facebook và google, users vẫn một dòng cho email này (UC AF-02). |
| <a id="pa5-tc-010-004-07"></a>`PA5-TC-010-004-07` | Fixture | Trao đổi hai token giả google (K8) có uid khoa-gg-07: token 1 có email khoa-010-004-07@example.test và email_verified=false, token 2 không có email. Cả hai lần gửi terms_accepted=true. | Cả hai lần trả 403 EMAIL_VERIFICATION_REQUIRED. Không có user, dòng oauth_links, cookie hay phiên mới. |
| <a id="pa5-tc-010-004-08"></a>`PA5-TC-010-004-08` | Fixture | Trao đổi token giả google đã hết hạn (K8, `loi: 'auth/id-token-expired'`) có uid khoa-gg-08, email khoa-010-004-08@example.test. Sau đó trao đổi token cùng uid, cùng email và còn hạn, terms_accepted=true. | Lần 1 trả 401, không có user, cookie hay phiên mới. Lần 2 trả 201 và F5 thấy tài khoản khoa-010-004-08@example.test. |
| <a id="pa5-tc-010-004-09"></a>`PA5-TC-010-004-09` | Fallback | Trên E3 chặn `https://identitytoolkit.googleapis.com/*` (K11). Khách ở /login bấm Google. | Trang báo đăng nhập Google tạm thời không dùng được và gợi ý dùng email, mật khẩu (UC EF-01). Không có POST /auth/firebase/exchange, không có cookie hay phiên mới. |
| <a id="pa5-tc-010-004-10"></a>`PA5-TC-010-004-10` | Dịch vụ thật · nhà cung cấp thật | Đăng nhập bằng tài khoản Google đã liên kết, F5, rồi mở /library. | Sau F5 trang vẫn đăng nhập, GET /auth/me (K2) trả đúng user_id và role user. /library hiện thư viện, không yêu cầu đăng nhập. |

## UC-010-005 · Login With Facebook

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-005-login-with-facebook.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Đang chờ nhóm chốt** — Ca 05 và 06 ghi kết quả theo đề xuất trong [PR #147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147): Facebook không tự nối vào tài khoản đã có cùng email. Khi đề xuất chưa được xác nhận ([Open decisions](../test-plan.md#open-decisions)), hai ca này chạy theo UC-010-005 AF-02: lần đăng nhập đầu trả 200, Facebook tự nối vào tài khoản có cùng email và users không thêm dòng. Ca 10 theo UC bước 8, không phụ thuộc đề xuất.

**Điều kiện và dữ liệu** — Ca “nhà cung cấp thật” và ca 08 chạy trên E3 với tài khoản Facebook thử. Ca 05, 06, 07 và 09 chạy trên E2 với token giả của công thức K8. Ở các ca này “trao đổi token” là gọi POST /auth/firebase/exchange.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu flow OAuth Facebook trong UC/spec 012. Kiểm callback thành công, cancel/deny, account đã liên kết, provider outage và session/readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-005-01"></a>`PA5-TC-010-005-01` | Dịch vụ thật · nhà cung cấp thật | Dùng Facebook identity đã được link trước cho account A; chọn Continue with Facebook. | Provider exchange trả 200 và GET /auth/me trả đúng user_id A; không tạo account thứ hai. |
| <a id="pa5-tc-010-005-02"></a>`PA5-TC-010-005-02` | Dịch vụ thật · nhà cung cấp thật | Đang đăng nhập A, link Facebook identity X trong Account Settings; logout rồi login bằng X. | Link lưu đúng provider subject X; login mở đúng user_id A và chỉ tạo session mới cho A. |
| <a id="pa5-tc-010-005-03"></a>`PA5-TC-010-005-03` | Dịch vụ thật · nhà cung cấp thật | Khách ở /login bấm Facebook rồi đóng hộp thoại Facebook. | Trang vẫn ở /login và báo đã hủy đăng nhập Facebook (UC AF-01). Không có POST /auth/firebase/exchange, không có cookie auratune_refresh_token. |
| <a id="pa5-tc-010-005-04"></a>`PA5-TC-010-005-04` | Dịch vụ thật · nhà cung cấp thật | Khách ở /login bấm Facebook, dùng tài khoản Facebook chưa liên kết và bỏ quyền email ở màn hình cấp quyền. | Trang hiện “Tài khoản mạng xã hội của bạn chưa liên kết email hoặc chưa được xác minh. Vui lòng cập nhật email trên Facebook hoặc sử dụng phương thức đăng nhập bằng Email.” (UC EF-02). Không có user, dòng oauth_links, cookie hay phiên mới. |
| <a id="pa5-tc-010-005-05"></a>`PA5-TC-010-005-05` | Fixture | Đăng ký khoa-010-005-05@example.test bằng mật khẩu rồi đăng xuất. Đặt `token = gia('facebook', 'khoa-fb-05', 'khoa-010-005-05@example.test')` (K8) và trao đổi token này. Sau đó đăng nhập bằng mật khẩu, lấy t (K2) và gọi `goi('POST', '/auth/oauth/link-facebook', null, t, { 'X-Firebase-ID-Token': token })`. Đăng xuất rồi trao đổi token đó lần nữa. | Lần 1 trả 403, không có cookie hay phiên mới, oauth_links không có khoa-fb-05. Liên kết khi đã đăng nhập trả 200 và oauth_links có đúng một dòng facebook của tài khoản này. Lần trao đổi cuối trả 200 với đúng user_id của tài khoản. |
| <a id="pa5-tc-010-005-06"></a>`PA5-TC-010-005-06` | Fixture | Đăng ký khoa-010-005-06@example.test, thêm liên kết google cho tài khoản này bằng K9 rồi đăng xuất. Trao đổi token giả facebook (K8) có uid khoa-fb-06, cùng email, email_verified=true. | 403, không có cookie hay phiên mới. oauth_links của tài khoản vẫn chỉ có google, users vẫn một dòng cho email này. Phản hồi hướng dẫn đăng nhập bằng cách đã có rồi liên kết Facebook. |
| <a id="pa5-tc-010-005-07"></a>`PA5-TC-010-005-07` | Fixture | Trao đổi hai token giả facebook (K8) có uid khoa-fb-07 chưa liên kết: token 1 không có email, token 2 có email khoa-010-005-07@example.test và email_verified=false. | Cả hai lần trả 403 và phản hồi nêu lý do là email bị thiếu hoặc chưa được xác minh (UC EF-02). Không có user, dòng oauth_links, cookie hay phiên mới. |
| <a id="pa5-tc-010-005-08"></a>`PA5-TC-010-005-08` | Fallback | Trên E3 chặn `https://identitytoolkit.googleapis.com/*` (K11). Khách ở /login bấm Facebook. | Trang báo đăng nhập Facebook tạm thời không dùng được và gợi ý cách đăng nhập khác (UC EF-01). Không có POST /auth/firebase/exchange, trang vẫn là khách. |
| <a id="pa5-tc-010-005-09"></a>`PA5-TC-010-005-09` | Fixture | Đăng ký khoa-010-005-09@example.test và thêm liên kết facebook với provider_user_id khoa-fb-09 (K9), rồi đăng xuất. Trao đổi token giả facebook (K8) có uid khoa-fb-09 đã hết hạn (`loi: 'auth/id-token-expired'`), sau đó trao đổi token cùng uid còn hạn. | Lần 1 trả 401, không có cookie hay phiên mới. Lần 2 trả 200 với đúng user_id của tài khoản này. |
| <a id="pa5-tc-010-005-10"></a>`PA5-TC-010-005-10` | Dịch vụ thật · nhà cung cấp thật | Khách ở /login bấm Facebook bằng tài khoản có email đã xác minh và chưa có trong AuraTune. Ở hộp “Không tìm thấy tài khoản” bấm Đăng ký, bấm Facebook, tick hai ô đồng ý rồi bấm Tạo tài khoản. Sau khi vào trang chủ, F5. | Bảng users thêm đúng một dòng với email này, role user, linked_providers có facebook. Trang về trang chủ và đã đăng nhập, sau F5 vẫn là tài khoản này (UC bước 8 đến 10). |

## UC-010-006 · Logout

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-006-logout.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trước mỗi ca chạy công thức K1 cho A rồi đăng nhập lại A ở các profile của ca. Trước khi đăng xuất, lấy token và gọi GET /auth/me (K2), phải trả 200, rồi mới kiểm 401. Đăng xuất bằng Avatar > Đăng xuất. Ca 07 đổi hạn phiên bằng công thức K4.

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
| <a id="pa5-tc-010-006-08"></a>`PA5-TC-010-006-08` | Fallback | Đăng nhập A và lấy token (K2). Ở cửa sổ thứ hai chạy câu khóa bảng của công thức K6 cho ca này (khóa 20 giây), rồi bấm Avatar > Đăng xuất ngay trong lúc khóa. | Chậm nhất 5 giây sau khi bấm, trang ở /login với trạng thái khách và không còn tên, playlist hay lịch sử của A, dù POST /auth/logout chưa có phản hồi (UC EF-01). Khi hết khóa, chỉ ghi lại GET /auth/me bằng token cũ trả 200 hay 401 và F5 có vào lại A hay không, vì UC cho phép máy chủ thu hồi chậm. |
| <a id="pa5-tc-010-006-09"></a>`PA5-TC-010-006-09` | Dịch vụ thật | A mở /playlist/9400002 (playlist riêng của A) và lấy token (K2). Đăng xuất, gọi GET /playlists/9400002 không có token và bằng token cũ, rồi mở lại /playlist/9400002 trong cùng profile. | Gọi không có token trả 404, gọi bằng token cũ trả 401. Trang không hiện tên hay bài nào của playlist 9400002. |
| <a id="pa5-tc-010-006-10"></a>`PA5-TC-010-006-10` | Dịch vụ thật | Logout A, đăng nhập lại bằng đúng tài khoản A và đọc session mới. | Login trả 200; session_id mới khác session đã thu hồi; GET /auth/me bằng token mới trả đúng A. |

## UC-010-007 · View Active Sessions

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-007-view-active-sessions.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Đang chờ nhóm chốt** — UC này chỉ kiểm API theo đề xuất trong [PR #147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147). Khi đề xuất chưa được xác nhận ([Open decisions](../test-plan.md#open-decisions)), ca 01 chạy theo UC-010-007 bước 1 đến 6: mở thêm Avatar > Cài đặt tài khoản, và kết quả có thêm danh sách hai thiết bị trên trang với phiên hiện tại được đánh dấu.

**Điều kiện và dữ liệu** — Trước mỗi ca chạy công thức K1 cho A (ca 07 chạy cho cả B) rồi mới đăng nhập, để số phiên đếm được chỉ là phiên của ca. Gọi API bằng công thức K2. Ca 01 dùng hai trình duyệt khác loại, ví dụ Chrome và Firefox, vì hai profile của cùng một trình duyệt có cùng User-Agent. Ca 06 cho một phiên hết hạn bằng công thức K4. Ca 10: lấy token của mỗi profile ngay sau khi đăng nhập ở profile đó, rồi mới đăng nhập ở profile tiếp theo. Lấy token hoặc F5 về sau sẽ làm phiên đó thành phiên mới dùng nhất và một phiên khác bị thu hồi.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC active sessions và session quickstart 013. Kiểm list của owner, thiết bị/phiên hiện tại, revoke một phiên, trạng thái stale và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-007-01"></a>`PA5-TC-010-007-01` | Dịch vụ thật | Đăng nhập A ở hai browser profile có user-agent khác nhau; từ profile 1 gọi GET /api/v1/auth/sessions. | Trả 200 với đúng hai session_id, device_info khớp hai profile, đúng một is_current=true; response không chứa refresh token. |
| <a id="pa5-tc-010-007-02"></a>`PA5-TC-010-007-02` | Dịch vụ thật | Đăng nhập A một lần và gọi GET /api/v1/auth/sessions bằng access token của lần đó. | Trả 200 với một phần tử; phần tử có is_current=true và session_id khớp claim session_id của token. |
| <a id="pa5-tc-010-007-03"></a>`PA5-TC-010-007-03` | Dịch vụ thật | Đăng nhập A ở profile 1 và lấy token (K2). Trong PowerShell gọi `curl.exe -i -H "Authorization: Bearer TOKEN" http://localhost:5000/api/v1/auth/sessions` với token đó, tức là với User-Agent khác. Sau đó gọi lại GET /auth/sessions bằng cùng token trong Console của profile 1. | curl nhận 401 và không có dữ liệu phiên (UC BR-02). Trong Console cùng token vẫn trả 200 với một phiên có is_current=true. |
| <a id="pa5-tc-010-007-04"></a>`PA5-TC-010-007-04` | Dịch vụ thật | Giữ profile 1 của A mở; đăng nhập A ở profile 2 rồi gọi GET /auth/sessions lại từ profile 1. | Response có thêm session_id của profile 2, hai ID khác nhau và chỉ session profile 1 được đánh dấu is_current. |
| <a id="pa5-tc-010-007-05"></a>`PA5-TC-010-007-05` | Dịch vụ thật | Với hai phiên A, logout profile 2 rồi reload GET /auth/sessions từ profile 1. | Danh sách chỉ còn session profile 1; session đã logout không còn được trả về là active. |
| <a id="pa5-tc-010-007-06"></a>`PA5-TC-010-007-06` | Fixture | Trong DB disposable tạo một session A có expires_at đã qua và một session còn hạn; gọi GET /auth/sessions bằng phiên còn hạn. | Trả 200 và chỉ có session chưa hết hạn; session cũ không xuất hiện trong data. |
| <a id="pa5-tc-010-007-07"></a>`PA5-TC-010-007-07` | Dịch vụ thật | Tạo phiên cho A và B, lần lượt gọi GET /auth/sessions bằng token của từng người. | Mỗi response chỉ chứa session có user_id tương ứng; không có session_id hoặc device_info của tài khoản kia. |
| <a id="pa5-tc-010-007-08"></a>`PA5-TC-010-007-08` | Dịch vụ thật | Không đăng nhập, gọi GET /api/v1/auth/sessions không có bearer token. | Trả 401; response không có data session. |
| <a id="pa5-tc-010-007-09"></a>`PA5-TC-010-007-09` | Fallback | Đăng nhập A và lấy token (K2). Gây lỗi đọc danh sách phiên bằng công thức K6 rồi gọi GET /auth/sessions. Trả lại (K6) và gọi lần nữa. | Lần 1 trả 500, không có data, message là “Không thể tải danh sách phiên làm việc. Vui lòng thử lại sau.” (UC EF-01). Lần 2 trả 200 với đúng một phiên có is_current=true. |
| <a id="pa5-tc-010-007-10"></a>`PA5-TC-010-007-10` | Dịch vụ thật | Tạo năm phiên A lần lượt, rồi đăng nhập lần thứ sáu bằng profile mới; gọi GET /auth/sessions và thử token của phiên lâu đời nhất. | API trả tối đa năm phiên; phiên cũ nhất bị thu hồi khi tạo phiên thứ sáu và token cũ nhất trả 401. |

## UC-010-008 · Logout from All Devices

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-008-logout-all-devices.md) · Nhóm `010` · [Spec Kit `013`](../../../../specs/010-authentication/013-session-management/spec.md) · [Quickstart](../../../../specs/010-authentication/013-session-management/quickstart.md) · Wave 1 · Batch `KHOA-1` · Ngày dự kiến 2027-01-01 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Trước mỗi ca chạy công thức K1 cho A rồi mới đăng nhập ở các profile của ca. Lấy token ở từng profile và gọi GET /auth/me (K2), phải trả 200, trước khi thu hồi. Nút nằm ở Avatar > Cài đặt tài khoản > Đăng xuất khỏi tất cả thiết bị. Ca 07 cho một phiên hết hạn bằng công thức K4. Ca 08 gửi `await Promise.all([goi('POST', '/auth/logout-all', null, t), goi('POST', '/auth/logout-all', null, t)])`.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC logout-all và session quickstart 013. Kiểm revoke mọi phiên, access token cũ, phiên mới sau login và readback danh sách session.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-008-01"></a>`PA5-TC-010-008-01` | Dịch vụ thật | Đăng nhập A ở ba profile và lấy token ở từng profile (K2). Ở profile 1 bấm Avatar > Cài đặt tài khoản > Đăng xuất khỏi tất cả thiết bị rồi xác nhận. | POST /auth/logout-all trả 200 với revoked_count=3. Trang về /login và cookie auratune_refresh_token của profile 1 bị xóa. Token của cả ba profile gọi GET /auth/me trả 401. A không còn phiên nào còn hiệu lực. |
| <a id="pa5-tc-010-008-02"></a>`PA5-TC-010-008-02` | Dịch vụ thật | Đăng nhập A ở hai profile và lấy token (K2). Ở profile 1 bấm Avatar > Cài đặt tài khoản > Đăng xuất khỏi tất cả thiết bị, rồi chọn Hủy trong hộp xác nhận. | Có hộp xác nhận cảnh báo mọi phiên sẽ kết thúc. Sau khi chọn Hủy, trang vẫn ở Cài đặt tài khoản và không có POST /auth/logout-all. GET /auth/sessions vẫn có hai phiên, cả hai token vẫn trả 200. |
| <a id="pa5-tc-010-008-03"></a>`PA5-TC-010-008-03` | Dịch vụ thật | Đăng nhập A ở một profile và lấy token (K2). Bấm Avatar > Cài đặt tài khoản > Đăng xuất khỏi tất cả thiết bị rồi xác nhận. | POST /auth/logout-all trả 200 với revoked_count=1. Trang về /login, token vừa lấy gọi GET /auth/me trả 401. |
| <a id="pa5-tc-010-008-04"></a>`PA5-TC-010-008-04` | Dịch vụ thật | A có hai phiên; xác nhận logout-all rồi từ profile thứ hai mở route/API cần xác thực. | Token profile thứ hai trả 401; không thể mở playlist riêng hoặc GET /auth/me sau khi logout-all. |
| <a id="pa5-tc-010-008-05"></a>`PA5-TC-010-008-05` | Dịch vụ thật | Sau khi logout-all A thành công, đăng nhập lại bằng mật khẩu đúng trong một profile. | Login trả 200 và tạo session_id mới; session cũ vẫn bị thu hồi, token cũ không dùng lại được. |
| <a id="pa5-tc-010-008-06"></a>`PA5-TC-010-008-06` | Dịch vụ thật | Tạo phiên cho A và B; gọi logout-all bằng access token của A rồi kiểm tra B. | Mọi phiên A bị thu hồi; session và GET /auth/me của B vẫn hoạt động bình thường. |
| <a id="pa5-tc-010-008-07"></a>`PA5-TC-010-008-07` | Fixture | Tạo một session A đã hết hạn và hai session còn hạn; xác nhận logout-all từ một session còn hạn. | Response trả 200 với revoked_count=2; hai session còn hạn bị thu hồi; session hết hạn không được tính là active. |
| <a id="pa5-tc-010-008-08"></a>`PA5-TC-010-008-08` | Fixture | Tạo hai session A và gửi hai POST /auth/logout-all đồng thời trước khi token bị thu hồi. | Không response nào báo tạo phiên; sau khi các request hoàn tất không còn session A active; ghi revoked_count thực tế của từng response. |
| <a id="pa5-tc-010-008-09"></a>`PA5-TC-010-008-09` | Fallback | Đăng nhập A lần lượt ở profile 1, 2, 3 và lấy token ở từng profile (K2). Đọc session_id của profile 2 bằng K4 (dòng thứ hai) và tạo lỗi ghi cho phiên đó bằng công thức K5. Ở profile 1 bấm Đăng xuất khỏi tất cả thiết bị và xác nhận. Gỡ lỗi (K5) rồi làm lại ở profile 1. | Lần 1: trang báo “Không thể đăng xuất khỏi tất cả thiết bị lúc này. Vui lòng thử lại.” (UC EF-01) và không báo thành công. Cả ba phiên vẫn còn hiệu lực, cả ba token vẫn trả 200. Lần 2: 200 với revoked_count=3, cả ba token trả 401. |
| <a id="pa5-tc-010-008-10"></a>`PA5-TC-010-008-10` | Dịch vụ thật | Sau khi logout-all, từ mỗi profile cũ thử refresh bằng cookie cũ và reload trang. | POST /auth/refresh trả 401, cookie được xóa, không profile nào khôi phục được A; đăng nhập lại là cách duy nhất tạo phiên mới. |

## UC-010-009 · Unlink OAuth Provider

[Đặc tả UC](../../../../docs/requirements/use-cases/010-authentication/UC-010-009-unlink-oauth-provider.md) · Nhóm `010` · [Spec Kit `012`](../../../../specs/010-authentication/012-oauth-authentication/spec.md) · [Quickstart](../../../../specs/010-authentication/012-oauth-authentication/quickstart.md) · Wave 2 · Batch `KHOA-4` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Đang chờ nhóm chốt** — Ca 07 ghi kết quả theo đề xuất trong [PR #147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147): sau khi gỡ Google, đăng nhập Google không tự nối lại theo email. Đề xuất chưa được xác nhận nên ghi ca 07 là `Bị chặn` cho tới khi nhóm chốt ([Open decisions](../test-plan.md#open-decisions)). Nếu nhóm không nhận, kết quả theo UC-010-004 AF-02: 200, đúng user_id cũ và oauth_links có lại dòng google. Ca 07 không có bước liên kết lại Google vì Cài đặt tài khoản chưa có chức năng này.

**Điều kiện và dữ liệu** — Ca 01, 02, 07 và 10 chạy trên E3 với tài khoản Google, Facebook thử. Các ca còn lại chạy trên E2: đăng ký tài khoản mới theo mã ca, ví dụ khoa-010-009-04@example.test, với mật khẩu `Abcdef1!`, thêm liên kết google bằng công thức K9, F5 rồi mở Avatar > Cài đặt tài khoản. Mục Tài khoản liên kết có dòng Mật khẩu AuraTune, Google và Facebook.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC unlink provider với quy tắc account-link trong spec 012. Kiểm provider linked/unlinked, phương thức đăng nhập còn lại, unauthorized và lỗi persistence.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-010-009-01"></a>`PA5-TC-010-009-01` | Dịch vụ thật · nhà cung cấp thật | Tài khoản E3 có mật khẩu và Google đã liên kết. Mở Cài đặt tài khoản, bấm Hủy liên kết ở dòng Google rồi xác nhận. F5, đăng xuất và đăng nhập bằng mật khẩu. | POST /auth/oauth/unlink trả 200, trang báo “Đã hủy liên kết tài khoản.” và dòng Google là “Chưa liên kết”, sau F5 vẫn vậy. oauth_links của tài khoản mất đúng một dòng google. Đăng nhập bằng mật khẩu trả 200 với đúng user_id. |
| <a id="pa5-tc-010-009-02"></a>`PA5-TC-010-009-02` | Dịch vụ thật · nhà cung cấp thật | Tài khoản E3 có mật khẩu và Facebook đã liên kết. Mở Cài đặt tài khoản, bấm Hủy liên kết ở dòng Facebook rồi xác nhận. F5, đăng xuất và đăng nhập bằng mật khẩu. | POST /auth/oauth/unlink trả 200, trang báo “Đã hủy liên kết tài khoản.” và dòng Facebook là “Chưa liên kết”, sau F5 vẫn vậy. Dòng Mật khẩu AuraTune vẫn “Đã thiết lập”. Đăng nhập bằng mật khẩu trả 200 với đúng user_id. |
| <a id="pa5-tc-010-009-03"></a>`PA5-TC-010-009-03` | Dịch vụ thật | Tài khoản khoa-010-009-03@example.test chỉ còn liên kết google, không còn mật khẩu (K9, cả hai câu). F5, mở Cài đặt tài khoản và bấm Hủy liên kết ở dòng Google. | Trang báo không thể hủy liên kết phương thức đăng nhập duy nhất, yêu cầu thiết lập mật khẩu hoặc liên kết tài khoản khác trước, và có lối tắt tới đặt mật khẩu (UC AF-01). Dòng oauth_links còn nguyên, sau F5 dòng Google vẫn “Đã liên kết”. Gọi thẳng POST /auth/oauth/unlink với `{ provider: 'google' }` (K2) trả 400. |
| <a id="pa5-tc-010-009-04"></a>`PA5-TC-010-009-04` | Dịch vụ thật | Đăng nhập khoa-010-009-04@example.test có liên kết google (K9). Mở Cài đặt tài khoản, bấm Hủy liên kết ở dòng Google rồi chọn Hủy trong hộp xác nhận. | Có hộp xác nhận (UC bước 5). Sau khi chọn Hủy, không có POST /auth/oauth/unlink, dòng Google vẫn “Đã liên kết” và oauth_links còn nguyên. |
| <a id="pa5-tc-010-009-05"></a>`PA5-TC-010-009-05` | Dịch vụ thật | Tạo hai tài khoản khoa-010-009-05a@example.test và khoa-010-009-05b@example.test, mỗi tài khoản có một liên kết google với provider_user_id khác nhau (K9). Ở tài khoản 05a hủy liên kết Google. | POST /auth/oauth/unlink trả 200. oauth_links của 05a không còn dòng google, dòng google của 05b giữ nguyên. Đăng nhập 05b, dòng Google vẫn “Đã liên kết”. |
| <a id="pa5-tc-010-009-06"></a>`PA5-TC-010-009-06` | Fixture | Mở Cài đặt tài khoản của khoa-010-009-06@example.test (có liên kết google, K9) ở hai cửa sổ của cùng profile. Hủy liên kết Google ở cửa sổ 1, rồi bấm Hủy liên kết và xác nhận ở cửa sổ 2, sau đó F5 cửa sổ 2. | Cửa sổ 1 nhận 200. Cửa sổ 2 nhận 404 provider_not_linked và không báo hủy thành công. Sau F5 dòng Google ở cửa sổ 2 là “Chưa liên kết”. |
| <a id="pa5-tc-010-009-07"></a>`PA5-TC-010-009-07` | Dịch vụ thật · nhà cung cấp thật | Tài khoản E3 có mật khẩu và Google đã liên kết. Hủy liên kết Google, đăng xuất, rồi ở /login bấm Google bằng đúng tài khoản Google đó. Sau đó đăng nhập bằng mật khẩu. | Đăng nhập Google bị từ chối: không có cookie hay phiên mới, oauth_links không có lại dòng google, trang hướng dẫn dùng cách đăng nhập còn lại. Đăng nhập bằng mật khẩu trả 200 với đúng user_id. |
| <a id="pa5-tc-010-009-08"></a>`PA5-TC-010-009-08` | Dịch vụ thật | Đăng nhập khoa-010-009-08@example.test có liên kết google (K9), lấy token (K2) rồi đăng xuất. Gọi POST /auth/oauth/unlink với `{ provider: 'google' }`, lần 1 không có token, lần 2 bằng token cũ. | Cả hai lần trả 401. oauth_links vẫn có dòng google của tài khoản này. |
| <a id="pa5-tc-010-009-09"></a>`PA5-TC-010-009-09` | Fallback | Đăng nhập khoa-010-009-09@example.test có liên kết google (K9). Chặn quyền xóa liên kết bằng công thức K6, hủy liên kết Google, rồi F5. Trả lại quyền (K6) và hủy liên kết lần nữa. | Lần 1: trang báo lỗi, không báo thành công, sau F5 dòng Google vẫn “Đã liên kết” và oauth_links còn nguyên (UC EF-01). Lần 2: POST /auth/oauth/unlink trả 200 và dòng Google là “Chưa liên kết”. |
| <a id="pa5-tc-010-009-10"></a>`PA5-TC-010-009-10` | Dịch vụ thật · nhà cung cấp thật | Tài khoản E3 có mật khẩu và vừa hủy liên kết Facebook. Trong Cài đặt tài khoản bấm Liên kết Facebook và chọn đúng tài khoản Facebook cũ. F5, đăng xuất rồi đăng nhập bằng Facebook. | POST /auth/oauth/link-facebook trả 200 và trang báo “Liên kết Facebook thành công.”. Sau F5 dòng Facebook là “Đã liên kết”. Đăng nhập bằng Facebook trả 200 với đúng user_id của tài khoản này. |

## Nhóm 060 · Dữ liệu và công thức dùng chung

Phần này dùng cho UC-060-001 đến UC-060-016. Cách khởi động với `--data khoa`, tài khoản, cửa sổ thứ hai cho `--sql`, token, công thức K2 và cách đặt lại dữ liệu nằm ở mục Cách chạy.

- A là Listener A, B là Listener B. C là tài khoản Lockout, đóng vai người nghe không liên quan. Khách là cửa sổ chưa đăng nhập.
- Trang playlist là `http://localhost:5173/playlist/ID`. Mã HTTP của thao tác trên trang xem ở DevTools, thẻ Network.
- “Gọi … bằng token của A” là dùng công thức K2 trong Console của profile A. Đường dẫn trong bảng là phần sau `http://localhost:5000/api/v1`. Khách gọi mà không truyền token. Các yêu cầu này không gửi header `If-Match`.
- Hai yêu cầu gửi cùng lúc dùng `Promise.all([goi(…), goi(…)])`. Khi cần token của cả A và B, lấy `t` ở profile B rồi dán sang Console của A. Hai profile phải thuộc cùng một trình duyệt vì phiên gắn với User-Agent.
- Tên các bài 9300001 đến 9300051 kết thúc bằng hai số cuối của ID, ví dụ 9300005 là “Paper Planes Ballad 05”. Cả 51 bài nằm trong album 9200001. Bài 9300053 là “Restricted Track Control”, đang bị hạn chế.
- Trang playlist tự tải lại sau mỗi 10 giây và khi cửa sổ được chọn lại. Vì vậy một số ca hai cửa sổ có thêm một yêu cầu API để lặp lại thao tác trên dữ liệu đã đổi.

| ID | Tên trên giao diện | Chủ và trạng thái | Bài theo thứ tự |
| --- | --- | --- | --- |
| 9400101 | Khoa Private Five | A, riêng tư | 9300001, 9300002, 9300003, 9300004, 9300005 |
| 9400102 | Khoa Restricted Public | A, công khai | 9300006, 9300053 (bị hạn chế, không hiện), 9300007, 9300008 |
| 9400103 | Khoa Shared With B | A, công khai, cộng tác, B là cộng tác viên | 9300005 (A thêm), 9300008 (B thêm) |
| 9400104 | Khoa Empty Playlist | A, riêng tư | Không có bài |
| 9400105 | Khoa Fifty One Songs | A, riêng tư | 9300001 đến 9300051 |
| 9400106 | B Public For A | B, công khai | 9300007 |
| 9400002 | PA5 Private Draft | A, riêng tư | 9300052 |
| 9400001 | PA5 Public Study Mix | Playlist chính thức, công khai | 9300001, 9300004 |
| 9400003 | PA5 Shared Collab | A, cộng tác, B là cộng tác viên | 9300005, 9300008 |

Nạp lại dữ liệu đưa sáu playlist 9400101 đến 9400106 về đúng bảng này: tên, trạng thái, bài, cộng tác viên, lời mời và mục đã lưu. Nó không xóa bài đã thích, playlist tạo thêm trong ca, bài đã thêm vào 9400003 và mục đã lưu của 9400001. Tự xóa các thứ này sau ca, hoặc khởi động lại không có `--keep` để có cơ sở dữ liệu mới.

**P1 · Làm hỏng việc ghi vào một bảng.** Thay `TEN_BANG` bằng tên bảng ghi ở UC. Khi công thức đang bật, thao tác ghi vào bảng đó trả 500. Lệnh thứ hai gỡ công thức, luôn chạy nó trước ca tiếp theo.

```
node docs/test/pa5/local-stack/start.mjs --sql "CREATE OR REPLACE FUNCTION public.khoa_loi() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''khoa loi thu''; END'; CREATE TRIGGER khoa_loi BEFORE INSERT OR UPDATE OR DELETE ON public.TEN_BANG FOR EACH ROW EXECUTE FUNCTION public.khoa_loi()"
node docs/test/pa5/local-stack/start.mjs --sql "DROP FUNCTION public.khoa_loi() CASCADE"
```

**P2 · Làm hỏng việc đọc playlist.** Khi công thức đang bật, Thư viện và trang playlist nhận 500. Lệnh thứ hai gỡ công thức.

```
node docs/test/pa5/local-stack/start.mjs --sql "REVOKE SELECT ON public.playlists FROM service_role"
node docs/test/pa5/local-stack/start.mjs --sql "GRANT SELECT ON public.playlists TO service_role"
```

**P3 · Đọc thứ tự bài trong cơ sở dữ liệu.** Thay ID playlist khi cần. `sort_order` bắt đầu từ 0.

```
node docs/test/pa5/local-stack/start.mjs --sql "SELECT song_id, sort_order FROM playlist_songs WHERE playlist_id = 9400102 ORDER BY sort_order"
```

**P4 · Lời mời và ID tài khoản.** Lệnh 1 đọc trạng thái và mã lời mời (cột `invite_token`), trong bảng ca viết là MA_LOI_MOI. Lệnh 2 cho lời mời đang chờ hết hạn. Lệnh 3 đọc ID tài khoản, trong bảng ca viết là ID_B cho B. Lệnh 4 đọc danh sách cộng tác viên. Thay ID playlist khi cần. Không đưa mã lời mời vào evidence.

```
node docs/test/pa5/local-stack/start.mjs --sql "SELECT status, expires_at, invite_token FROM playlist_invitations WHERE playlist_id = 9400101 ORDER BY created_at"
node docs/test/pa5/local-stack/start.mjs --sql "UPDATE playlist_invitations SET expires_at = now() - interval '1 minute' WHERE playlist_id = 9400101 AND status = 'pending'"
node docs/test/pa5/local-stack/start.mjs --sql "SELECT id, email FROM users ORDER BY email"
node docs/test/pa5/local-stack/start.mjs --sql "SELECT shared_with_user_id FROM playlist_shared_users WHERE playlist_id = 9400101"
```

**P5 · AI giả trên cổng 8000.** Lưu đoạn dưới thành `ai-gia.mjs` ở một thư mục ngoài repository. Khởi động `start.mjs` xong mới chạy AI giả, và không chạy dịch vụ AI thật cùng lúc. Các ID cần trả về ghi sau tên tệp, ví dụ `node ai-gia.mjs 9300001-9300010`. Mỗi yêu cầu nhận được in ra một dòng gồm số thứ tự, số ký tự và nội dung. Ctrl+C để dừng rồi chạy lại với danh sách khác.

```js
import http from 'node:http';

const ids = process.argv.slice(2).flatMap((part) => {
  const [first, last = first] = part.split('-').map(Number);
  return Array.from({ length: last - first + 1 }, (_, index) => String(first + index));
});
let count = 0;
http.createServer((request, response) => {
  let body = '';
  request.setEncoding('utf8').on('data', (chunk) => { body += chunk; }).on('end', () => {
    response.setHeader('Content-Type', 'application/json');
    if (request.url !== '/ai/playlist/generate') { response.statusCode = 404; response.end('{}'); return; }
    const { prompt } = JSON.parse(body);
    count += 1;
    console.log(`Yêu cầu ${count}: ${prompt.length} ký tự, ${prompt}`);
    response.end(JSON.stringify({ title: 'Thử', reason: 'Lý do thử', tracks: ids.map((song_id) => ({ song_id })) }));
  });
}).listen(8000, 'localhost', () => console.log(`AI giả đang chạy, trả ${ids.length} ID.`));
```

**P6 · Chuỗi dài đúng số ký tự.** Thay 81 bằng số cần dùng rồi chép kết quả.

```
node -e "console.log('a'.repeat(81))"
```

**P7 · Hạn chế một bài đang phát được.** Mở trang trước, sau đó chạy lệnh đầu. Lệnh thứ hai bỏ hạn chế, luôn chạy nó sau ca.

```
node docs/test/pa5/local-stack/start.mjs --sql "UPDATE songs SET admin_restricted = true WHERE song_id = 9300009"
node docs/test/pa5/local-stack/start.mjs --sql "UPDATE songs SET admin_restricted = false WHERE song_id = 9300009"
```

## UC-060-001 · View Playlists In Library

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-001-view-playlists-in-library.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Lúc bắt đầu, Thư viện của A có 7 playlist (9400101 đến 9400105, 9400002, 9400003), của B có 3 (9400103, 9400106, 9400003), của C không có. Mỗi tài khoản còn có “Bài hát đã thích”.

- Ca 01: đối chiếu với 7 playlist của A.
- Ca 02 và 09: 9400106 “B Public For A”. A lưu playlist này trước, Thư viện của A khi đó có thêm “B Public For A”.
- Ca 05: tài khoản C.
- Ca 07: mở 9400101 rồi quay về.
- Ca 10: bật công thức P2, tải lại Thư viện, gỡ P2 rồi bấm Thử lại.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061 và UC library list: danh sách owner, rỗng, phân trang/refresh nếu có, private/public state và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-001-01"></a>`PA5-TC-060-001-01` | Dịch vụ thật | Mở thư viện với A có playlist riêng tự tạo | đúng danh sách và chủ sở hữu. |
| <a id="pa5-tc-060-001-02"></a>`PA5-TC-060-001-02` | Dịch vụ thật | A đã đánh dấu playlist công khai của người khác | thấy mục phù hợp trong thư viện. |
| <a id="pa5-tc-060-001-03"></a>`PA5-TC-060-001-03` | Dịch vụ thật | B mở Thư viện và chọn bộ lọc Playlist. | Có “Khoa Shared With B” (9400103) và “PA5 Shared Collab” (9400003), mỗi playlist một lần. Không có “Khoa Private Five” (9400101). |
| <a id="pa5-tc-060-001-04"></a>`PA5-TC-060-001-04` | Dịch vụ thật | Dùng bộ lọc playlist trong Library | danh sách gồm đúng loại mục. |
| <a id="pa5-tc-060-001-05"></a>`PA5-TC-060-001-05` | Dịch vụ thật | Tài khoản mới chưa có playlist | hiện trạng thái thư viện rỗng. |
| <a id="pa5-tc-060-001-06"></a>`PA5-TC-060-001-06` | Dịch vụ thật | Tạo playlist rồi quay lại thư viện | mục mới xuất hiện một lần. |
| <a id="pa5-tc-060-001-07"></a>`PA5-TC-060-001-07` | Dịch vụ thật | Mở playlist từ thư viện rồi quay về | đúng ID và danh sách. |
| <a id="pa5-tc-060-001-08"></a>`PA5-TC-060-001-08` | Dịch vụ thật | Đổi từ A sang B | không thấy dữ liệu riêng của A. |
| <a id="pa5-tc-060-001-09"></a>`PA5-TC-060-001-09` | Fixture | A đã lưu 9400106 “B Public For A”. B chuyển 9400106 sang riêng tư. A tải lại Thư viện. | Thư viện của A không còn “B Public For A”. Bảy playlist 9400101 đến 9400105, 9400002 và 9400003 vẫn còn, mỗi playlist một lần. |
| <a id="pa5-tc-060-001-10"></a>`PA5-TC-060-001-10` | Fallback | API thư viện lỗi | có thông báo và lần thử lại đọc đúng dữ liệu. |

## UC-060-002 · Create Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-002-create-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — A tạo playlist bằng nút Tạo playlist trong Thư viện. Giới hạn là 80 ký tự cho tên và 300 ký tự cho mô tả (061-FR-003), chuỗi dài lấy bằng công thức P6. Xóa playlist đã tạo sau mỗi ca.

- Ca 06: tên đúng 80 ký tự và mô tả đúng 300 ký tự, POST /playlists trả 201.
- Ca 09: gửi hai lần cùng một POST /playlists bằng token của A với `{"title":"Khoa Case 002-09","requestKey":"khoa-060-002-09"}`. Hai phản hồi có cùng `id`, Thư viện có một playlist mới.
- Ca 10: bật công thức P1 cho bảng `playlists`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, create flow: title/description, giới hạn 80/300, private default, cover, validation, retry và readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-002-01"></a>`PA5-TC-060-002-01` | Dịch vụ thật | Tạo playlist có tên hợp lệ | lưu một playlist đúng chủ và xuất hiện ở thư viện. |
| <a id="pa5-tc-060-002-02"></a>`PA5-TC-060-002-02` | Dịch vụ thật | Nhập thêm mô tả hoặc các trường tùy chọn được hỗ trợ | đọc lại giá trị chính xác. |
| <a id="pa5-tc-060-002-03"></a>`PA5-TC-060-002-03` | Dịch vụ thật | Mở hộp thoại và hủy | không có playlist mới. |
| <a id="pa5-tc-060-002-04"></a>`PA5-TC-060-002-04` | Dịch vụ thật | Bỏ trống tên bắt buộc | báo ngay tại form. |
| <a id="pa5-tc-060-002-05"></a>`PA5-TC-060-002-05` | Dịch vụ thật | A mở Tạo playlist, nhập tên gồm 5 dấu cách rồi bấm Tạo playlist. | Form báo “Vui lòng đặt tên cho playlist.” và vẫn mở. Không có POST /playlists, Thư viện không có playlist mới. |
| <a id="pa5-tc-060-002-06"></a>`PA5-TC-060-002-06` | Dịch vụ thật | Tên đúng mốc tối đa | chấp nhận theo 061. |
| <a id="pa5-tc-060-002-07"></a>`PA5-TC-060-002-07` | Dịch vụ thật | (a) A dán tên 81 ký tự (công thức P6) vào form Tạo playlist rồi bấm Tạo playlist. (b) Gọi POST /playlists bằng token của A với title 81 ký tự. | (a) Form báo tên vượt quá 80 ký tự, vẫn mở và không lưu. (b) API trả 400 VALIDATION_ERROR. Thư viện không có playlist mới sau cả hai bước. |
| <a id="pa5-tc-060-002-08"></a>`PA5-TC-060-002-08` | Dịch vụ thật | Kiểm chế độ hiển thị lúc mới tạo | đúng mặc định và quyền truy cập. |
| <a id="pa5-tc-060-002-09"></a>`PA5-TC-060-002-09` | Fixture | Gửi lại cùng ý định sau khi mất phản hồi | đọc lại một playlist theo hợp đồng lưu. |
| <a id="pa5-tc-060-002-10"></a>`PA5-TC-060-002-10` | Fallback | Lỗi khi tạo trên DB thử | hiện lỗi và chưa có bản ghi dở dang. |

## UC-060-003 · View Playlist Details

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-003-view-playlist-details.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng các playlist trong bảng của nhóm 060.

- Ca 01 và 09: A với 9400101.
- Ca 02: B với 9400103. Ca 03: khách với 9400106.
- Ca 04: B mở 9400101, trang hiện “Không tìm thấy playlist” và GET /playlists/9400101 trả 404 theo hợp đồng API 061.
- Ca 05: A với 9400104. Ca 06: A với 9400102.
- Ca 07: A xóa 9400104 rồi mở lại link của nó.
- Ca 08: “playlist A” là 9400101, “playlist B” là 9400103.
- Ca 10: bật công thức P2, tải lại 9400101, gỡ P2 rồi bấm Thử lại.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, detail/visibility flows: public, owner-private, unrelated listener, missing playlist và metadata/count readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-003-01"></a>`PA5-TC-060-003-01` | Dịch vụ thật | Chủ mở playlist riêng | đúng metadata và thứ tự bài. |
| <a id="pa5-tc-060-003-02"></a>`PA5-TC-060-003-02` | Dịch vụ thật | B mở 9400103. | Hiện “Khoa Shared With B”, nhãn “PLAYLIST CỘNG TÁC” và 2 bài theo thứ tự 9300005, 9300008. B có nút Thêm bài hát, không có nút Chỉnh sửa playlist, Quản lý cộng tác và Xóa playlist. |
| <a id="pa5-tc-060-003-03"></a>`PA5-TC-060-003-03` | Dịch vụ thật | Khách mở playlist công khai qua link | thấy dữ liệu công khai. |
| <a id="pa5-tc-060-003-04"></a>`PA5-TC-060-003-04` | Dịch vụ thật | Tài khoản ngoài chia sẻ mở playlist riêng | bị từ chối và không lộ bài trong playlist. |
| <a id="pa5-tc-060-003-05"></a>`PA5-TC-060-003-05` | Dịch vụ thật | Mở playlist trống | có trạng thái trống, hiểu cách tiếp tục. |
| <a id="pa5-tc-060-003-06"></a>`PA5-TC-060-003-06` | Fixture | A mở 9400102, trong đó bài 9300053 “Restricted Track Control” đang bị hạn chế. | Hiện đúng 3 bài theo thứ tự 9300006, 9300007, 9300008. Đầu trang ghi 3 bài hát và 12 phút. Không có tên “Restricted Track Control”. |
| <a id="pa5-tc-060-003-07"></a>`PA5-TC-060-003-07` | Dịch vụ thật | Mở link đã bị xóa | báo playlist không tồn tại. |
| <a id="pa5-tc-060-003-08"></a>`PA5-TC-060-003-08` | Dịch vụ thật | Đổi từ playlist A sang B nhanh | trang hiển thị metadata và thứ tự của B. |
| <a id="pa5-tc-060-003-09"></a>`PA5-TC-060-003-09` | Dịch vụ thật | Tải lại sau khi chủ đổi metadata hoặc thứ tự | dữ liệu mới đọc lại đúng. |
| <a id="pa5-tc-060-003-10"></a>`PA5-TC-060-003-10` | Fallback | Dịch vụ chi tiết bị lỗi | báo lỗi và có đường thử lại. |

## UC-060-004 · Edit Playlist Metadata

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-004-edit-playlist-metadata.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — A sửa 9400101 trong hộp Chỉnh sửa playlist, trừ các ca ghi khác dưới đây. Giới hạn là 80 ký tự cho tên và 300 ký tự cho mô tả, chuỗi dài lấy bằng công thức P6.

- Ca 03: 9400102 đang công khai. Sau khi chuyển sang riêng tư, khách mở link thấy “Không tìm thấy playlist”.
- Ca 05: B với 9400103.
- Ca 10: bật công thức P1 cho bảng `playlists`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, edit metadata: owner update, boundary/invalid values, non-owner denial, conflict và persistence sau reload.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-004-01"></a>`PA5-TC-060-004-01` | Dịch vụ thật | Chủ đổi tên | danh sách và trang chi tiết đọc lại tên mới. |
| <a id="pa5-tc-060-004-02"></a>`PA5-TC-060-004-02` | Dịch vụ thật | Chủ sửa mô tả | đúng giá trị sau khi reload. |
| <a id="pa5-tc-060-004-03"></a>`PA5-TC-060-004-03` | Dịch vụ thật | Đổi công khai sang riêng | khách không còn thấy theo chính sách. |
| <a id="pa5-tc-060-004-04"></a>`PA5-TC-060-004-04` | Dịch vụ thật | Đổi riêng sang công khai | khách truy cập được bằng link hợp lệ. |
| <a id="pa5-tc-060-004-05"></a>`PA5-TC-060-004-05` | Dịch vụ thật | B mở 9400103, sau đó gọi PUT /playlists/9400103 bằng token của B với `{"title":"X"}`. | Trang không có nút Chỉnh sửa playlist. API trả 403 FORBIDDEN. Tải lại trang, tên vẫn là “Khoa Shared With B”. |
| <a id="pa5-tc-060-004-06"></a>`PA5-TC-060-004-06` | Dịch vụ thật | Dùng tên trống hoặc toàn khoảng trắng | có báo lỗi. |
| <a id="pa5-tc-060-004-07"></a>`PA5-TC-060-004-07` | Dịch vụ thật | Thử đúng giới hạn độ dài | lưu được. |
| <a id="pa5-tc-060-004-08"></a>`PA5-TC-060-004-08` | Dịch vụ thật | (a) A mở Chỉnh sửa playlist của 9400101, dán tên 81 ký tự (công thức P6) rồi bấm Lưu thay đổi. (b) Gọi PUT /playlists/9400101 bằng token của A với title 81 ký tự. | (a) Form báo tên vượt quá 80 ký tự, vẫn mở và không lưu. (b) API trả 400 VALIDATION_ERROR. Tải lại trang, tên vẫn là “Khoa Private Five”. |
| <a id="pa5-tc-060-004-09"></a>`PA5-TC-060-004-09` | Dịch vụ thật | Hủy trước lưu | metadata đã lưu không đổi. |
| <a id="pa5-tc-060-004-10"></a>`PA5-TC-060-004-10` | Fallback | Dịch vụ lưu lỗi | báo thực tế và so lại giá trị cũ. |

## UC-060-005 · Delete Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-005-delete-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng các playlist trong bảng của nhóm 060, nạp lại dữ liệu sau mỗi ca.

- Ca 01, 02 và 10: 9400101. Ca 06 và 08: 9400104.
- Ca 03: B với 9400103. Ca 04: A với 9400106. Trang không có nút Xóa playlist nên gọi thêm DELETE /playlists/ID bằng token của người thử, API trả 403.
- Ca 05: khách với 9400106.
- Ca 07: xóa 9400105 rồi mở album 9200001 để kiểm bài gốc.
- Ca 09: A xóa 9400102, B mở lại link của nó.
- Ca 10: bật công thức P1 cho bảng `playlists`, đọc lại phải còn đủ 5 bài.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, delete flow: confirm/cancel, owner permission, deleted resource readback và không xóa nhầm playlist khác.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-005-01"></a>`PA5-TC-060-005-01` | Dịch vụ thật | Chủ xác nhận xóa playlist riêng dùng thử | biến mất khỏi thư viện và link trả không tồn tại. |
| <a id="pa5-tc-060-005-02"></a>`PA5-TC-060-005-02` | Dịch vụ thật | Hủy xác nhận | playlist vẫn có cùng ID và bài. |
| <a id="pa5-tc-060-005-03"></a>`PA5-TC-060-005-03` | Dịch vụ thật | Cộng tác viên thử xóa playlist không thuộc mình | bị từ chối. |
| <a id="pa5-tc-060-005-04"></a>`PA5-TC-060-005-04` | Dịch vụ thật | Listener khác thử xóa playlist công khai | không đổi trạng thái. |
| <a id="pa5-tc-060-005-05"></a>`PA5-TC-060-005-05` | Dịch vụ thật | Khách mở /playlist/9400106, sau đó gọi DELETE /playlists/9400106 không có token. | Trang không có nút Xóa playlist. API trả 401 UNAUTHORIZED. Tải lại trang vẫn thấy “B Public For A” với 1 bài hát. |
| <a id="pa5-tc-060-005-06"></a>`PA5-TC-060-005-06` | Dịch vụ thật | Xóa playlist trống | áp dụng cùng xác nhận và kết quả. |
| <a id="pa5-tc-060-005-07"></a>`PA5-TC-060-005-07` | Dịch vụ thật | Xóa playlist có bài | bài gốc vẫn xuất hiện trong catalog. |
| <a id="pa5-tc-060-005-08"></a>`PA5-TC-060-005-08` | Fixture | A mở 9400104 ở hai cửa sổ và xóa nó ở cửa sổ 1. Chờ 10 giây ở cửa sổ 2, sau đó gọi DELETE /playlists/9400104 bằng token của A. | Cửa sổ 2 hiện “Không tìm thấy playlist”. API trả 404 NOT_FOUND. Thư viện của A không có “Khoa Empty Playlist”. |
| <a id="pa5-tc-060-005-09"></a>`PA5-TC-060-005-09` | Fixture | Sau xóa, mở link đã chia sẻ bằng phiên khác | không khôi phục được playlist. |
| <a id="pa5-tc-060-005-10"></a>`PA5-TC-060-005-10` | Fallback | Dịch vụ lưu lỗi | vẫn đọc được playlist và không báo đã xóa. |

## UC-060-006 · Bookmark Public Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-006-bookmark-public-playlist.md) · Nhóm `060` · [Spec Kit `061`](../../../../specs/060-playlist-management/061-playlist-crud/spec.md) · [Quickstart](../../../../specs/060-playlist-management/061-playlist-crud/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Lúc bắt đầu chưa tài khoản nào lưu playlist nào. Đặc tả không có thao tác bỏ lưu (Q-060-03) nên không có ca gỡ mục đã lưu.

- Ca 01 đến 07 và 10: 9400106 của B.
- Ca 08: 9400001. Giao diện không có nút bỏ lưu, nên sau ca chạy `node docs/test/pa5/local-stack/start.mjs --sql "DELETE FROM playlist_bookmarks WHERE playlist_id = 9400001"`.
- Ca 09: 9400102.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 061, bookmark public playlist: public/private boundary, repeat save, library readback và account isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-006-01"></a>`PA5-TC-060-006-01` | Dịch vụ thật | A đánh dấu playlist công khai của B | xuất hiện trong thư viện của A với đúng ID. |
| <a id="pa5-tc-060-006-02"></a>`PA5-TC-060-006-02` | Dịch vụ thật | A đã lưu 9400106. B đổi tên nó thành “B Public Đổi Tên”. A tải lại Thư viện rồi mở playlist này. | Thư viện của A hiện “B Public Đổi Tên”. Trong playlist, A thấy nút “Đã lưu vào thư viện” và không có nút Thêm bài hát, Chỉnh sửa playlist, Xóa playlist. |
| <a id="pa5-tc-060-006-03"></a>`PA5-TC-060-006-03` | Dịch vụ thật | Reload sau đánh dấu | trạng thái được giữ. |
| <a id="pa5-tc-060-006-04"></a>`PA5-TC-060-006-04` | Dịch vụ thật | Thử lặp bấm lưu cùng mục | dữ liệu không có bản trùng. |
| <a id="pa5-tc-060-006-05"></a>`PA5-TC-060-006-05` | Dịch vụ thật | Khách thử lưu công khai | yêu cầu đăng nhập trước khi lưu. |
| <a id="pa5-tc-060-006-06"></a>`PA5-TC-060-006-06` | Fixture | B chuyển 9400106 sang riêng tư. Sau đó gọi PUT /playlists/9400106/bookmark bằng token của A. | API trả 404 NOT_FOUND. Thư viện của A không có “B Public For A”. |
| <a id="pa5-tc-060-006-07"></a>`PA5-TC-060-006-07` | Fixture | A lưu 9400106, sau đó B xóa playlist này. A tải lại Thư viện rồi mở /playlist/9400106. | Thư viện của A không còn “B Public For A”. Link hiện “Không tìm thấy playlist”. |
| <a id="pa5-tc-060-006-08"></a>`PA5-TC-060-006-08` | Dịch vụ thật | A và B cùng mở playlist chính thức 9400001. Chỉ A bấm Lưu playlist, sau đó B tải lại trang. | A thấy nút “Đã lưu vào thư viện”, B vẫn thấy nút “Lưu playlist”. “PA5 Public Study Mix” có trong Thư viện của A và không có trong Thư viện của B. |
| <a id="pa5-tc-060-006-09"></a>`PA5-TC-060-006-09` | Dịch vụ thật | A mở 9400102, playlist công khai do chính A tạo, rồi mở Thư viện. | Trang 9400102 không có nút “Lưu playlist”. Thư viện có “Khoa Restricted Public” đúng một lần. |
| <a id="pa5-tc-060-006-10"></a>`PA5-TC-060-006-10` | Fallback | Bật công thức P1 cho bảng playlist_bookmarks. A mở 9400106 và bấm Lưu playlist. Gỡ P1 rồi bấm Lưu playlist lần nữa. | Lần đầu PUT /playlists/9400106/bookmark trả 500, có thông báo lỗi và nút vẫn là “Lưu playlist”. Lần sau trả 200 và Thư viện của A có “B Public For A” đúng một lần. |

## UC-060-007 · Add Songs To Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-007-add-songs-to-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — A là chủ của 9400101, A và B cùng sửa được 9400103.

- Ca 01: 9400101.
- Ca 02: thêm 9300009 vào 9400101 từ menu “…” của bài.
- Ca 03: thêm 9300009 rồi 9300010 vào 9400101. Playlist có 7 bài, hai bài mới ở cuối theo thứ tự đã thêm.
- Ca 04: thêm lại 9300001 vào 9400101 từ menu “…” của bài.
- Ca 05: B thêm 9300009 vào 9400103.
- Ca 06: gọi POST /playlists/9400101/songs bằng token của B với `{"songIds":["9300009"]}`, API trả 403.
- Ca 07: A mở hộp Thêm bài hát của 9400101, tìm 9300009, bật công thức P7 rồi bấm Thêm. API trả 422, playlist vẫn có 5 bài.
- Ca 09: gửi cùng lúc hai POST /playlists/9400103/songs, A thêm 9300009 và B thêm 9300010. Đọc lại có 4 bài với `sort_order` 0 đến 3, không trùng.
- Ca 10: bật công thức P1 cho bảng `playlist_songs`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, add-song flows: playable item, duplicate, unavailable item, permission, totals/duration, two-session edit và persisted order.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-007-01"></a>`PA5-TC-060-007-01` | Dịch vụ thật | A mở 9400101, bấm Thêm bài hát, tìm “Midnight Tea” rồi bấm Thêm ở bài 9300009. | Có thông báo đã thêm, nút đổi thành “Đã thêm” và không bấm được nữa. Playlist ghi 6 bài hát, 19 phút, 9300009 ở cuối. |
| <a id="pa5-tc-060-007-02"></a>`PA5-TC-060-007-02` | Dịch vụ thật | Chủ dùng menu bài hát | chọn đúng playlist đích và đọc lại ID. |
| <a id="pa5-tc-060-007-03"></a>`PA5-TC-060-007-03` | Dịch vụ thật | Thêm vài bài đã chọn | số bài và thứ tự khớp theo 062. |
| <a id="pa5-tc-060-007-04"></a>`PA5-TC-060-007-04` | Dịch vụ thật | Thêm bài đang có | báo trùng và không tạo bản ghi lặp. |
| <a id="pa5-tc-060-007-05"></a>`PA5-TC-060-007-05` | Dịch vụ thật | Cộng tác viên hợp lệ thêm bài | A tải lại thấy đúng thay đổi. |
| <a id="pa5-tc-060-007-06"></a>`PA5-TC-060-007-06` | Dịch vụ thật | Người không có quyền thử thêm | playlist giữ nguyên. |
| <a id="pa5-tc-060-007-07"></a>`PA5-TC-060-007-07` | Fixture | Bài vừa bị hạn chế/không tồn tại | thao tác phản hồi đúng và không thêm mục sai. |
| <a id="pa5-tc-060-007-08"></a>`PA5-TC-060-007-08` | Dịch vụ thật | Ở /album/9200001, A mở menu “…” của 9300007, chọn Thêm vào playlist rồi bấm phím Escape. | Hộp thoại đóng. Không có POST /playlists/…/songs trong Network, số bài của mọi playlist giữ nguyên. |
| <a id="pa5-tc-060-007-09"></a>`PA5-TC-060-007-09` | Fixture | Hai thao tác thêm gần nhau trên môi trường thử | thứ tự và số bản ghi nhất quán. |
| <a id="pa5-tc-060-007-10"></a>`PA5-TC-060-007-10` | Fallback | Lỗi lúc lưu | UI có phản hồi và đọc lại theo trạng thái backend. |

## UC-060-008 · Remove Song From Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-008-remove-song-from-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Xóa bài bằng menu “…”, mục Xóa khỏi playlist.

- Ca 01, 05, 06 và 10: bài 9300003 của 9400101.
- Ca 02: 9400106. Ca 09: 9400102.
- Ca 03: B xóa 9300005 khỏi 9400103.
- Ca 04: gọi DELETE /playlists/9400106/songs/9300007 bằng token của A, API trả 403.
- Ca 07: xóa 9300005 khỏi 9400101. Bài vẫn có trong 9400103 và album 9200001.
- Ca 08: gửi cùng lúc DELETE /playlists/9400101/songs/9300003 và PUT /playlists/9400101/songs/order với `{"songIds":["9300005","9300001","9300002","9300003","9300004"]}`. Đọc lại còn 4 bài, không có 9300003, không trùng.
- Ca 10: bật công thức P1 cho bảng `playlist_songs`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, remove-song flows: present/missing item, owner/editor, denied write, derived count/duration and readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-008-01"></a>`PA5-TC-060-008-01` | Dịch vụ thật | Chủ xóa bài ở giữa | đúng một ID biến mất, thứ tự còn lại giữ đúng. |
| <a id="pa5-tc-060-008-02"></a>`PA5-TC-060-008-02` | Dịch vụ thật | B mở 9400106, mở menu “…” của bài duy nhất 9300007 và chọn Xóa khỏi playlist. | Có thông báo “Đã xóa “Neon Gym Surge 07” khỏi B Public For A.”. Playlist vẫn mở được, ghi 0 bài hát và hiện “Playlist chưa có bài hát”. |
| <a id="pa5-tc-060-008-03"></a>`PA5-TC-060-008-03` | Dịch vụ thật | Cộng tác viên được cấp quyền xóa | chủ mở lại thấy thay đổi đúng. |
| <a id="pa5-tc-060-008-04"></a>`PA5-TC-060-008-04` | Dịch vụ thật | Người ngoài thử xóa bài | yêu cầu bị từ chối. |
| <a id="pa5-tc-060-008-05"></a>`PA5-TC-060-008-05` | Dịch vụ thật | Tải lại sau xóa | bài đã xóa không trở lại. |
| <a id="pa5-tc-060-008-06"></a>`PA5-TC-060-008-06` | Fixture | A mở 9400101 ở hai cửa sổ và xóa 9300003 ở cửa sổ 1. Chờ 10 giây ở cửa sổ 2, sau đó gọi DELETE /playlists/9400101/songs/9300003 bằng token của A. | Cửa sổ 2 không còn 9300003 và ghi 4 bài hát. Sau yêu cầu thứ hai, đọc lại vẫn còn đủ 9300001, 9300002, 9300004, 9300005 theo thứ tự này. |
| <a id="pa5-tc-060-008-07"></a>`PA5-TC-060-008-07` | Dịch vụ thật | Xóa bài khỏi một playlist | bài vẫn có trong catalog và playlist khác. |
| <a id="pa5-tc-060-008-08"></a>`PA5-TC-060-008-08` | Fixture | Thao tác xóa đồng thời với đổi thứ tự | dữ liệu đọc lại nhất quán. |
| <a id="pa5-tc-060-008-09"></a>`PA5-TC-060-008-09` | Dịch vụ thật | Gọi DELETE /playlists/9400102/songs/9300053 bằng token của A. Bài này đang bị hạn chế nên trang không hiện nó. | API trả 200. Công thức P3 cho 9400102 không còn hàng 9300053, thứ tự còn lại là 9300006, 9300007, 9300008. |
| <a id="pa5-tc-060-008-10"></a>`PA5-TC-060-008-10` | Fallback | Backend xóa lỗi | không mất bài trên lần đọc lại, có thông báo. |

## UC-060-009 · Reorder Songs In Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-009-reorder-songs-in-playlist.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng 9400101 của A, trừ các ca ghi khác dưới đây.

- Ca 04: B đưa 9300008 lên đầu 9400103.
- Ca 05: A gỡ B khỏi 9400103, sau đó gọi PUT /playlists/9400103/songs/order bằng token của B với `{"songIds":["9300008","9300005"]}`, API trả 403.
- Ca 06: 9400102.
- Ca 07: yêu cầu trong ca không gửi `If-Match` nên nhận 409. Giao diện luôn gửi header này, khi đó mã là 412 PLAYLIST_CHANGED.
- Ca 10: bật công thức P1 cho bảng `playlist_songs`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062/065, reorder flows: valid order, stale revision, concurrent A/B write, denied editor and order after reload.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-009-01"></a>`PA5-TC-060-009-01` | Dịch vụ thật | A mở 9400101, kéo tay nắm ⋮⋮ của 9300004 lên đầu rồi tải lại trang. | Có thông báo đã lưu thứ tự mới. Sau khi tải lại, thứ tự trên trang và ở công thức P3 cho 9400101 đều là 9300004, 9300001, 9300002, 9300003, 9300005. |
| <a id="pa5-tc-060-009-02"></a>`PA5-TC-060-009-02` | Dịch vụ thật | Dùng nút/phím điều khiển đổi thứ tự | đúng vị trí và focus. |
| <a id="pa5-tc-060-009-03"></a>`PA5-TC-060-009-03` | Dịch vụ thật | Kéo thả trùng vị trí | thứ tự giữ nguyên. |
| <a id="pa5-tc-060-009-04"></a>`PA5-TC-060-009-04` | Dịch vụ thật | Cộng tác viên còn quyền đổi thứ tự | chủ đọc lại đúng thay đổi. |
| <a id="pa5-tc-060-009-05"></a>`PA5-TC-060-009-05` | Dịch vụ thật | Người đã bị thu hồi quyền | thao tác bị từ chối và trạng thái giữ nguyên. |
| <a id="pa5-tc-060-009-06"></a>`PA5-TC-060-009-06` | Fixture | A mở 9400102 và kéo 9300008 lên đầu. Trước đó bài bị hạn chế 9300053 có sort_order 1. | Trang hiện 9300008, 9300006, 9300007. Công thức P3 cho 9400102 trả 9300008, 9300053, 9300006, 9300007 với sort_order 0, 1, 2, 3, bài 9300053 vẫn ở sort_order 1. |
| <a id="pa5-tc-060-009-07"></a>`PA5-TC-060-009-07` | Fixture | A xóa 9300004 khỏi 9400101. Sau đó gọi PUT /playlists/9400101/songs/order bằng token của A, không có header If-Match, với thứ tự cũ `{"songIds":["9300001","9300002","9300003","9300004","9300005"]}`. | API trả 409 PLAYLIST_CHANGED vì thứ tự gửi còn 9300004. Đọc lại còn 9300001, 9300002, 9300003, 9300005 theo thứ tự này. |
| <a id="pa5-tc-060-009-08"></a>`PA5-TC-060-009-08` | Fixture | Gọi lần lượt hai PUT /playlists/9400101/songs/order bằng token của A, không có header If-Match. Lần 1 gửi thứ tự 9300005, 9300001, 9300002, 9300003, 9300004. Lần 2 gửi thứ tự 9300003, 9300001, 9300002, 9300004, 9300005. Tải lại trang 9400101. | Cả hai lần trả 200. Trang hiện thứ tự của lần 2: 9300003, 9300001, 9300002, 9300004, 9300005. Đủ 5 bài, không trùng. |
| <a id="pa5-tc-060-009-09"></a>`PA5-TC-060-009-09` | Dịch vụ thật | Chọn phát playlist vừa sắp xếp | phát theo thứ tự đã lưu khi tắt shuffle. |
| <a id="pa5-tc-060-009-10"></a>`PA5-TC-060-009-10` | Fallback | Lưu thứ tự lỗi | UI báo và đọc lại thứ tự đã lưu trước đó. |

## UC-060-010 · Toggle Like Song

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-010-toggle-like-song.md) · Nhóm `060` · [Spec Kit `062`](../../../../specs/060-playlist-management/062-playlist-song-management/spec.md) · [Quickstart](../../../../specs/060-playlist-management/062-playlist-song-management/quickstart.md) · Wave 1 · Batch `KHOA-2` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Bài dùng cho mọi ca là 9300009 “Midnight Tea 09” trong album 9200001. Lúc bắt đầu chưa tài khoản nào thích bài nào. Bỏ thích 9300009 sau mỗi ca.

- Ca 09: mở /album/9200001, bật công thức P7 rồi mới bấm thích.
- Ca 10: bật công thức P1 cho bảng `user_liked_songs`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 062, like toggle: like/unlike transition, repeated action, Liked Songs synchronization, auth boundary and reload state.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-010-01"></a>`PA5-TC-060-010-01` | Dịch vụ thật | A mở /album/9200001 và bấm nút tim của 9300009. | Có thông báo đã thích bài hát và nút tim chuyển sang trạng thái đã thích. Playlist “Bài hát đã thích” trong Thư viện của A có 9300009 đúng một lần. |
| <a id="pa5-tc-060-010-02"></a>`PA5-TC-060-010-02` | Dịch vụ thật | Bỏ thích | mục mất và trạng thái khớp ở hai màn hình. |
| <a id="pa5-tc-060-010-03"></a>`PA5-TC-060-010-03` | Dịch vụ thật | Mở trình phát đầy đủ rồi kiểm lại trạng thái | thống nhất với thẻ bài. |
| <a id="pa5-tc-060-010-04"></a>`PA5-TC-060-010-04` | Dịch vụ thật | Reload sau khi thích | đọc đúng trạng thái theo tài khoản. |
| <a id="pa5-tc-060-010-05"></a>`PA5-TC-060-010-05` | Dịch vụ thật | Khách bấm thích | yêu cầu đăng nhập. |
| <a id="pa5-tc-060-010-06"></a>`PA5-TC-060-010-06` | Dịch vụ thật | A và B mở cùng bài | giá trị của A không ảnh hưởng B. |
| <a id="pa5-tc-060-010-07"></a>`PA5-TC-060-010-07` | Dịch vụ thật | Dùng hai màn hình cùng phiên | màn hình được tải lại phản ánh thay đổi mới. |
| <a id="pa5-tc-060-010-08"></a>`PA5-TC-060-010-08` | Fixture | Bấm liên tiếp | trạng thái cuối khớp lần ghi thành công. |
| <a id="pa5-tc-060-010-09"></a>`PA5-TC-060-010-09` | Fixture | Bài không khả dụng trong lúc thao tác | thông báo và không hiện yêu thích sai. |
| <a id="pa5-tc-060-010-10"></a>`PA5-TC-060-010-10` | Fallback | API cập nhật lỗi | UI báo lỗi, sau reload khớp DB. |

## UC-060-011 · Enable Collaboration On Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-011-enable-collaboration-on-playlist.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng 9400103 (đang cộng tác, B là cộng tác viên), trừ các ca ghi khác dưới đây.

- Ca 01, 02 và 09: 9400101 (chưa bật cộng tác).
- Ca 05: theo Quickstart 065, kịch bản 8, tắt cộng tác giữ nguyên bài và trạng thái hiển thị.
- Ca 06: gọi PUT /playlists/9400103/collaboration bằng token của B với `{"enabled":false}`, API trả 403.
- Ca 08: gửi hai lần PUT /playlists/9400103/collaboration bằng token của A với `{"enabled":true}`. Danh sách cộng tác viên có B đúng một lần.
- Ca 10: bật công thức P1 cho bảng `playlists`.

**Chờ chốt** — Ca 09 viết theo đề xuất của Khoa, chưa được xác nhận: người được mời chỉ có quyền sau khi bấm Chấp nhận. Nếu giữ 065-FR-065-03 thì không có lời mời chờ, B có quyền sửa ngay khi được mời và mất quyền khi A tắt cộng tác.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, collaboration state: owner enable/disable, public visibility, member write boundary, repeated toggle and readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-011-01"></a>`PA5-TC-060-011-01` | Dịch vụ thật | Chủ bật cộng tác trên playlist thử | huy hiệu/trạng thái hiện đúng và đọc lại sau reload. |
| <a id="pa5-tc-060-011-02"></a>`PA5-TC-060-011-02` | Dịch vụ thật | Mở quản lý cộng tác sau khi bật | thấy các lựa chọn mời được hỗ trợ. |
| <a id="pa5-tc-060-011-03"></a>`PA5-TC-060-011-03` | Dịch vụ thật | Chủ tắt cộng tác rồi xác nhận | quyền sửa của các thành viên bị gỡ. |
| <a id="pa5-tc-060-011-04"></a>`PA5-TC-060-011-04` | Dịch vụ thật | Hủy bước tắt | giữ dữ liệu, quyền và huy hiệu. |
| <a id="pa5-tc-060-011-05"></a>`PA5-TC-060-011-05` | Dịch vụ thật | A mở Quản lý cộng tác của 9400103, tắt Cho phép cộng tác và xác nhận. Sau đó gọi POST /playlists/9400103/songs bằng token của B với `{"songIds":["9300009"]}`. | Playlist còn đủ 9300005 và 9300008. Trạng thái vẫn là công khai, khách vẫn mở được /playlist/9400103. Yêu cầu của B trả 403 FORBIDDEN và số bài vẫn là 2. |
| <a id="pa5-tc-060-011-06"></a>`PA5-TC-060-011-06` | Dịch vụ thật | Cộng tác viên thử bật/tắt thay chủ | bị từ chối. |
| <a id="pa5-tc-060-011-07"></a>`PA5-TC-060-011-07` | Dịch vụ thật | Khách mở chức năng quản lý | không thao tác được. |
| <a id="pa5-tc-060-011-08"></a>`PA5-TC-060-011-08` | Fixture | Lặp lại yêu cầu cùng trạng thái | kết quả và danh sách thành viên nhất quán. |
| <a id="pa5-tc-060-011-09"></a>`PA5-TC-060-011-09` | Fixture | A bật cộng tác trên 9400101 và mời pa5-listener-b@example.test. B mở lời mời và để nguyên trang. A tắt cộng tác, sau đó B bấm Chấp nhận. | POST /playlist-invitations/MA_LOI_MOI/respond trả 404 NOT_FOUND. Công thức P4 cho thấy lời mời có status revoked và 9400101 không có cộng tác viên nào. |
| <a id="pa5-tc-060-011-10"></a>`PA5-TC-060-011-10` | Fallback | Lưu trạng thái lỗi | không báo thành công sai, đọc lại đúng quyền cũ. |

## UC-060-012 · Invite Collaborators

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-012-invite-collaborators.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Email mời là pa5-listener-b@example.test. B xem lời mời ở menu tài khoản, mục Thông báo. MA_LOI_MOI và danh sách cộng tác viên lấy bằng công thức P4.

- Ca 01, 02, 03, 06, 08, 09 và 10: 9400101, nơi B chưa là cộng tác viên. A bật Cho phép cộng tác trước khi mời.
- Ca 04, 05 và 07: 9400103, nơi B đã là cộng tác viên.

**Chờ chốt** — Các ca 01, 02, 03, 06, 08 và 09 viết theo đề xuất của Khoa, chưa được xác nhận: người được mời chỉ có quyền sửa sau khi bấm Chấp nhận. Trong khi chờ, [Test Plan](../test-plan.md) chấm UC này theo 065-FR-065-03: ngay khi A bấm Mời, B có trong danh sách cộng tác viên, thấy playlist trong Thư viện và sửa được, không có bước chấp nhận; nếu giữ quy tắc đó thì sáu ca này phải viết lại và ca 10 dùng P1 cho bảng `playlist_shared_users`.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, invitations: registered/unknown email, duplicate invite, quyền của người được mời theo mục Chờ chốt ở trên, owner-only invite and two-session readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-012-01"></a>`PA5-TC-060-012-01` | Dịch vụ thật | A mở Quản lý cộng tác của 9400101, bật Cho phép cộng tác, nhập pa5-listener-b@example.test và bấm Mời. B mở Thông báo. Gọi POST /playlists/9400101/songs bằng token của B với `{"songIds":["9300009"]}`. | POST /playlists/9400101/collaborators trả 201 với status pending. B thấy “Lời mời cộng tác: Khoa Private Five”. Yêu cầu thêm bài của B trả 403 FORBIDDEN, playlist vẫn có 5 bài. |
| <a id="pa5-tc-060-012-02"></a>`PA5-TC-060-012-02` | Dịch vụ thật | Sau khi A mời B vào 9400101, B mở lời mời đó và bấm Chấp nhận. A tải lại 9400101. | POST /playlist-invitations/MA_LOI_MOI/respond trả 200 và B được đưa tới /playlist/9400101, có nút Thêm bài hát. A thấy “1 cộng tác viên” và Listener B trong Quản lý cộng tác. |
| <a id="pa5-tc-060-012-03"></a>`PA5-TC-060-012-03` | Dịch vụ thật | Sau khi A mời B vào 9400101, B mở lời mời đó và bấm Từ chối. Sau đó gọi POST /playlists/9400101/songs bằng token của B với `{"songIds":["9300009"]}`. | Trang hiện “Lời mời đã được từ chối.”. Công thức P4: lời mời có status declined, danh sách cộng tác viên không có B. Yêu cầu thêm bài trả 403 FORBIDDEN. |
| <a id="pa5-tc-060-012-04"></a>`PA5-TC-060-012-04` | Dịch vụ thật | A mở Quản lý cộng tác của 9400103, nhập khong-co@example.test và bấm Mời. | Hộp thoại báo “Không tìm thấy người dùng với email này.”. Danh sách cộng tác viên vẫn chỉ có Listener B. |
| <a id="pa5-tc-060-012-05"></a>`PA5-TC-060-012-05` | Dịch vụ thật | A mở Quản lý cộng tác của 9400103, nhập pa5-listener-b@example.test và bấm Mời. | Hộp thoại báo B đã là thành viên. Danh sách có Listener B đúng một lần. Lệnh 1 của công thức P4 cho 9400103 không trả hàng nào. |
| <a id="pa5-tc-060-012-06"></a>`PA5-TC-060-012-06` | Dịch vụ thật | A mời B vào 9400101. Khách mở /playlist-invitations?token=MA_LOI_MOI, sau đó bấm Đăng nhập và đăng nhập bằng B. | Khi chưa đăng nhập, trang yêu cầu đăng nhập và không hiện tên playlist. Sau khi đăng nhập B, trang hiện “Khoa Private Five”, chủ sở hữu Listener A và hai nút Từ chối, Chấp nhận. |
| <a id="pa5-tc-060-012-07"></a>`PA5-TC-060-012-07` | Dịch vụ thật | B mở 9400103, sau đó gọi POST /playlists/9400103/collaborators bằng token của B với `{"email":"pa5-lockout-demo@example.test"}`. | Trang không có nút Quản lý cộng tác. API trả 403 FORBIDDEN. Danh sách cộng tác viên vẫn chỉ có Listener B. |
| <a id="pa5-tc-060-012-08"></a>`PA5-TC-060-012-08` | Fixture | (a) A mời B vào 9400101, tắt rồi bật lại cộng tác, sau đó gọi POST /playlist-invitations/MA_LOI_MOI/respond bằng token của B với `{"accept":true}`. (b) A mời lại B, chạy lệnh 2 của công thức P4, sau đó gọi respond với mã lời mời mới. | Cả (a) và (b) trả 404 NOT_FOUND. Danh sách cộng tác viên của 9400101 không có B. |
| <a id="pa5-tc-060-012-09"></a>`PA5-TC-060-012-09` | Fixture | A mời B vào 9400101. C mở /playlist-invitations?token=MA_LOI_MOI, sau đó gọi POST /playlist-invitations/MA_LOI_MOI/respond bằng token của C với `{"accept":true}` và POST /playlists/9400101/songs với `{"songIds":["9300009"]}`. | GET /playlist-invitations/MA_LOI_MOI và respond của C đều trả 403 FORBIDDEN. Lời mời của B vẫn có status pending. C xem được /playlist/9400101 vì playlist cộng tác là công khai, nhưng yêu cầu thêm bài trả 403 FORBIDDEN. |
| <a id="pa5-tc-060-012-10"></a>`PA5-TC-060-012-10` | Fallback | A bật cộng tác trên 9400101. Bật công thức P1 cho bảng playlist_invitations, A nhập pa5-listener-b@example.test và bấm Mời. | POST /playlists/9400101/collaborators trả 500, hộp thoại báo lỗi và không có thông báo đã gửi lời mời. Công thức P4: không có lời mời nào của 9400101, danh sách cộng tác viên không có B. |

## UC-060-013 · Manage Collaborators

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-013-manage-collaborators.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng 9400103, cộng tác viên duy nhất là B. ID_B lấy bằng công thức P4.

- Ca 03: B mở 9400103, A gỡ B, sau đó gọi POST /playlists/9400103/songs bằng token của B với `{"songIds":["9300009"]}`, API trả 403.
- Ca 05: tài khoản C. Trang không có nút Quản lý cộng tác và phản hồi GET /playlists/9400103 không có email của B.
- Ca 09: gỡ B khỏi 9400103, sau đó B vẫn thêm được 9300009 vào 9400003. Xóa bài này khỏi 9400003 sau ca.
- Ca 10: bật công thức P1 cho bảng `playlist_shared_users`.

**Chờ chốt** — Ca 08 viết theo đề xuất của Khoa, chưa được xác nhận: người được mời lại chỉ có quyền sau khi bấm Chấp nhận. Nếu giữ 065-FR-065-03 thì B sửa được ngay sau khi A mời lại.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, member management: list/revoke, owner-only controls, stale member write denial and membership readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-013-01"></a>`PA5-TC-060-013-01` | Dịch vụ thật | Chủ mở danh sách thành viên | đúng vai trò của chủ và người được mời. |
| <a id="pa5-tc-060-013-02"></a>`PA5-TC-060-013-02` | Dịch vụ thật | Chủ gỡ B khỏi playlist thử | B mất quyền sau khi tải lại. |
| <a id="pa5-tc-060-013-03"></a>`PA5-TC-060-013-03` | Dịch vụ thật | B đang mở trang lúc bị gỡ | lần sửa kế tiếp bị từ chối theo QA-26. |
| <a id="pa5-tc-060-013-04"></a>`PA5-TC-060-013-04` | Dịch vụ thật | A mở Quản lý cộng tác của 9400103. | Danh sách có nút Gỡ Listener B và không có nút Gỡ nào cho chủ sở hữu Listener A. A vẫn có các nút Chỉnh sửa playlist, Quản lý cộng tác và Xóa playlist. |
| <a id="pa5-tc-060-013-05"></a>`PA5-TC-060-013-05` | Dịch vụ thật | Người ngoài mở danh sách quản lý | không lộ dữ liệu nội bộ. |
| <a id="pa5-tc-060-013-06"></a>`PA5-TC-060-013-06` | Dịch vụ thật | B mở 9400103, sau đó gọi DELETE /playlists/9400103/collaborators/ID_B bằng token của B. | Trang không có nút Quản lý cộng tác. API trả 403 FORBIDDEN. A tải lại vẫn thấy Listener B trong danh sách cộng tác viên. |
| <a id="pa5-tc-060-013-07"></a>`PA5-TC-060-013-07` | Fixture | A mở Quản lý cộng tác của 9400103 ở hai cửa sổ và gỡ B ở cửa sổ 1. Chờ 10 giây ở cửa sổ 2, sau đó gọi DELETE /playlists/9400103/collaborators/ID_B bằng token của A. | Cửa sổ 2 hiện “Chưa có cộng tác viên.”. Sau yêu cầu thứ hai, tải lại: danh sách không có B, playlist vẫn có 9300005 rồi 9300008. |
| <a id="pa5-tc-060-013-08"></a>`PA5-TC-060-013-08` | Fixture | A gỡ B khỏi 9400103 rồi mời lại pa5-listener-b@example.test. Gọi POST /playlists/9400103/songs bằng token của B với `{"songIds":["9300009"]}` hai lần: trước và sau khi B bấm Chấp nhận. | Trước khi chấp nhận API trả 403 FORBIDDEN, sau khi chấp nhận trả 200. Playlist có 3 bài theo thứ tự 9300005, 9300008, 9300009. |
| <a id="pa5-tc-060-013-09"></a>`PA5-TC-060-013-09` | Dịch vụ thật | Gỡ B ở một playlist | quyền B ở playlist khác giữ nguyên. |
| <a id="pa5-tc-060-013-10"></a>`PA5-TC-060-013-10` | Fallback | Backend gỡ quyền lỗi | báo lỗi và đọc lại trạng thái sau thao tác. |

## UC-060-014 · View Collaborative Playlist Details

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-014-view-collaborative-playlist-details.md) · Nhóm `060` · [Spec Kit `065`](../../../../specs/060-playlist-management/065-collaborative-playlists/spec.md) · [Quickstart](../../../../specs/060-playlist-management/065-collaborative-playlists/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Dùng 9400103, trừ các ca ghi khác dưới đây.

- Ca 03: B đưa 9300008 lên đầu. Ca 04: B xóa 9300005.
- Ca 05: 9400101.
- Ca 06: B vẫn xem được 9400103 vì playlist công khai, nhưng không còn nút Thêm bài hát.
- Ca 07: gửi cùng lúc DELETE /playlists/9400103/songs/9300005 bằng token của A và POST /playlists/9400103/songs bằng token của B với `{"songIds":["9300009"]}`. Đọc lại còn 9300008 rồi 9300009.
- Ca 08: A bật cộng tác trên 9400104, mời B và B chấp nhận. B thấy “Playlist chưa có bài hát” và nút Thêm bài hát, không có nút Xóa playlist.
- Ca 09: đặt mạng 3G trong DevTools (bản Chrome cũ ghi là Slow 3G). B mở 9400103 từ Thư viện và đăng xuất ngay khi trang chưa hiện bài. Bỏ giới hạn mạng, đăng nhập C trong cùng profile rồi mở 9400103. C không thấy nút Thêm bài hát.

**Chờ chốt** — Ca 05 viết theo đề xuất của Khoa, chưa được xác nhận: người được mời chỉ có quyền sửa sau khi bấm Chấp nhận. Nếu giữ 065-FR-065-03 thì B sửa được 9400101 ngay sau khi A mời và ca 08 không có bước chấp nhận.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 065, collaborative detail: public read, member edit, contribution attribution, revision/readback and unrelated-user boundary.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-014-01"></a>`PA5-TC-060-014-01` | Dịch vụ thật | B mở 9400103. | Đầu trang có nhãn “PLAYLIST CỘNG TÁC” và “1 cộng tác viên”. 9300005 ghi “Thêm bởi Listener A”, 9300008 ghi “Thêm bởi Listener B”. B có nút Thêm bài hát và tay nắm ⋮⋮, không có nút Chỉnh sửa playlist và Xóa playlist. |
| <a id="pa5-tc-060-014-02"></a>`PA5-TC-060-014-02` | Dịch vụ thật | B thêm 9300009 vào 9400103 bằng nút Thêm bài hát. A tải lại 9400103. | A thấy 3 bài theo thứ tự 9300005, 9300008, 9300009. Bài 9300009 ghi “Thêm bởi Listener B”. |
| <a id="pa5-tc-060-014-03"></a>`PA5-TC-060-014-03` | Dịch vụ thật | B thay thứ tự và tải lại | đọc lại đúng thứ tự của phiên được phép. |
| <a id="pa5-tc-060-014-04"></a>`PA5-TC-060-014-04` | Dịch vụ thật | B bỏ một bài theo quyền đã cấp | thay đổi hiện ở A. |
| <a id="pa5-tc-060-014-05"></a>`PA5-TC-060-014-05` | Dịch vụ thật | A bật cộng tác trên 9400101 và mời B. B chưa trả lời lời mời, mở /playlist/9400101, sau đó gọi POST /playlists/9400101/songs bằng token của B với `{"songIds":["9300009"]}`. | B xem được 5 bài nhưng không có nút Thêm bài hát và tay nắm ⋮⋮. API trả 403 FORBIDDEN, playlist vẫn có 5 bài. |
| <a id="pa5-tc-060-014-06"></a>`PA5-TC-060-014-06` | Dịch vụ thật | Chủ thu hồi quyền rồi B mở lại | hành vi truy cập theo hiển thị hiện hành, quyền sửa mất. |
| <a id="pa5-tc-060-014-07"></a>`PA5-TC-060-014-07` | Fixture | Có thao tác song song giữa chủ và cộng tác viên | trạng thái đọc lại nhất quán. |
| <a id="pa5-tc-060-014-08"></a>`PA5-TC-060-014-08` | Dịch vụ thật | Thử playlist cộng tác không có bài | thấy thông báo rỗng và thao tác phù hợp quyền. |
| <a id="pa5-tc-060-014-09"></a>`PA5-TC-060-014-09` | Fixture | Phản hồi quyền đến sau khi đổi phiên | giao diện không hiện vai trò cũ. |
| <a id="pa5-tc-060-014-10"></a>`PA5-TC-060-014-10` | Fallback | Bật công thức P2, sau đó B tải lại 9400103. Gỡ P2 rồi bấm Thử lại. | GET /playlists/9400103 trả 500. Trang báo “Không tải được playlist”, có nút Thử lại và không có nút Thêm bài hát. Sau khi gỡ P2 và bấm Thử lại, trang hiện 9300005 rồi 9300008. |

## UC-060-015 · Play Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-015-play-playlist.md) · Nhóm `060` · [Spec Kit `063`](../../../../specs/060-playlist-management/063-playlist-playback/spec.md) · [Quickstart](../../../../specs/060-playlist-management/063-playlist-playback/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — A phát nhạc và tắt phát ngẫu nhiên, trừ ca 03. Trình phát nhớ playlist đang phát kể cả sau khi tải lại trang, nên trước mỗi ca phát 9400106 rồi tải lại trang để không tiếp tục danh sách chờ của ca trước.

- Ca 01, 02, 03, 05 và 09: 9400101.
- Ca 02: bấm 9300003. Bài này phát ngay, bài tiếp theo là 9300004.
- Ca 03: danh sách chờ và bài đang phát gồm đủ 5 bài của 9400101, mỗi bài một lần.
- Ca 04: phát 9400106 (9300007), sau đó mở 9400101 và bấm Thêm vào danh sách chờ. 9300007 vẫn phát, 9300001 đến 9300005 nằm cuối danh sách chờ theo thứ tự này.
- Ca 06: bấm nút phát trên thẻ “Khoa Empty Playlist” (9400104) trong Thư viện khi đang phát 9400106.
- Ca 07: 9400102. Ca 08: 9400105.
- Ca 10: phát 9400106, bật công thức P2 rồi mở 9400102.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 063, playlist playback: start, shuffle, selected track, append, unavailable/empty playlist and playback context.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-015-01"></a>`PA5-TC-060-015-01` | Dịch vụ thật | Phát playlist từ thư viện khi tắt shuffle | đúng bài đầu và thứ tự lưu. |
| <a id="pa5-tc-060-015-02"></a>`PA5-TC-060-015-02` | Dịch vụ thật | Chọn một bài giữa playlist | bắt đầu từ bài đó theo đặc tả. |
| <a id="pa5-tc-060-015-03"></a>`PA5-TC-060-015-03` | Dịch vụ thật | Bật shuffle rồi phát | tập bài đúng với thứ tự phù hợp chế độ. |
| <a id="pa5-tc-060-015-04"></a>`PA5-TC-060-015-04` | Dịch vụ thật | Thêm playlist vào hàng chờ hiện có | giữ bài đang phát và vị trí thêm theo spec. |
| <a id="pa5-tc-060-015-05"></a>`PA5-TC-060-015-05` | Dịch vụ thật | A mở 9400101 và bấm Phát playlist. | Phát 9300001. Thanh phát hiện tên playlist “Khoa Private Five”. |
| <a id="pa5-tc-060-015-06"></a>`PA5-TC-060-015-06` | Dịch vụ thật | Dùng playlist trống | có phản hồi, không kéo bài khác vào hàng chờ. |
| <a id="pa5-tc-060-015-07"></a>`PA5-TC-060-015-07` | Dịch vụ thật | A mở 9400102, tắt phát ngẫu nhiên và bấm Phát playlist. | Phát 9300006. Danh sách chờ có 9300007 rồi 9300008, không có 9300053 “Restricted Track Control”. |
| <a id="pa5-tc-060-015-08"></a>`PA5-TC-060-015-08` | Dịch vụ thật | A phát playlist 9400105 có 51 bài khả dụng bằng shuffle tắt. | Hàng chờ chứa tối đa 50 bài, ID từ 9300001 đến 9300050 theo thứ tự; UI thông báo giới hạn 50 bài và không phát sinh bài thứ 51 trong queue. |
| <a id="pa5-tc-060-015-09"></a>`PA5-TC-060-015-09` | Fixture | A mở 9400101 ở hai cửa sổ. Cửa sổ 2 kéo 9300005 lên đầu và chờ lưu xong. Cửa sổ 1 tải lại trang, tắt phát ngẫu nhiên và bấm Phát playlist. | Cửa sổ 1 phát 9300005. Danh sách chờ tiếp theo là 9300001, 9300002, 9300003, 9300004. |
| <a id="pa5-tc-060-015-10"></a>`PA5-TC-060-015-10` | Fallback | Không tải được chi tiết playlist | báo lỗi, hàng chờ đang nghe không bị thay thế nhầm. |

## UC-060-016 · Generate AI Playlist

[Đặc tả UC](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-016-generate-ai-playlist.md) · Nhóm `060` · [Spec Kit `064`](../../../../specs/060-playlist-management/064-ai-playlist-generation/spec.md) · [Quickstart](../../../../specs/060-playlist-management/064-ai-playlist-generation/quickstart.md) · Wave 2 · Batch `KHOA-5` · Ngày dự kiến 2027-01-05 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — A mở /ai-playlist. Nhãn thể loại đọc ở trường `genre` trong phản hồi POST /playlists/ai-generate.

- Ca 01, 02 và 08: môi trường E3 có dịch vụ Gemini thật, không chạy AI giả. Thiếu E3 thì ghi Bị chặn.
- Ca 03, 04, 06 và 07: AI giả của công thức P5, chuỗi dài của công thức P6.
- Ca 09: gửi hai lần POST /playlists bằng token của A với `{"title":"Khoa Case 016-09","requestKey":"khoa-060-016-09","songIds":["9300003","9300001","9300002"]}`.
- Ca 10: không chạy dịch vụ nào trên cổng 8000.

**Chờ chốt** — Ngưỡng phù hợp của ca 01 chưa được duyệt, xem mục Open decisions trong [Test Plan](../test-plan.md). Trong khi chờ, ghi ca 01 là Bị chặn.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 064 scenarios 1–7: 200-char prompt, 10–20 playable tracks with rationale, preview/refine/save, private readback, no match and manual fallback. Keep Gemini live separate from fallback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-060-016-01"></a>`PA5-TC-060-016-01` | Gemini thật | A gửi “nhạc không lời để học” bằng nút Đề xuất playlist, dùng dịch vụ Gemini thật. Đo thời gian từ lúc bấm đến khi hiện danh sách. Bấm Nghe thử, sau đó bấm Lưu playlist và tải lại. | Danh sách hiện trong 5 giây, có 10 đến 20 bài khác nhau và bài nào cũng phát được. Có một lời giải thích cho cả danh sách, khác rỗng. Tỷ lệ bài có nhãn lofi hoặc ambient cao hơn danh sách của 060-016-02. Playlist đã lưu có đúng các bài đó theo cùng thứ tự. |
| <a id="pa5-tc-060-016-02"></a>`PA5-TC-060-016-02` | Gemini thật | Trên cùng catalog và cấu hình Gemini của 060-016-01, A gửi “nhạc tập gym sôi động để chạy bộ” bằng nút Đề xuất playlist. Đo thời gian từ lúc bấm đến khi hiện danh sách. Bấm Nghe thử, sau đó bấm Lưu playlist và tải lại. | Danh sách hiện trong 5 giây, có 10 đến 20 bài khác nhau và bài nào cũng phát được. Có một lời giải thích cho cả danh sách, khác rỗng. Tỷ lệ bài có nhãn workout hoặc edm cao hơn danh sách của 060-016-01. Playlist đã lưu có đúng các bài đó theo cùng thứ tự. |
| <a id="pa5-tc-060-016-03"></a>`PA5-TC-060-016-03` | Fixture | Chạy AI giả với 9300001-9300010. A dán prompt đúng 200 ký tự (công thức P6) và bấm Đề xuất playlist. | POST /playlists/ai-generate trả 200. AI giả ghi một yêu cầu với đúng 200 ký tự. Trang hiện 10 bài 9300001 đến 9300010. Thư viện chưa có playlist mới. |
| <a id="pa5-tc-060-016-04"></a>`PA5-TC-060-016-04` | Fixture | Chạy AI giả với 9300001-9300010. (a) A dán prompt 201 ký tự (công thức P6) và bấm Đề xuất playlist. (b) Gọi POST /playlists/ai-generate bằng token của A với prompt 201 ký tự. | (a) Trang cảnh báo prompt vượt quá 200 ký tự và không gửi. (b) API trả 400 VALIDATION_ERROR. AI giả không ghi yêu cầu nào, không có đề xuất và Thư viện không có playlist mới. |
| <a id="pa5-tc-060-016-05"></a>`PA5-TC-060-016-05` | Dịch vụ thật | Ở phiên khách mở UC Generate AI Playlist và thử gửi prompt đã biết. | UI yêu cầu đăng nhập; không gọi endpoint tạo đề xuất và không tạo playlist. |
| <a id="pa5-tc-060-016-06"></a>`PA5-TC-060-016-06` | Fixture | Chạy AI giả với 9300001-9300012 9300001 9399999 9300053: 12 bài phát được, một ID lặp, một ID không có trong catalog và một bài bị hạn chế. A gửi prompt “nhạc để học”. | Trang hiện đúng 12 bài 9300001 đến 9300012, mỗi bài một lần. Không có “Restricted Track Control” và không có ID 9399999. |
| <a id="pa5-tc-060-016-07"></a>`PA5-TC-060-016-07` | Fixture | Chạy AI giả với 9300001-9300009, chỉ có 9 bài phát được. A gửi prompt “nhạc để học”. | Trang báo chưa có đủ bài phù hợp và gợi ý mô tả rộng hơn. Không hiện danh sách đề xuất, không có nút Lưu playlist. Thư viện không có playlist mới. |
| <a id="pa5-tc-060-016-08"></a>`PA5-TC-060-016-08` | Gemini thật | Sinh playlist Gemini thật, lưu riêng tư của A, sau đó mở playlist theo ID từ thư viện và GET API. | Playlist có A là chủ, status Private, membership/order bằng đúng proposal đã lưu sau các chỉnh sửa; reload không làm đổi metadata hoặc thứ tự. |
| <a id="pa5-tc-060-016-09"></a>`PA5-TC-060-016-09` | Fixture | Gửi save với cùng request key hai lần, mô phỏng mất response của lần đầu rồi đọc lại playlist A. | Hai response trỏ cùng một playlist_id; DB chỉ có một playlist và mỗi song_id xuất hiện tối đa một lần theo đúng thứ tự payload đầu. |
| <a id="pa5-tc-060-016-10"></a>`PA5-TC-060-016-10` | Fallback | Tắt AI service, gửi prompt hợp lệ từ tài khoản A, sau đó dùng đường tạo playlist thủ công để lưu playlist thử. | Request Gemini báo lỗi/fallback rõ ràng, không báo đã tạo AI playlist và không ghi playlist AI; thao tác tạo tay vẫn lưu được một playlist Private của A. |

## UC-070-001 · Record Track Play Event

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-001-record-track-play-event.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Nạp `--data khoa`, A có 51 lượt. Phát 9300001 đến 9300051 từ /album/9200001 và 9300063 (20 giây) từ /album/9200023. Mở DevTools > Network trước khi phát và xem các yêu cầu tới /users/me/history. Đếm dòng bằng công thức K10. Sau mỗi ca có lượt mới, nạp lại dữ liệu.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, record-event flow: 30-second threshold, short-track 90% rule, timestamp/owner, repeat event and persisted row.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-001-01"></a>`PA5-TC-070-001-01` | Dịch vụ thật | A phát 9300002 quá 30 giây rồi dừng, mở /history và F5. | Dòng trên cùng là 9300002 “Soft Desk Lamp 02” của AuraTune Public Artist với giờ vừa nghe. Số dòng của A từ 51 thành 52. |
| <a id="pa5-tc-070-001-02"></a>`PA5-TC-070-001-02` | Dịch vụ thật | A phát 9300001 từ đầu đúng 29 giây rồi dừng; kiểm GET /api/v1/users/me/history và số dòng A trước/sau. | Không gửi POST /users/me/history; response/readback không có sự kiện mới và số dòng A không đổi. |
| <a id="pa5-tc-070-001-03"></a>`PA5-TC-070-001-03` | Dịch vụ thật | A phát 9300001 liên tục đủ 30 giây rồi dừng; kiểm request và GET /api/v1/users/me/history. | Có một POST trả 201 với songId 9300001 và listenedSeconds=30; readback có đúng một dòng mới thuộc A. |
| <a id="pa5-tc-070-001-04"></a>`PA5-TC-070-001-04` | Fixture | A phát 9300063 (20 giây) từ đầu và dừng ở giây 17. F5, kéo về 0:00 rồi phát đến hết bài. | Lần dừng ở giây 17 không có POST. Lần phát hết có đúng một POST /users/me/history khi nghe đủ 18 giây (90%), trả 201 với listenedSeconds=18. Số dòng của A tăng đúng một. |
| <a id="pa5-tc-070-001-05"></a>`PA5-TC-070-001-05` | Dịch vụ thật | A phát 9300002 từ đầu 15 giây, tạm dừng 10 giây, rồi phát tiếp 20 giây. | Không có POST trước khi tổng thời gian phát đủ 30 giây, thời gian tạm dừng không được tính. Sau đó có đúng một POST trả 201 với listenedSeconds=30. Số dòng của A tăng đúng một. |
| <a id="pa5-tc-070-001-06"></a>`PA5-TC-070-001-06` | Dịch vụ thật | A phát 9300002 từ đầu 10 giây, kéo tới 1:30, phát thêm 15 giây rồi dừng. | Không có POST /users/me/history vì mới nghe 25 giây. Số dòng của A vẫn là 51. |
| <a id="pa5-tc-070-001-07"></a>`PA5-TC-070-001-07` | Dịch vụ thật | Khách phát 9300002 quá 30 giây. Đọc số liệu bằng câu 3 của K10 trước và sau. | Không có POST /users/me/history. Số dòng của A và số dòng của cả bảng listening_history không đổi. |
| <a id="pa5-tc-070-001-08"></a>`PA5-TC-070-001-08` | Fixture | A lấy token (K2) và đặt `e = crypto.randomUUID()`. Gửi hai lần `goi('POST', '/users/me/history', { songId: '9300002', listenedSeconds: 30, eventId: e }, t)`. | Cả hai lần trả 201 với cùng data.id. Số dòng của A tăng đúng một, total_plays của 9300002 tăng đúng một (K10). |
| <a id="pa5-tc-070-001-09"></a>`PA5-TC-070-001-09` | Fallback | A phát 9300002. Trước giây 30 chặn `http://localhost:5000/api/v1/users/me/history` (K11) và nghe tới giây 40. Bỏ chặn, phát 9300004 quá 30 giây. | Khi bị chặn, POST được gửi đúng hai lần với cùng eventId, nhạc vẫn phát, trang không hiện lỗi (UC mục 9.2) và không có dòng 9300002 mới. Sau khi bỏ chặn có đúng một dòng mới của 9300004. |
| <a id="pa5-tc-070-001-10"></a>`PA5-TC-070-001-10` | Dịch vụ thật | A phát 9300002 quá 30 giây, chuyển sang 9300004 và nghe quá 30 giây, rồi mở /history và F5. | Hai POST có eventId khác nhau, mỗi POST đúng bài. Hai dòng trên cùng là 9300004 rồi 9300002, giờ nghe của 9300004 muộn hơn. Số dòng của A tăng đúng hai. |

## UC-070-002 · View Listening History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-002-view-listening-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Nạp `--data khoa`. A có 51 lượt, B có một lượt, Lockout chưa có lượt nào. Mở Avatar > Lịch sử & thống kê, tab Lịch sử, khoảng Toàn bộ.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, history list: newest-first, metadata, pagination, replay, empty state, owner boundary and stable page readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-002-01"></a>`PA5-TC-070-002-01` | Dịch vụ thật | A mở /history, tab Lịch sử. | 50 dòng từ mới đến cũ, năm dòng đầu là 9300001, 9300001, 9300002, 9300003, 9300004. Các dòng gộp theo ngày với tiêu đề “Hôm nay”, “Hôm qua” và ngày trước đó. Mỗi dòng có tên bài, nghệ sĩ, giờ nghe và thời lượng bài. |
| <a id="pa5-tc-070-002-02"></a>`PA5-TC-070-002-02` | Dịch vụ thật | A mở /history và bấm dòng 9300002 “Soft Desk Lamp 02”. | Trình phát hiện “Soft Desk Lamp 02”, có yêu cầu GET /songs/9300002/stream và đồng hồ chạy. |
| <a id="pa5-tc-070-002-03"></a>`PA5-TC-070-002-03` | Dịch vụ thật | A mở /history và bấm Tải thêm lịch sử. | Từ 50 thành 51 dòng, không id nào lặp lại và nút Tải thêm lịch sử biến mất. Dòng cuối là 9300063. 9300012 và 9300011 (cùng giờ nghe) mỗi bài có đúng một dòng, 9300012 đứng trước. |
| <a id="pa5-tc-070-002-04"></a>`PA5-TC-070-002-04` | Dịch vụ thật | Đăng nhập Lockout và mở /history. | Trang hiện trạng thái rỗng “Chưa có đủ dữ liệu để phân tích”, có nút đưa về trang chủ và không có nút Xóa lịch sử. |
| <a id="pa5-tc-070-002-05"></a>`PA5-TC-070-002-05` | Dịch vụ thật | Khách mở /history. | Trang hiện “Đăng nhập để xem lịch sử nghe và thống kê của bạn.” và nút Đăng nhập. Không có yêu cầu GET /users/me/history nào trả 200. |
| <a id="pa5-tc-070-002-06"></a>`PA5-TC-070-002-06` | Dịch vụ thật | A mở /history rồi đăng xuất. Trong cùng profile đăng nhập B và mở /history. | Chỉ có một dòng 9300052 “Rainy Window Low Overlap” của ngày 28/12. Không còn dòng nào của A. |
| <a id="pa5-tc-070-002-07"></a>`PA5-TC-070-002-07` | Fixture | Chạy `UPDATE public.songs SET admin_restricted = true WHERE song_id = 9300002`. A F5 /history và bấm dòng 9300002. Sau ca chạy lại câu SQL với `false`. | Dòng 9300002 vẫn còn trong danh sách. Khi bấm, trang báo “Bài hát này hiện không khả dụng.”, trình phát không chuyển sang bài này và không có yêu cầu GET /songs/9300002/stream. |
| <a id="pa5-tc-070-002-08"></a>`PA5-TC-070-002-08` | Fixture | A mở /history và xem hai lượt của 9300001. Đọc GET /users/me/history bằng K2. | Hai lượt 9300001 là hai dòng riêng, giờ nghe cách nhau 1 giờ (071, Repeated Plays). Trong phản hồi hai lượt có id khác nhau. |
| <a id="pa5-tc-070-002-09"></a>`PA5-TC-070-002-09` | Dịch vụ thật | A phát 9300020 quá 30 giây rồi dừng, mở lại /history và F5. | Dòng trên cùng là 9300020 “Velvet Dusk RnB 20” với giờ vừa nghe, dòng thứ hai là 9300001. Lượt 9300020 cũ vẫn còn trong danh sách. |
| <a id="pa5-tc-070-002-10"></a>`PA5-TC-070-002-10` | Fallback | A mở /history. Gây lỗi đọc lịch sử bằng công thức K6 rồi F5. Trả lại quyền (K6) và thử lại trên trang. | Khi lỗi, trang báo không tải được lịch sử và có nút thử lại, không hiện trạng thái rỗng (UC mục 9.2, Quickstart 071 bước 10). Sau khi trả lại quyền và thử lại, có đủ 50 dòng. |

## UC-070-003 · Delete History Record

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-003-delete-history-record.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Nạp `--data khoa` trước mỗi ca có xóa lượt của A. A có 51 lượt, B có một lượt. Ở /history mỗi dòng có nút thùng rác “Xóa lượt nghe”, bấm là xóa ngay, không có hộp xác nhận. Đếm dòng và đọc total_plays bằng công thức K10.

**Đối chiếu Spec Kit và bổ sung** — Đối chiếu UC delete-one-history-record: own row, missing/other-owner row, repeat delete và loại khỏi analytics sau readback.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-003-01"></a>`PA5-TC-070-003-01` | Dịch vụ thật | Trong lịch sử A lấy một row ID cụ thể gắn bài 9300001; xóa đúng row đó và reload. | DELETE /users/me/history/<row-id> trả 200; GET history không còn row đó, các row khác của A vẫn còn; public play count của 9300001 không giảm. |
| <a id="pa5-tc-070-003-02"></a>`PA5-TC-070-003-02` | Dịch vụ thật | A mở /history, bấm nút xóa ở dòng 9300003 rồi F5. | DELETE trả 200 và trang báo “Đã xóa lượt nghe.”. Trong DB A còn 50 lượt. 9300002 đứng ngay trên 9300004, thứ tự các dòng khác giữ nguyên. |
| <a id="pa5-tc-070-003-03"></a>`PA5-TC-070-003-03` | Dịch vụ thật | A mở /history, bấm nút xóa ở dòng 9300001 trên cùng (lượt mới nhất) rồi F5. | Còn đúng một dòng 9300001, là lượt nghe sớm hơn 1 giờ, và nằm trên cùng. A còn 50 lượt. |
| <a id="pa5-tc-070-003-04"></a>`PA5-TC-070-003-04` | Dịch vụ thật | Lockout phát 9300002 quá 30 giây rồi dừng để có đúng một lượt. Mở /history, xóa dòng đó rồi F5. | Sau khi xóa, trang hiện trạng thái rỗng “Chưa có đủ dữ liệu để phân tích” và nút đưa về trang chủ, sau F5 vẫn vậy. Trong DB Lockout không còn lượt nào. |
| <a id="pa5-tc-070-003-05"></a>`PA5-TC-070-003-05` | Dịch vụ thật | A mở /history và bấm nhanh hai lần liên tiếp vào nút xóa của dòng 9300003. | Có đúng một yêu cầu DELETE và một thông báo “Đã xóa lượt nghe.”. A còn 50 lượt, không dòng nào khác bị xóa. |
| <a id="pa5-tc-070-003-06"></a>`PA5-TC-070-003-06` | Dịch vụ thật | A lấy id của một lượt bằng GET /users/me/history (K2). Ở profile của B lấy token của B (K2) và gọi `goi('DELETE', '/users/me/history/ID', null, t)` với id đó. | 404 với “Không tìm thấy lượt nghe.”. Phản hồi không có thông tin về lượt của A. A vẫn có 51 lượt. |
| <a id="pa5-tc-070-003-07"></a>`PA5-TC-070-003-07` | Fixture | A mở /history. Ở cửa sổ thứ hai chạy công thức K1 cho A, rồi bấm nút xóa ở dòng 9300003. | DELETE trả 401, trang yêu cầu đăng nhập và không báo “Đã xóa lượt nghe.”. Trong DB A vẫn có 51 lượt. |
| <a id="pa5-tc-070-003-08"></a>`PA5-TC-070-003-08` | Fixture | Mở /history của A ở hai cửa sổ. Xóa dòng 9300003 ở cửa sổ 1, rồi bấm xóa cùng dòng đó ở cửa sổ 2. F5 cửa sổ 2. | Cửa sổ 1 nhận 200. Cửa sổ 2 nhận 404 với “Không tìm thấy lượt nghe.” và không báo “Đã xóa lượt nghe.”. Sau F5 dòng 9300003 không còn, A còn 50 lượt. |
| <a id="pa5-tc-070-003-09"></a>`PA5-TC-070-003-09` | Dịch vụ thật | Đọc total_plays của 9300003 (K10), A xóa lượt 9300003, rồi đọc lại. Mở tab Thống kê, khoảng Toàn bộ. | total_plays của 9300003 bằng nhau trước và sau (5002 sau khi nạp dữ liệu) và số dòng public_play_events không đổi. Số lượt nghe trong thống kê từ 49 thành 48. |
| <a id="pa5-tc-070-003-10"></a>`PA5-TC-070-003-10` | Fallback | A mở /history. Chặn quyền xóa lịch sử bằng công thức K6, bấm nút xóa ở dòng 9300003 rồi F5. Trả lại quyền (K6). | DELETE trả 503 với “Không lưu hoặc đọc được lịch sử nghe, vui lòng thử lại.”. Trang không báo “Đã xóa lượt nghe.”. Sau F5 dòng 9300003 vẫn còn, A vẫn có 51 lượt. |

## UC-070-004 · Purge Entire History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-004-purge-entire-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Nạp `--data khoa` trước mỗi ca, vì ca trước có thể đã xóa lịch sử của A. A có 51 lượt, B có một lượt, Lockout chưa có lượt nào. “Xóa toàn bộ” là ở /history bấm Xóa lịch sử rồi bấm Xóa trong hộp xác nhận. Đếm dòng bằng công thức K10.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071, clear-history confirmation: cancel, confirm, owner-only scope, empty state and exclusion from personal statistics.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-004-01"></a>`PA5-TC-070-004-01` | Dịch vụ thật | A mở /history, bấm Xóa lịch sử, bấm Xóa trong hộp xác nhận rồi F5. | Hộp xác nhận cảnh báo mất lịch sử, thống kê và ảnh hưởng tới gợi ý. DELETE /users/me/history trả 200 với removed=51. GET /users/me/history của A trả danh sách rỗng, trang hiện trạng thái rỗng. B vẫn có một lượt, total_plays của 9300001 vẫn là 103. |
| <a id="pa5-tc-070-004-02"></a>`PA5-TC-070-004-02` | Dịch vụ thật | A mở /history, bấm Xóa lịch sử rồi bấm Hủy trong hộp xác nhận. | Hộp xác nhận đóng, không có yêu cầu DELETE. Danh sách vẫn 50 dòng, đúng thứ tự cũ và còn nút Tải thêm lịch sử. Trong DB A có 51 lượt. |
| <a id="pa5-tc-070-004-03"></a>`PA5-TC-070-004-03` | Dịch vụ thật | Đăng nhập Lockout và mở /history. Lấy token rồi gọi DELETE /users/me/history (K2). | Trang hiện trạng thái rỗng và không có nút Xóa lịch sử. Gọi API trả 200 với removed=0. |
| <a id="pa5-tc-070-004-04"></a>`PA5-TC-070-004-04` | Dịch vụ thật | A xóa toàn bộ lịch sử. Ở profile khác đăng nhập B và mở /history. | B vẫn có đúng một dòng 9300052. Trong DB A có 0 lượt, B có một lượt. |
| <a id="pa5-tc-070-004-05"></a>`PA5-TC-070-004-05` | Dịch vụ thật | A mở tab Thống kê, khoảng Toàn bộ, ghi số liệu. Xóa toàn bộ lịch sử rồi mở lại tab Thống kê, khoảng Toàn bộ. | Trước khi xóa: 49 phút, 49 lượt, 48 bài khác nhau. Sau khi xóa: “Chưa có đủ dữ liệu để phân tích”, không còn số liệu nào. |
| <a id="pa5-tc-070-004-06"></a>`PA5-TC-070-004-06` | Dịch vụ thật | A xóa toàn bộ lịch sử, rồi gọi GET /recommendations/personalized bằng token của A (K2). | Trả 200, data có is_fallback=true và fallback_reason là COLD_START. |
| <a id="pa5-tc-070-004-07"></a>`PA5-TC-070-004-07` | Dịch vụ thật | Đọc total_plays của 9300001 và 9300002 và số dòng public_play_events (K10). A xóa toàn bộ lịch sử rồi đọc lại. | total_plays của 9300001 vẫn là 103, của 9300002 vẫn là 102. Số dòng public_play_events không đổi. |
| <a id="pa5-tc-070-004-08"></a>`PA5-TC-070-004-08` | Fixture | Mở /history của A ở hai cửa sổ. Xóa toàn bộ lịch sử ở cửa sổ 1, rồi F5 cửa sổ 2. | Trước F5 cửa sổ 2 còn danh sách cũ. Sau F5 cửa sổ 2 hiện trạng thái rỗng, GET /users/me/history trả danh sách rỗng. |
| <a id="pa5-tc-070-004-09"></a>`PA5-TC-070-004-09` | Fixture | A mở /history và bấm Xóa lịch sử để hiện hộp xác nhận. Ở cửa sổ thứ hai chạy công thức K1 cho A, rồi bấm Xóa trong hộp xác nhận. | DELETE trả 401, trang yêu cầu đăng nhập và không báo đã xóa. Trong DB A vẫn có 51 lượt. |
| <a id="pa5-tc-070-004-10"></a>`PA5-TC-070-004-10` | Fallback | Chặn quyền xóa lịch sử bằng công thức K6. A xóa toàn bộ lịch sử rồi F5. Trả lại quyền (K6). | Trang báo “Không thể xóa sạch lịch sử. Vui lòng thử lại sau.” (UC EF-01) và không báo “Đã xóa lịch sử nghe.”. Sau F5 A vẫn có đủ 51 lượt. |

## UC-070-005 · View Duration Analytics

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-005-view-duration-analytics.md) · Nhóm `070` · [Spec Kit `072`](../../../../specs/070-listening-history/072-listening-duration-analytics/spec.md) · [Quickstart](../../../../specs/070-listening-history/072-listening-duration-analytics/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Nạp `--data khoa`. Mở /history, tab Thống kê, rồi chọn khoảng 7 ngày, 30 ngày hoặc Toàn bộ. A có 51 lượt trong 51 giờ nên ba khoảng cho cùng số liệu. Vì vậy ca kiểm khoảng thời gian dùng tài khoản Artist, có lượt cách đây 1 đến 60 ngày. Ca 04 hiểu 7 ngày là 168 giờ tính lùi từ lúc mở trang, vì 072 chỉ dùng ngày theo lịch cho biểu đồ. Số giây chính xác là totalDurationSeconds trong phản hồi GET /users/me/stats/listening-analysis. Sau ca có phát hoặc xóa lượt, nạp lại dữ liệu.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 072: 7/30/all-time windows, duration/top-five artists, daily totals, <30-second exclusion, deletion and owner isolation.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-005-01"></a>`PA5-TC-070-005-01` | Dịch vụ thật | A mở tab Thống kê, khoảng Toàn bộ. | Tổng thời gian nghe 49 phút (2940 giây), Số lượt nghe 49, Bài hát khác nhau 48. Lịch sử của A có 51 lượt. |
| <a id="pa5-tc-070-005-02"></a>`PA5-TC-070-005-02` | Dịch vụ thật | Artist mở tab Thống kê và chọn 7 ngày. | Tổng thời gian nghe 15 phút (880 giây), 7 lượt, 5 bài khác nhau. Top nghệ sĩ theo thời lượng: Khoa Artist Two 6 phút, AuraTune Public Artist 5 phút, Khoa Artist Three 5 phút. |
| <a id="pa5-tc-070-005-03"></a>`PA5-TC-070-005-03` | Dịch vụ thật | Artist mở tab Thống kê, chọn 7 ngày, 30 ngày rồi Toàn bộ. Ở mỗi khoảng rê chuột lên từng cột của biểu đồ Xu hướng nghe · 7 ngày. | 7 ngày: 15 phút, 7 lượt, 5 bài. 30 ngày: 18 phút (1080 giây), 9 lượt, 6 bài. Toàn bộ: 20 phút (1200 giây), 10 lượt, 7 bài. Biểu đồ giống nhau ở cả ba khoảng: hôm nay 0, hôm qua 1 phút, 2 ngày trước 2 phút, 3 ngày trước 6 phút, 4 ngày trước 5 phút, 5 ngày trước 0, 6 ngày trước 2 phút. Từ hôm nay lùi về, dailyTrend là 0, 60, 90, 340, 270, 0 và 120 giây. |
| <a id="pa5-tc-070-005-04"></a>`PA5-TC-070-005-04` | Fixture | Dùng câu 1 của K10 thêm cho Lockout một lượt 9300002 cách đây `6 days 23 hours` và một lượt 9300003 cách đây `7 days 1 hour`, mỗi lượt 60 giây. Trong vòng 30 phút, Lockout mở tab Thống kê, chọn 7 ngày rồi 30 ngày. Sau ca, Lockout xóa toàn bộ lịch sử trên trang. | 7 ngày: 1 phút, 1 lượt, chỉ có 9300002 trong Top bài hát. 30 ngày: 2 phút, 2 lượt, có cả hai bài. |
| <a id="pa5-tc-070-005-05"></a>`PA5-TC-070-005-05` | Dịch vụ thật | Đăng nhập Admin, chưa có lượt nghe nào, và mở tab Thống kê, khoảng Toàn bộ. | Trang hiện “Chưa có đủ dữ liệu để phân tích” và nút đưa về trang chủ, không có số liệu hay biểu đồ. |
| <a id="pa5-tc-070-005-06"></a>`PA5-TC-070-005-06` | Dịch vụ thật | A mở tab Thống kê, khoảng Toàn bộ, ghi số liệu. Phát 9300002 từ đầu, dừng sau giây 30 và trước giây 60, quay lại tab Thống kê và bấm Làm mới. | Số lượt nghe từ 49 thành 50, tổng thời gian từ 49 thành 50 phút. Bài hát khác nhau vẫn là 48 vì 9300002 đã có trong lịch sử. |
| <a id="pa5-tc-070-005-07"></a>`PA5-TC-070-005-07` | Dịch vụ thật | A xóa lượt 9300003 (60 giây) ở tab Lịch sử, rồi mở tab Thống kê, khoảng Toàn bộ. | 48 phút, 48 lượt, 47 bài khác nhau. |
| <a id="pa5-tc-070-005-08"></a>`PA5-TC-070-005-08` | Dịch vụ thật | B mở tab Thống kê, khoảng Toàn bộ. Ở profile khác A mở cùng trang. | B thấy 3 phút, 1 lượt, 1 bài. A thấy 49 phút, 49 lượt, 48 bài. |
| <a id="pa5-tc-070-005-09"></a>`PA5-TC-070-005-09` | Fixture | A mở tab Lịch sử, bấm Tải thêm lịch sử và xem hai lượt 9300063 (chỉ nghe 18 và 17 giây). Mở tab Thống kê, khoảng Toàn bộ. | Lịch sử có 51 dòng, gồm hai dòng 9300063. Thống kê vẫn là 49 lượt và 48 bài khác nhau, topTracks trong phản hồi không có 9300063 (072-FR-008). |
| <a id="pa5-tc-070-005-10"></a>`PA5-TC-070-005-10` | Fallback | A mở tab Thống kê. Gây lỗi đọc lịch sử bằng công thức K6 rồi bấm Làm mới. Trả lại quyền (K6) và bấm Làm mới lần nữa. | Khi lỗi, trang hiện “Thông tin phân tích tạm thời không khả dụng, vui lòng thử lại sau” và không có số liệu nào. Sau khi trả lại quyền, trang hiện 49 phút, 49 lượt, 48 bài. |

## UC-070-006 · View Top Artists And Genres

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-006-view-top-artists-and-genres.md) · Nhóm `070` · [Spec Kit `073`](../../../../specs/070-listening-history/073-top-artists-and-genres/spec.md) · [Quickstart](../../../../specs/070-listening-history/073-top-artists-and-genres/quickstart.md) · Wave 1 · Batch `KHOA-3` · Ngày dự kiến 2027-01-02 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Nạp `--data khoa`. Mở /history, tab Thống kê. Xếp hạng nghệ sĩ nằm ở “Top nghệ sĩ”, số lượt theo thể loại nằm ở “Thể loại được nghe nhiều”, xếp hạng bài nằm ở “Top bài hát”. Phần lớn ca dùng tài khoản Artist vì lịch sử này có ba nghệ sĩ và một bài hai thể loại. Sau ca 08 nạp lại dữ liệu.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 073 scenarios 1–9: 7/30/365-day ranges, duration-first artist ranking, multi-genre counts, Other, top tracks/playback, deleted/short exclusion, empty state and responsive layout.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-006-01"></a>`PA5-TC-070-006-01` | Dịch vụ thật | Artist mở tab Thống kê và chọn 7 ngày. | Top nghệ sĩ: Khoa Artist Two 6 phút 2 lượt đứng trên AuraTune Public Artist 5 phút 3 lượt, vì thời lượng xét trước số lượt, rồi tới Khoa Artist Three 5 phút 2 lượt. Thể loại: Lo-Fi 3, Ambient 2, Pop 2, Edm 1, Indie Pop 1. Mỗi lượt 9300072 cộng một cho cả Lo-Fi và Ambient. |
| <a id="pa5-tc-070-006-02"></a>`PA5-TC-070-006-02` | Dịch vụ thật | Artist mở tab Thống kê, chọn 7 ngày, 30 ngày rồi Toàn bộ. | 30 ngày: Khoa Artist Two 9 phút 3 lượt, AuraTune Public Artist 5 phút 4 lượt, Khoa Artist Three 5 phút 2 lượt. Thể loại: Lo-Fi 3, Pop 3, Ambient 2, Edm 1, Indie Pop 1, Workout 1. Toàn bộ: AuraTune Public Artist thành 7 phút 5 lượt và có thêm Chill / Focus 1. 7 ngày không có Workout và Chill / Focus. |
| <a id="pa5-tc-070-006-03"></a>`PA5-TC-070-006-03` | Dịch vụ thật | Artist mở tab Thống kê, chọn 7 ngày và bấm tên AuraTune Public Artist trong Top nghệ sĩ. | Trình duyệt tới /artist/9100001 và trang hiện AuraTune Public Artist. |
| <a id="pa5-tc-070-006-04"></a>`PA5-TC-070-006-04` | Dịch vụ thật | Artist mở tab Thống kê, chọn 7 ngày và bấm bài đầu tiên của Top bài hát. | Bài đầu tiên là “Khoa Track Two” với 2 lượt. Trình phát hiện bài này, có yêu cầu GET /songs/9300071/stream và đồng hồ chạy. |
| <a id="pa5-tc-070-006-05"></a>`PA5-TC-070-006-05` | Dịch vụ thật | Đăng nhập Lockout, chưa có lượt nghe nào, và mở tab Thống kê, khoảng Toàn bộ. | Trang hiện “Chưa có đủ dữ liệu để phân tích”, không có Top nghệ sĩ, thể loại hay Top bài hát. |
| <a id="pa5-tc-070-006-06"></a>`PA5-TC-070-006-06` | Fixture | Artist mở tab Thống kê, chọn 7 ngày và bấm Làm mới ba lần. Đọc topArtists trong từng phản hồi. | AuraTune Public Artist và Khoa Artist Three cùng 270 giây. AuraTune Public Artist (3 lượt) luôn đứng trên Khoa Artist Three (2 lượt). Thứ tự giống nhau ở cả ba lần. |
| <a id="pa5-tc-070-006-07"></a>`PA5-TC-070-006-07` | Fixture | Chạy `UPDATE public.songs SET genre = NULL WHERE song_id = 9300008`. Artist mở tab Thống kê, chọn 7 ngày. Sau ca chạy lại câu SQL với `'indie'`. | Thể loại còn Lo-Fi 3, Ambient 2, Pop 2, Edm 1, không có Indie Pop và không có nhãn trống. Tổng vẫn là 15 phút và 7 lượt, 9300008 vẫn có trong Top bài hát. |
| <a id="pa5-tc-070-006-08"></a>`PA5-TC-070-006-08` | Dịch vụ thật | Artist mở tab Thống kê, chọn 7 ngày. Phát 9300007 từ đầu, dừng sau giây 30 và trước giây 60, quay lại tab Thống kê, chọn 7 ngày và bấm Làm mới. | Edm từ 1 thành 2, AuraTune Public Artist từ 3 thành 4 lượt, Số lượt nghe từ 7 thành 8. 9300007 có 2 lượt trong Top bài hát. |
| <a id="pa5-tc-070-006-09"></a>`PA5-TC-070-006-09` | Dịch vụ thật | Artist mở tab Thống kê, chọn 7 ngày, rồi đăng xuất. Trong cùng profile đăng nhập A và mở tab Thống kê, chọn 7 ngày. | Trang của A chỉ có một nghệ sĩ là AuraTune Public Artist, 49 phút 49 lượt, không có Khoa Artist Two hay Khoa Artist Three. A nghe chín thể loại nên trang hiện tám thể loại, đứng đầu là Lo-Fi 9, và mục cuối là “Khác 5”. |
| <a id="pa5-tc-070-006-10"></a>`PA5-TC-070-006-10` | Fallback | Artist mở tab Thống kê và chọn 7 ngày. Gây lỗi đọc lịch sử bằng công thức K6 rồi bấm Làm mới. Trả lại quyền (K6) và bấm Làm mới lần nữa. | Khi lỗi, trang hiện “Thông tin phân tích tạm thời không khả dụng, vui lòng thử lại sau” và không còn danh sách nghệ sĩ, thể loại hay bài hát cũ. Sau khi trả lại quyền, có lại ba nghệ sĩ như ca 01. |

## UC-070-007 · Purge Expired History

[Đặc tả UC](../../../../docs/requirements/use-cases/070-listening-history/UC-070-007-purge-expired-history.md) · Nhóm `070` · [Spec Kit `071`](../../../../specs/070-listening-history/071-listening-history/spec.md) · [Quickstart](../../../../specs/070-listening-history/071-listening-history/quickstart.md) · Wave 2 · Batch `KHOA-6` · Ngày dự kiến 2027-01-04 · Chờ Huy duyệt.

**Điều kiện và dữ liệu** — Nạp `--data khoa` trước mỗi ca, khi đó không có lượt nào cũ hơn 365 ngày, A có 51 lượt và B có một lượt. Chèn lượt, chạy hàm dọn và đọc số liệu bằng công thức K10. Cột da_xoa là số dòng hàm đã xóa.

**Đối chiếu Spec Kit và bổ sung** — Quickstart 071 retention rule: 365-day cutoff, exact boundary, expired versus retained rows, account isolation and safe repeated purge.

| Mã ca | Chế độ dự kiến | Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-070-007-01"></a>`PA5-TC-070-007-01` | Fixture | Trong disposable DB chèn đúng một row của A cũ hơn 365 ngày và một row của B còn hạn; chạy purge_expired_listening_history(). | Hàm trả removed=1; row A hết hạn bị xóa, row B còn hạn; lặp purge trả 0 và public play count không đổi. |
| <a id="pa5-tc-070-007-02"></a>`PA5-TC-070-007-02` | Fixture | Chèn cho A một lượt 9300002 cách đây 364 ngày (K10) rồi chạy hàm dọn. | da_xoa=0. A có 52 lượt, lượt 364 ngày vẫn còn. |
| <a id="pa5-tc-070-007-03"></a>`PA5-TC-070-007-03` | Fixture | Chạy khối lệnh mốc đúng 365 ngày của công thức K10. | da_xoa=0 và con_lai=1, vì UC chỉ xóa lượt cũ hơn 365 ngày. |
| <a id="pa5-tc-070-007-04"></a>`PA5-TC-070-007-04` | Fixture | Chèn cho A một lượt cách đây 366 ngày và một lượt cách đây 400 ngày (K10), rồi chạy hàm dọn. | Trước khi dọn A có 53 lượt, trong đó 2 lượt quá hạn. da_xoa=2. Sau khi dọn A còn đủ 51 lượt, qua_han=0. |
| <a id="pa5-tc-070-007-05"></a>`PA5-TC-070-007-05` | Fixture | Chèn cho A và cho B mỗi người một lượt cách đây 366 ngày (K10), rồi chạy hàm dọn. | da_xoa=2. A còn 51 lượt, B còn đúng một lượt 9300052. |
| <a id="pa5-tc-070-007-06"></a>`PA5-TC-070-007-06` | Fixture | Chèn cho A một lượt cách đây 366 ngày (K10) rồi chạy hàm dọn hai lần liên tiếp. | Lần 1 da_xoa=1, lần 2 da_xoa=0. Sau cả hai lần A có 51 lượt. |
| <a id="pa5-tc-070-007-07"></a>`PA5-TC-070-007-07` | Fixture | Chạy trong một lệnh `--sql`: `BEGIN; DELETE FROM public.listening_history; SELECT public.purge_expired_listening_history() AS da_xoa; ROLLBACK`. | Hàm chạy trên bảng rỗng không báo lỗi và da_xoa=0. Sau ROLLBACK A vẫn có 51 lượt. |
| <a id="pa5-tc-070-007-08"></a>`PA5-TC-070-007-08` | Fixture | Chèn cho A một lượt 9300002 cách đây 366 ngày (K10). Đọc qua_han, chạy hàm dọn, đọc lại qua_han, rồi A mở /history và bấm Tải thêm lịch sử. | qua_han là 1 trước khi dọn và 0 sau khi dọn. Trang có 51 dòng, đều trong 51 giờ trước lúc nạp dữ liệu. |
| <a id="pa5-tc-070-007-09"></a>`PA5-TC-070-007-09` | Fixture | Chèn cho A một lượt 9300002 cách đây 366 ngày (K10). Đọc total_plays của 9300002 và su_kien_cong_khai, chạy hàm dọn rồi đọc lại. | da_xoa=1. total_plays của 9300002 và su_kien_cong_khai không đổi trước và sau khi dọn. |
| <a id="pa5-tc-070-007-10"></a>`PA5-TC-070-007-10` | Fallback | Chèn cho A một lượt cách đây 366 ngày và một lượt cách đây 400 ngày (K10). Tạo lỗi xóa lượt nghe bằng công thức K5 rồi chạy hàm dọn. Gỡ lỗi (K5) và chạy hàm dọn lần nữa. | Lần 1 lệnh báo lỗi “pa5 fault”, qua_han vẫn là 2 và A vẫn có 53 lượt. Lần 2 da_xoa=2, qua_han=0, A còn 51 lượt. |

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
- [Mẫu test case](../../../management/templates/pa5/test-case.md) · [QA-26](../../../../src/frontend/e2e/qa-regressions.spec.js) · [QA-26 fixture](../../../../src/backend/tests/fixtures/qa-playlist.sql).
