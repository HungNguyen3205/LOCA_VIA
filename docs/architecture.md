# Kiến trúc Locavia

Nguồn: *LocalFoodApp_MVP_Proposal_v0.2* – **ADR-01: modular monolith, API-first**.

```
  Trình duyệt (điện thoại / máy tính)
        │  http://localhost:3000
  ┌─────▼──────────────────────────┐
  │ frontend/  (Next.js)           │  MapLibre + MapTiler, vi/en, trang admin
  │   /api/*  ──proxy──┐           │
  └────────────────────┼───────────┘
                       │
  ┌────────────────────▼───────────┐
  │ backend/  (NestJS, :4000)      │  1 ứng dụng, chia module:
  │  auth · users · places ·       │  JWT, RBAC phía server, validation
  │  submissions · imports ·       │
  │  checkins · feedback · media · │
  │  moderation · reports ·        │
  │  guides · assistant · analytics│──► LLM API  hoặc  ml/inference (Python, tuỳ chọn)
  └───────┬───────────────┬────────┘
          │               │
  PostgreSQL + PostGIS   Ảnh, video: backend/uploads (dev)
  (1 database: locavia)  / S3 (production)
```

## Stack

| Thành phần | Công nghệ |
|---|---|
| Ngôn ngữ chính | TypeScript |
| Frontend | React + Next.js (App Router), next-intl (vi/en) |
| Backend | Node.js + NestJS (modular monolith) |
| Database | PostgreSQL + PostGIS (thêm pgvector khi cần) |
| Bản đồ | MapLibre GL JS + MapTiler (prototype); chỉ đường mở Google Maps URL |
| Media | Dev: thư mục `backend/uploads/`; production: object storage tương thích S3 |
| Hạ tầng dev | Không dùng Docker – Node.js + PostgreSQL/PostGIS cài trên máy |
| AI | Module `assistant` (TS) + `ml/` (Python: Transformers/PEFT, Sentence Transformers) |

## Quy ước module

- Mỗi module nằm trong `backend/src/modules/<tên>/` gồm `*.module.ts`, `*.controller.ts`, `*.service.ts`.
- Module khác **chỉ gọi qua service được export**, không truy vấn thẳng bảng của module khác.
  Ví dụ: `assistant` → `PlacesService.search()`, `feedback` → `CheckinsService`.
- Nhờ ranh giới này, khi thật sự cần có thể tách một module thành service riêng.

## Phân công theo thư mục

| Thư mục | Phụ trách |
|---|---|
| `frontend/` | Frontend / UI |
| `backend/src/modules/auth`, `users` | Tài khoản, phân quyền |
| `backend/src/modules/places`, `submissions`, `imports` | Dữ liệu quán |
| `backend/src/modules/checkins`, `feedback`, `media` | Check-in & feedback |
| `backend/src/modules/moderation`, `reports`, `analytics` | Quản trị |
| `backend/src/modules/guides` | Tour Guide |
| `backend/src/modules/assistant` + `ml/` | AI |

## Collector trong Data Studio

Module `collector` dùng cùng PostgreSQL và lưu nguồn thô, công việc, từ khóa trong các bảng cộng thêm. `food_places` dành cho dữ liệu quán. Hợp đồng `FoodExtractionInput` ở `shared/src/contracts/collector.ts` chỉ cung cấp dữ liệu còn quyền xử lý. [Quy trình, quyền và API Collector](social-collector.md).

## Trích xuất nguồn ẩm thực

Module `extraction` dùng `FoodExtractionInput` từ Collector, lưu ứng viên cùng PostGIS hiện có và dùng Task 01 để chuẩn hóa. Sau biên tập, ứng viên được chọn vào `place_submissions` để người duyệt đối chiếu. [Luồng Task 04](ai-food-extraction.md).

## Xác minh, xuất bản và tự động hóa

Module `food-studio` nối `place_submissions` với hồ sơ xác minh nhiều nguồn. Các quyết định duyệt và xuất bản độc lập. API Places và bản đồ đọc quán đủ điều kiện từ PostGIS. Chiến dịch điều phối các công việc Collector/Extraction và dữ liệu quá hạn. Gợi ý địa phương dùng bằng chứng đã xác minh và còn quyền công khai. [Lộ trình và API](local-food-studio-roadmap.md)

## Luồng AI

1. Người dùng hỏi: "Tìm quán mì Quảng dưới 50.000đ, đang mở cửa."
2. `ModelProvider.parseQuery` → `{ intent, dish, max_price_vnd, open_now }`.
3. `PlacesService.search` lọc dữ liệu **đã duyệt** trong database.
4. `ModelProvider.explain` giải thích kết quả chỉ dựa trên dữ liệu trả về; thiếu thì báo "chưa có thông tin".

## Check-in

Backend kiểm tra bằng `ST_DWithin(place.location, user_point::geography, 50)`; từ chối khi `accuracy` quá lớn và cho thử lại.
Không lưu tọa độ GPS thô. Check-in và feedback cùng database nên dùng được transaction.
