# Kiểm thử các dịch vụ ngoài trong CI

Job `Supabase and Firebase integration` dựng Supabase local bằng Docker. Job cài schema fixture tối thiểu và chạy các migration hiện hành trong `src/database/migrations`. Migration playlist `003_playlist_management.sql` dùng ID kiểu text đã được thay bằng migration `008_playlist_schema_alignment.sql` cho schema bigint. Migration index `002_listening_history_index.sql` chạy sau migration `007_listening_history.sql` vì `007` tạo bảng. Schema fixture chỉ phục vụ kiểm thử.

Bộ test đọc hồ sơ nghệ sĩ qua Supabase REST, xác nhận hồ sơ ẩn không xuất hiện và gọi RPC theo dõi/hủy theo dõi qua backend. Job chạy Firebase Auth Emulator với project `demo-auratune-ci` để kiểm tra token không hợp lệ, email chưa xác minh, chấp thuận điều khoản, ghi session vào Supabase và logout. Test cũng kiểm tra client ẩn danh không đọc được tài khoản hoặc gọi RPC riêng.

## Chạy tích hợp trên Linux

Cần Docker, Node.js 24 và Supabase CLI 2.76.17. Các cổng 54350–54352 và 9099 dành cho fixture này. Script dừng stack tạm khi chạy xong.

```sh
npm --prefix src/backend ci
npm --prefix src/database ci
bash src/backend/tests/integration/services/run-local.sh
```

## Smoke test trên staging

Workflow `Staging smoke test` chạy thủ công từ `main` qua môi trường GitHub `staging`. Trong cấu hình môi trường, giới hạn nhánh được phép chạy ở `main`. Dùng project Supabase và Firebase riêng cho staging, trỏ backend staging vào hai project đó và chuẩn bị một hồ sơ nghệ sĩ công khai cùng một tài khoản AuraTune giả đã liên kết với tài khoản Firebase email/password đã xác minh.

| Biến của môi trường `staging` | Giá trị |
| --- | --- |
| `STAGING_BACKEND_URL` | Origin HTTPS của backend staging |
| `STAGING_SUPABASE_URL` | Origin HTTPS của project Supabase staging |
| `STAGING_SUPABASE_PUBLISHABLE_KEY` | Publishable key hoặc anon key của Supabase staging |
| `STAGING_ARTIST_ID` | ID nghệ sĩ công khai chỉ có trong dữ liệu giả của staging |
| `STAGING_FIREBASE_PROJECT_ID` | ID project Firebase staging |
| `STAGING_AURATUNE_USER_ID` | ID của tài khoản AuraTune dành riêng cho smoke test |

Thêm các secret `STAGING_FIREBASE_API_KEY`, `STAGING_FIREBASE_EMAIL` và `STAGING_FIREBASE_PASSWORD` cho tài khoản kiểm thử. Workflow dùng publishable key để kiểm tra quyền đọc Supabase, đọc nghệ sĩ qua backend, đổi Firebase token lấy session, gọi `/api/v1/auth/me` rồi logout.

Để kiểm tra OAuth thật, đăng nhập trên giao diện staging bằng tài khoản Google thử nghiệm. Với Facebook, dùng tài khoản thử nghiệm để liên kết từ trang cài đặt, đăng xuất rồi đăng nhập lại bằng Facebook. Xác nhận cả hai luồng trở về đúng tài khoản AuraTune tương ứng. Bước này kiểm tra popup và cấu hình nhà cung cấp nên thực hiện trên trình duyệt.
