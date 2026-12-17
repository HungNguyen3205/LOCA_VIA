# Thêm mục "Thêm" (tạo icon món ăn mới) tại trang Admin Data Studio

- **Ngày:** 2026-12-17
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** hung / chưa commit

## Mục tiêu

Tạo thêm mục **Thêm** nằm ngay dưới **Nhập dữ liệu** trong trang Admin Data Studio để Admin có thể tự tải ảnh và tạo thêm kiểu icon món ăn mới mà không cần sửa code, đồng bộ trực tiếp lên bản đồ và form nhập quán.

## Đã làm

- **Database:** Thêm migration `013_dish_icons.sql` tạo bảng `dish_icons` – `backend/db/migrations/013_dish_icons.sql`.
- **Backend:**
  - Thêm `CreateDishIconDto` và các phương thức `listDishIcons`, `adminUpsertDishIcon` (lưu ảnh vào `backend/uploads/dish-icons/`), `adminDeleteDishIcon`, `dishIconFilePath` – `backend/src/modules/places/places.dto.ts`, `backend/src/modules/places/places.service.ts`.
  - Thêm endpoint công khai `GET /api/places/dish-icons`, `GET /api/places/dish-icons/file/:filename` – `backend/src/modules/places/places.controller.ts`.
  - Thêm endpoint ADMIN `GET/POST /api/moderation/dish-icons`, `DELETE /api/moderation/dish-icons/:key` – `backend/src/modules/moderation/moderation.controller.ts`.
- **Frontend:**
  - Nâng cấp `dish-icons.ts` thêm `useDishes()` và `loadCustomDishes()` gộp icon mặc định với icon tùy chỉnh từ `/api/places/dish-icons`, cập nhật `MapTopBar.tsx`, `input/page.tsx`, `review/page.tsx` dùng danh sách icon động – `frontend/src/components/map/dish-icons.ts`, `frontend/src/components/map/MapTopBar.tsx`, `frontend/src/app/[locale]/admin/data-studio/{input,review}/page.tsx`.
  - Thêm mục **Thêm** (`/admin/data-studio/add`) ngay dưới **Nhập dữ liệu** trong `StudioShell.tsx` + bản dịch `vi.json`/`en.json`.
  - Xây dựng trang tạo icon món ăn mới với tự sinh mã slug, chọn ảnh `.png/.webp/.svg/.jpg`, 8 bộ màu gợi ý + color picker, xem trước trực tiếp dạng marker bản đồ & chip lọc món, và danh sách icon đã tạo (có nút xóa) – `frontend/src/app/[locale]/admin/data-studio/add/page.tsx`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:migrate` | ✅ `012_dish_icons.sql … ok` |
| `npm --prefix backend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |

## Chưa xong / vấn đề

- Chưa kiểm thử upload 1 file ảnh thật trên trình duyệt (cần đăng nhập ADMIN vào `/vi/admin/data-studio/add` để thử tạo 1 icon mới).

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi/admin/data-studio/add` để thử tải 1 ảnh icon món mới, rồi kiểm tra icon đó xuất hiện ngay trong mục **Nhập dữ liệu** và trên bản đồ.
