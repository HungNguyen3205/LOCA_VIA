# Bỏ Docker khỏi dự án

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Nhóm không dùng Docker; bỏ toàn bộ file và lệnh liên quan cho dự án nhẹ hơn.

## Đã làm

- Xoá thư mục `infra/` (`compose.yaml`, `README.md`) và `ml/inference/Dockerfile`.
- `infra/postgres/init/01-create-databases.sql` → `backend/db/create-database.sql`, thêm tạo user `locavia` (bỏ quyền SUPERUSER).
- `package.json`: bỏ `db:up`, `db:down`, `ai:up`; thêm `db:create` (psql), `ai:serve` (uvicorn chạy trực tiếp).
- Ảnh/video khi dev: thay MinIO bằng thư mục `backend/uploads/` (`STORAGE_DRIVER=local` trong `.env.example`, đã `.gitignore`).
- `scripts/check-clean.mjs`: báo lỗi nếu có người thêm lại Dockerfile/compose hoặc commit `backend/uploads/`.
- Cập nhật `README.md`, `docs/architecture.md`, `.agents/PROJECT.md`, `ml/inference/README.md`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Tìm "docker/compose/minio/infra" trong repo | ✅ không còn (trừ báo cáo cũ và quy tắc check-clean) |
| `npm run check:clean` | ✅ |
| `npm run lint` | ✅ |
| `npm run dev` → `/api/health` qua cổng 3000 | ✅ |

## Chưa xong / vấn đề

- `npm run db:create` / `db:schema` chưa chạy thử được vì máy này chưa cài PostgreSQL.
- Module `media` chưa có code lưu file; khi làm cần đọc `STORAGE_DRIVER`.

## Việc tiếp theo cho người sau

- Cài PostgreSQL 16 + PostGIS, chạy `npm run db:create` rồi `npm run db:schema`.
