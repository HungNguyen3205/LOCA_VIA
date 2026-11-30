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

Yêu cầu: Docker Desktop, Node.js 22+.

```bash
cp .env.example .env              # điền NEXT_PUBLIC_MAPTILER_KEY, AI_* nếu có
npm run dev                       # chạy toàn bộ hệ thống
npm run dev -- places-service     # chỉ chạy 1 service + dependency
npm run dev:ai                    # kèm inference-service (Python)
npm run dev:down                  # dừng
```

- Web: http://localhost:3000
- API Gateway: http://localhost:4000/health
- MinIO console: http://localhost:9001

Phát triển ngoài Docker: `corepack enable && pnpm install`, rồi `pnpm --filter @locavia/places-service dev`.

Xem thêm: [docs/architecture.md](docs/architecture.md), [docs/roadmap.md](docs/roadmap.md), [ml/README.md](ml/README.md).
