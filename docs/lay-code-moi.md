# Lấy code mới về máy

Làm theo thứ tự mỗi khi kéo code mới về.

## Lần đầu (chưa có dự án trên máy)

```bash
git clone https://github.com/HungNguyen3205/LOCA_VIA.git
cd LOCA_VIA
npm run setup                # cài thư viện + skill AI + git hook
cp .env.example .env         # rồi điền theo bước "Kết nối DB chung" bên dưới
npm run dev                  # web http://localhost:3000 · API http://localhost:4000/api/health
```

## Các lần sau (đã có dự án)

```bash
git checkout main
git pull origin main
npm run setup                # BẮT BUỘC nếu có thư viện mới (lần này có three.js)
npm run dev
```

- `git pull` báo xung đột (conflict) hoặc "local changes would be overwritten": **dừng lại, đừng xoá file**. Chụp màn hình gửi nhóm.
- Đang dở việc chưa commit thì cất tạm trước khi pull: `git stash`, rồi `git pull origin main`, rồi `git stash pop`.

## Kết nối DB chung (Supabase)

Nhóm dùng **một database chung**, không cần tự cài PostgreSQL để chạy app.

1. Nhắn trưởng nhóm xin dòng `DATABASE_URL=...`. Chuỗi này gửi riêng, **không đưa lên git, Trello hay ảnh chụp màn hình**.
2. Dán dòng đó vào file `.env` ở thư mục gốc dự án, rồi lưu file.
3. Chạy `npm run dev` và mở http://localhost:4000/api/health. Thấy `"database":"ok"` là được.

Chi tiết và quy tắc dùng chung: [docs/db-chung.md](db-chung.md).

> **Không tự chạy `npm run db:migrate` / `db:seed` vào DB chung.** Việc này do trưởng nhóm làm sau mỗi lần gộp code vào main.
> Ai dùng DB riêng trên máy thì sau mỗi lần pull vẫn tự chạy `npm run db:migrate` rồi `npm run db:seed`.

## Đợt cập nhật 17/12/2026 có gì mới

| Thay đổi | Bạn cần làm |
|---|---|
| Thư viện mới `three` (vẽ mô hình 3D) | `npm run setup` |
| Bảng mới `landmarks` (cột mốc bản đồ), migration `013` | DB chung: trưởng nhóm đã chạy. DB riêng: `npm run db:migrate` + `npm run db:seed` |
| Mô hình 3D cầu Rồng, cầu sông Hàn, cầu Thuận Phước, chùa Linh Ứng (`frontend/public/landmarks/*.glb`) | Không cần làm gì, đã có trong git |
| Nền nhà phẳng màu nhạt (nhà thật OSM; đã bỏ khối 3D và nhà tự sinh) | Phóng to bản đồ (zoom ≥ 15) để xem |
| Bản đồ sáng / tối | Nút mặt trăng / mặt trời bên phải bản đồ |
| Chat AI đi qua backend, phải đăng nhập | Người làm AI: xem `ml/inference/README.md` |

## Gặp lỗi thường gặp

| Lỗi | Cách sửa |
|---|---|
| `Cannot find module 'three'` hoặc lỗi thiếu thư viện | `npm run setup` |
| API health báo `"database":"error"` | Kiểm tra dòng `DATABASE_URL` trong `.env`: đủ chuỗi, có `?sslmode=no-verify` ở cuối. Nếu mới bị lộ mật khẩu thì xin chuỗi mới |
| Bản đồ không có cột mốc | DB chưa có bảng `landmarks`: báo trưởng nhóm (DB chung) hoặc tự chạy `db:migrate` + `db:seed` (DB riêng) |
| `npm run test:api` báo "Từ chối chạy test" | Đúng như thiết kế: test không chạy vào DB chung. Chuyển `.env` về DB local rồi chạy lại |
| Supabase báo project bị tạm dừng | Gói Free dừng sau 7 ngày không ai dùng. Báo trưởng nhóm bấm **Restore** |
