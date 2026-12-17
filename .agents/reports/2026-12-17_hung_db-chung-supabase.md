# DB chung của nhóm trên Supabase

- **Ngày:** 2026-12-17
- **Người / AI:** Hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Cả nhóm dùng chung một database thay vì mỗi người một DB local, để thấy cùng dữ liệu (quán đã duyệt, tài khoản, check-in, feedback).

## Đã làm

- Tạo project Supabase ở Singapore (`ap-southeast-1`), kết nối qua Session pooler (IPv4). Mỗi truy vấn khoảng 40 ms; project ở Ireland trước đó mất khoảng 480 ms nên đã bỏ.
- Chạy 12 migration (001→012) trên DB chung. PostGIS, pgcrypto và unaccent đều tạo được.
- Seed 27 quán thật (8 công khai, 19 PENDING) và 110 món. Không đưa quán demo lên.
- Chép tài khoản admin từ DB local sang.
- Bảo mật:
  - Tắt Data API của Supabase.
  - Thu hồi mọi quyền của role `anon`/`authenticated` trên schema `public`, kể cả quyền mặc định cho bảng mới. Chỉ còn lại 3 bảng hệ thống của PostGIS.
- Thêm chốt chặn: test API từ chối chạy khi `DATABASE_URL` không trỏ về máy local (`backend/test/alpha-flow.test.mjs`).
- Thêm hướng dẫn kết nối và quy tắc dùng DB chung (`docs/db-chung.md`) và dòng mẫu trong `.env.example`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:migrate` vào DB chung | ✅ 12 migration |
| `npm run db:seed` vào DB chung | ✅ 27 quán, 110 món; 8 công khai |
| Backend chạy với DB chung: `/health`, `/places`, đăng nhập admin, `/assistant/catalog` | ✅ `database: ok`, `/places` 60–120 ms, catalog 8 quán |
| `npm run test:api` khi `.env` trỏ DB chung | ✅ bị từ chối đúng như mong muốn |

## Chưa xong / vấn đề

- Mật khẩu DB của project Ireland (đã xoá) từng lộ trong ảnh chụp màn hình. Project đó không còn nên không ảnh hưởng.
- `JWT_SECRET` trong `.env` đang trống. Hiện mỗi người chạy backend riêng nên chưa sao. Khi có backend chung trên mạng thì phải đặt khoá thật.
- Tài khoản admin trên DB chung vẫn dùng mật khẩu QA. Nên đổi trước khi mời người ngoài nhóm.

## Việc tiếp theo cho người sau

- Xin chuỗi kết nối từ trưởng nhóm và làm theo `docs/db-chung.md`.
- Muốn chạy test thì chuyển về DB local trước.
