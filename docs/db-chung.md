# DB chung của nhóm (Supabase)

Nhóm dùng **một database PostgreSQL + PostGIS chung** trên Supabase, đặt ở Singapore. Mọi người thấy cùng một dữ liệu: quán admin đã duyệt, tài khoản, check-in, feedback.

| | |
|---|---|
| Nhà cung cấp | Supabase (gói Free), vùng `ap-southeast-1` (Singapore) |
| Kết nối | **Session pooler**, cổng 5432 (IPv4). Không dùng Direct connection: kiểu đó chỉ chạy qua IPv6, nhiều mạng không vào được |
| Data API của Supabase | **Tắt.** Role `anon`/`authenticated` đã bị thu hồi quyền trên schema `public`. Chỉ backend Locavia đọc/ghi DB |

## Kết nối (mỗi thành viên)

1. Nhắn trưởng nhóm xin **chuỗi kết nối**. Chuỗi được gửi riêng, **không bao giờ đưa vào git, Trello hay ảnh chụp màn hình**.
2. Trong `.env` ở thư mục gốc dự án, thêm dòng sau (cuối chuỗi phải có `?sslmode=no-verify`):
   ```
   DATABASE_URL=postgresql://postgres.<MÃ_PROJECT>:<MẬT_KHẨU>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?sslmode=no-verify
   ```
3. Chạy `npm run dev`. Kiểm tra http://localhost:4000/api/health phải trả về `"database":"ok"`.

Muốn quay về DB trên máy mình: thêm `#` vào đầu dòng `DATABASE_URL`. Khi đó backend dùng các biến `POSTGRES_*`.

## Quy tắc

- **Không chạy test vào DB chung.** Test tự ghi rồi xoá dữ liệu. `npm run test:api` sẽ tự từ chối nếu `DATABASE_URL` không trỏ về máy local. Muốn chạy test thì chuyển sang DB local trước.
- **Chỉ trưởng nhóm chạy `npm run db:migrate` trên DB chung**, sau khi migration mới đã gộp vào `main`. Người khác pull code về rồi dùng tiếp, không tự migrate.
- `npm run db:seed` chạy lại an toàn: không tạo trùng và không ghi đè quyết định duyệt của admin. Chỉ chạy khi `data/seed/places.json` thay đổi.
- **Không seed quán demo** (`-- --demo`) lên DB chung.
- Không sửa hay xoá dữ liệu trực tiếp trên dashboard Supabase. Mọi thay đổi đi qua app (Admin) hoặc migration.
- Ai lỡ làm lộ mật khẩu DB (chụp màn hình, gửi nhầm…) thì báo ngay. Trưởng nhóm sẽ bấm **Reset database password** và gửi lại chuỗi mới.

## Lưu ý gói Free

- Nếu **7 ngày không ai dùng**, project bị tạm dừng. Vào dashboard bấm **Restore** là chạy lại, dữ liệu không mất.
- Dung lượng 500 MB, quá đủ cho giai đoạn Alpha.
- Sao lưu thủ công: dùng `pg_dump` với cùng chuỗi kết nối, lưu file ra ngoài thư mục dự án.
