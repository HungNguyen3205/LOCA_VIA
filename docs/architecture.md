# Kiến trúc Locavia

Nguồn: *LocalFoodApp_MVP_Proposal_v0.2* và thảo luận kỹ thuật của team.

```
             ┌──────────────────────────┐
  Mobile/Web │ apps/web (Next.js)       │  MapLibre + MapTiler, vi/en
             └────────────┬─────────────┘
                          │ REST
             ┌────────────▼─────────────┐
             │ services/api-gateway     │  JWT, RBAC, rate limit, admin, analytics
             └─┬─────┬──────┬───────┬─────┬──────┬┘
               │     │      │       │     │      │
             auth  places checkin feedback guide assistant ──► inference-service (Python, tuỳ chọn)
               │     │      │       │     │      │                    ▲ model từ ml/artifacts
               └─────┴──────┴───────┴─────┴──────┘
         PostgreSQL + PostGIS (mỗi service 1 DB)      S3/MinIO (ảnh, video)
```

## Stack

| Thành phần | Công nghệ |
|---|---|
| Ngôn ngữ chính | TypeScript |
| Web | React + Next.js (App Router), next-intl (vi/en) |
| Backend | Node.js + NestJS (microservices) |
| Database | PostgreSQL + PostGIS (thêm pgvector khi cần) |
| Bản đồ | MapLibre GL JS + MapTiler (prototype); chỉ đường mở Google Maps URL |
| Media | Object storage tương thích S3 (dev: MinIO) |
| AI | assistant-service (TS) + ml/ (Python: Transformers/PEFT, Sentence Transformers) |

## Phân công theo thư mục

| Thư mục | Phụ trách |
|---|---|
| `apps/web` | Frontend / UI |
| `services/auth-service` | Tài khoản, phân quyền |
| `services/places-service` | Dữ liệu quán, tìm kiếm, import |
| `services/checkin-service` | Check-in GPS 50 m |
| `services/feedback-service` | Feedback, media, kiểm duyệt, report |
| `services/guide-service` | Tour Guide |
| `services/assistant-service` + `ml/` | AI |
| `infra/` | DevOps |

## Luồng AI

1. Người dùng hỏi: "Tìm quán mì Quảng dưới 50.000đ, đang mở cửa."
2. `assistant-service` → model → `{ intent, dish, max_price_vnd, open_now }`.
3. Gọi `places-service` lọc dữ liệu **đã duyệt**.
4. Model giải thích kết quả chỉ dựa trên dữ liệu trả về; thiếu thì báo "chưa có thông tin".

## Check-in

Backend kiểm tra bằng `ST_DWithin(place.location, user_point::geography, 50)`; từ chối khi `accuracy` quá lớn và cho thử lại. Không lưu tọa độ GPS thô.
