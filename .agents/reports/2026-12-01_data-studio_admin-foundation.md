# Admin Local Food Data Studio (Task 02)

- **Ngày:** 2026-12-01
- **Người / AI:** Data Studio team / AI Assistant
- **Nhánh / commit:** `main` (chưa commit)

## Mục tiêu

Tích hợp phân hệ quản trị **Admin Local Food Data Studio** trực tiếp vào web-app `LOCA_VIA` (`/[locale]/admin/data-studio/*`), tái sử dụng design system, localization `vi/en`, API client và các module backend hiện có (`places`, `imports`, `submissions`, `moderation`).

## Đã làm

- `shared/src/contracts/data-studio.ts`, `shared/src/index.ts` — Bổ sung DTO chuẩn cho Import Dry-run, Validation Issue, NormalizedPlaceCandidate, ImportJobRecord, PlaceSubmissionRecord, ModerationQueueRecord.
- `backend/src/modules/imports/` (`imports.dto.ts`, `imports.service.ts`, `imports.controller.ts`) — Triển khai `GET /api/imports/template` (CSV template) và `POST /api/imports/dry-run` (parse CSV/JSON, chuẩn hóa, validate, tính điểm đầy đủ, phát hiện nghi trùng trong lô). `POST /api/imports/confirm` giữ trạng thái khóa an toàn cho đến khi `DatabaseModule` và `AuthGuard` hoàn thiện.
- `frontend/messages/{vi,en}.json` — Bổ sung namespace `dataStudio`.
- `frontend/src/components/layout/BottomNav.tsx` — Ẩn bottom nav khi ở route `/admin/*`.
- `frontend/src/lib/api/data-studio.ts` — API client cho Data Studio gọi `/api/places`, `/api/imports`, `/api/submissions`, `/api/moderation`.
- `frontend/src/components/data-studio/` (`StudioShell.tsx`, `StudioPrimitives.tsx`, `FoodPlaceDetailDrawer.tsx`) — Layout quản trị tái sử dụng design tokens Locavia, drawer chi tiết quán.
- `frontend/src/app/[locale]/admin/data-studio/` — Đầy đủ 8 route: `page.tsx` (Tổng quan), `collector/page.tsx`, `imports/page.tsx` (4 bước với Dry-run thực tế), `places/page.tsx`, `places/[id]/page.tsx`, `review/page.tsx`, `duplicates/page.tsx`, `history/page.tsx`, và `layout.tsx`.
- `frontend/src/app/[locale]/admin/page.tsx` — Gắn liên kết vào `/admin/data-studio`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` | ✅ Pass (`backend lint` + `frontend lint` `tsc --noEmit` đều không lỗi) |
| `npm run build` | ✅ Pass (`shared`, `backend`, `frontend` `next build` đều thành công) |

## Chưa xong / vấn đề

- `DatabaseModule` chưa nối PostgreSQL + PostGIS nên `PlacesService`, `SubmissionsService`, `ModerationService`, `ImportsService.findAll()` đang trả mảng rỗng và `POST /api/imports/confirm` đang vô hiệu hóa an toàn.
- `AuthModule` / `AuthGuard` chưa gán `request.user` từ JWT nên `RolesGuard` chưa bảo vệ được route admin ở production — hiện chỉ dùng ở dev local.

## Việc tiếp theo cho người sau

1. Chốt ORM/driver cho `backend/src/database/database.module.ts` và kết nối PostgreSQL + PostGIS.
2. Hoàn thiện `AuthModule` + `AuthGuard` để kích hoạt `RolesGuard` cho `/api/imports/confirm`, `/api/submissions`, `/api/moderation`.
3. Triển khai lưu `food_places` + `import_jobs` trong `POST /api/imports/confirm`.
