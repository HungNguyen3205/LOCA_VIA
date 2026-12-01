# backend – Locavia API

NestJS **modular monolith**: một ứng dụng, một database PostgreSQL + PostGIS (theo ADR-01 trong MVP Proposal).
Mọi route nằm dưới `/api` (vd: `GET /api/health`, `GET /api/places`). Cổng dev: `4000`.

| Module | Nhiệm vụ |
|---|---|
| `auth` | Đăng ký/đăng nhập email-mật khẩu, JWT (FR-01) |
| `users` | Hồ sơ, admin khóa tài khoản (FR-19) |
| `places` | Quán, menu, tìm/lọc/sắp xếp, admin quản lý quán (FR-03..05, FR-18) |
| `submissions` | Đề xuất quán, admin duyệt (FR-07) |
| `imports` | Import CSV/Excel (FR-08) |
| `checkins` | Check-in GPS 50 m (PostGIS), lịch sử (FR-09, FR-12) |
| `feedback` | Feedback sau check-in (FR-10..12) |
| `media` | Upload ảnh/video S3 |
| `moderation` | Kiểm duyệt, nhật ký admin (FR-11, FR-20) |
| `reports` | Báo cáo vi phạm (FR-14) |
| `guides` | Tour Guide (FR-15, FR-16, FR-21) |
| `assistant` | Trợ lý AI, gọi trực tiếp `PlacesService` (FR-17) |
| `analytics` | Thống kê KPI (FR-22) |
| `routing` | Xem lộ trình tới quán: `POST /api/routing/route` → km, phút, đường đi, các bước (loại thao tác `kind`, câu đọc `voice`, vị trí `beginIndex` cho dẫn đường từng bước) (Valhalla; xe máy / ô tô / đi bộ). Cache RAM 10 phút, không ghi toạ độ vào log |

Thư mục dùng chung: `common/` (decorator `@Roles`, `@Public`, `RolesGuard`), `database/` (kết nối DB).
Schema nháp: [db/schema.sql](db/schema.sql).

Quy ước: module gọi nhau qua **service** được export (vd: `assistant` → `PlacesService`), không truy vấn thẳng bảng của module khác.
