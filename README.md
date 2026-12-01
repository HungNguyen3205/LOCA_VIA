# Locavia – Local Food App

Ứng dụng web (ưu tiên điện thoại) khám phá ẩm thực địa phương **Đà Nẵng** qua bản đồ 2D phong cách isometric:
tìm quán → đến quán → **check-in GPS 50 m** → feedback (kiểm duyệt) → lịch sử. Kèm Tour Guide và trợ lý AI miễn phí.

## Cấu trúc

```text
locavia/
  frontend/                 # Next.js + MapLibre, vi/en, trang người dùng & admin  (:3000)
    src/app/[locale]/       #   các trang
    src/components/map/     #   bản đồ, icon món ăn, bottom sheet
    src/lib/api/            #   gọi backend qua /api
  backend/                  # NestJS – 1 ứng dụng, 1 database                    (:4000)
    src/modules/            #   auth, users, places, submissions, imports, checkins,
                            #   feedback, media, moderation, reports, guides,
                            #   assistant, analytics
    src/common/             #   phân quyền (@Roles, @Public, RolesGuard)
    src/database/           #   kết nối PostgreSQL + PostGIS
    db/create-database.sql  #   tạo user + database + PostGIS (1 lần)
    db/schema.sql           #   schema nháp
  shared/                   # Kiểu dữ liệu & hợp đồng API dùng chung frontend ↔ backend
  ml/                       # Huấn luyện AI (Python), tách riêng
    inference/              #   FastAPI phục vụ mô hình tự host (tuỳ chọn)
  scripts/dev-full.mjs      # `npm run dev`
  data/seed/                # Dữ liệu quán mẫu (CSV)
  docs/                     # Kiến trúc, roadmap
```

## Chạy dự án

Yêu cầu: Node.js 22.12+, PostgreSQL 16 + PostGIS cài trên máy. Không cần Docker.

```bash
cp .env.example .env        # điền NEXT_PUBLIC_MAPTILER_KEY, AI_* nếu có
npm run setup               # cài dependencies + skill AI + git hook – chỉ cần 1 lần
npm run dev                 # chạy backend + frontend cùng lúc
npm run dev -- backend      # chỉ chạy backend (hoặc: frontend)
```

`npm run dev` gọi [scripts/dev-full.mjs](scripts/dev-full.mjs) (giống dự án DatVeXeONL): build `shared/`,
rồi chạy song song backend và frontend ở chế độ watch. Frontend **proxy `/api` → backend**, nên trình duyệt chỉ cần mở
http://localhost:3000. Bấm **Ctrl+C** để dừng cả hai.

- Web: http://localhost:3000
- API: http://localhost:4000/api/health (hoặc qua proxy: http://localhost:3000/api/health)

## Database

Cài PostgreSQL 16 (bản EDB installer cho Windows), trong Stack Builder chọn thêm **PostGIS**, nhớ thêm thư mục `bin`
của PostgreSQL vào PATH để dùng được lệnh `psql`. Sau đó:

```bash
npm run db:create           # tạo user locavia + database locavia + bật PostGIS (nhập mật khẩu postgres)
npm run db:schema           # tạo bảng từ backend/db/schema.sql
```

Chưa có database thì `npm run dev` vẫn chạy, chỉ hiện cảnh báo; các API cần dữ liệu sẽ lỗi.

Collector trong Data Studio dùng migration cộng thêm vào cùng database. Xem [cấu hình và quy trình thu thập nguồn](docs/social-collector.md).

Ảnh/video: khi dev lưu vào `backend/uploads/` (đã `.gitignore`); production đổi `STORAGE_DRIVER=s3` trong `.env`.

## AI

Module `backend/src/modules/assistant` gọi model qua API (biến `AI_*`). Huấn luyện mô hình riêng nằm trong [ml/](ml/README.md);
khi tự host: cài Python theo [ml/inference/README.md](ml/inference/README.md), chạy `npm run ai:serve` rồi đặt `INFERENCE_URL`.

## Làm việc với AI agent

AI của mọi thành viên (Claude Code, Codex, Cursor…) đọc [AGENTS.md](AGENTS.md) → thư mục [.agents/](.agents/README.md):
nguyên tắc bắt buộc, tiến độ (`STATUS.md`), bối cảnh dự án và báo cáo của từng lần làm việc.

- Mỗi việc làm xong, AI phải báo cáo vào `.agents/reports/` và cập nhật `.agents/STATUS.md`.
- Sau mỗi `git pull`, git hook nhắc AI đọc lại `STATUS.md` và báo cáo mới.
- Skill lấy từ GitHub, được ghi trong `skills-lock.json` (không đưa thư mục skill lên git); cài lại bằng `npm run skills`.
- Trước khi commit: `npm run check:clean` để phát hiện file rác.

Xem thêm: [docs/architecture.md](docs/architecture.md), [docs/roadmap.md](docs/roadmap.md), [backend/README.md](backend/README.md).
