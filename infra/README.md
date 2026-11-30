# infra

| File | Mục đích |
|---|---|
| `compose.dev.yaml` | Môi trường dev: Postgres/PostGIS, MinIO, web, gateway, 6 service, inference (profile `ai`) |
| `postgres/init/` | Tạo database riêng cho từng service + bật PostGIS |

| Thành phần | Cổng |
|---|---|
| web (Next.js) | 3000 |
| api-gateway | 4000 |
| auth / places / checkin / feedback / guide / assistant | 4001 → 4006 |
| inference-service (Python) | 8000 |
| PostgreSQL | 5432 |
| MinIO API / Console | 9000 / 9001 |
