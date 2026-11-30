# infra

| File | Mục đích |
|---|---|
| `compose.yaml` | Tuỳ chọn: bật PostgreSQL/PostGIS + MinIO (+ `ml/inference` với profile `ai`) bằng Docker |
| `postgres/init/01-create-databases.sql` | Tạo database `locavia` + bật PostGIS, pgcrypto |

| Thành phần | Cổng |
|---|---|
| frontend (Next.js) | 3000 |
| backend (NestJS) | 4000 |
| ml/inference (Python, tuỳ chọn) | 8000 |
| PostgreSQL | 5432 |
| MinIO API / Console | 9000 / 9001 |
