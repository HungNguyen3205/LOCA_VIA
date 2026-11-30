# Locavia – Local Food App

Ứng dụng web (ưu tiên điện thoại) khám phá ẩm thực địa phương **Đà Nẵng** qua bản đồ 2D phong cách isometric:
tìm quán → đến quán → **check-in GPS 50 m** → feedback (kiểm duyệt) → lịch sử. Kèm Tour Guide và trợ lý AI miễn phí.

## Cấu trúc

```text
locavia/
  apps/
    web/                      # Next.js + MapLibre, vi/en, trang admin
  services/
    api-gateway/              # :4000 JWT, RBAC, định tuyến, admin, analytics
    auth-service/             # :4001 tài khoản, hồ sơ
    places-service/           # :4002 quán, menu, tìm kiếm, đề xuất, import CSV/Excel
    checkin-service/          # :4003 check-in GPS (PostGIS)
    feedback-service/         # :4004 feedback, media, kiểm duyệt, report
    guide-service/            # :4005 Tour Guide
    assistant-service/        # :4006 AI: hiểu câu hỏi + gợi ý quán
      src/clients/places.client.ts
      src/providers/model.provider.ts
    inference-service/        # :8000 Python, tuỳ chọn – phục vụ mô hình tự host
  packages/
    shared/                   # Kiểu dữ liệu & hợp đồng API dùng chung
  ml/                         # Huấn luyện AI (Python)
    datasets/{query-understanding,place-ranking}/{train,validation,test}.jsonl
    configs/  src/  pyproject.toml
  infra/
    compose.dev.yaml          # Docker Compose cho môi trường dev
    postgres/init/            # Tạo DB từng service + PostGIS
  data/seed/                  # Dữ liệu quán mẫu (CSV)
  docs/                       # Kiến trúc, roadmap
```

Mỗi service có `db/schema.sql` – bản nháp schema theo §8.1 MVP Proposal.

## Chạy dự án

Yêu cầu: Node.js 22.12+ và PostgreSQL 16 + PostGIS cài trên máy (không cần Docker).

```bash
cp .env.example .env              # điền NEXT_PUBLIC_MAPTILER_KEY, AI_* nếu có
npm run setup                     # cài dependencies (pnpm workspace) – chỉ cần 1 lần
npm run dev                       # chạy web + api-gateway + 6 service cùng lúc
npm run dev -- places-service web # chỉ chạy những phần được chọn
```

`npm run dev` gọi [scripts/dev-full.mjs](scripts/dev-full.mjs): build `packages/shared`, rồi spawn song song
Next.js và các service NestJS (chế độ watch), log có tiền tố tên từng service. Một tiến trình dừng hoặc bấm **Ctrl+C** thì tắt toàn bộ.

- Web: http://localhost:3000
- API Gateway: http://localhost:4000/health
- Service: auth 4001 · places 4002 · checkin 4003 · feedback 4004 · guide 4005 · assistant 4006

### Cài PostgreSQL + PostGIS (Windows)

1. Cài PostgreSQL 16 (bản EDB installer), trong Stack Builder chọn thêm **PostGIS**.
2. Tạo user và các database (chạy bằng tài khoản `postgres`):

   ```bash
   psql -U postgres -c "CREATE ROLE locavia LOGIN SUPERUSER PASSWORD 'locavia';"
   psql -U postgres -f infra/postgres/init/01-create-databases.sql
   ```

Chưa bật PostgreSQL thì `npm run dev` vẫn chạy, chỉ hiện cảnh báo; các API cần database sẽ lỗi.

### Tuỳ chọn: chạy bằng Docker

```bash
npm run dev:docker                # Postgres/PostGIS, MinIO và toàn bộ service trong container
npm run dev:ai                    # kèm inference-service (Python)
npm run dev:docker:down           # dừng
```

Xem thêm: [docs/architecture.md](docs/architecture.md), [docs/roadmap.md](docs/roadmap.md), [ml/README.md](ml/README.md).
