# Tạo chức năng Nhập dữ liệu thủ công và Kiểm duyệt tại trang Admin

- **Ngày:** 2026-12-16
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Tạo 2 chức năng gọn nhẹ tại trang Admin Data Studio:
1. **Nhập dữ liệu:** form nhập tay thông tin cần thiết của từng quán ăn (lưu trạng thái `PENDING`).
2. **Kiểm duyệt:** xem danh sách quán chờ duyệt và xác nhận đưa lên bản đồ (`APPROVED`), từ chối (`REJECTED`) hoặc ẩn (`HIDDEN`).

## Đã làm

- **Backend:**
  - Thêm `CreateAdminPlaceDto` và `CreateAdminMenuItemDto` (hỗ trợ nhập nhiều món `menuItems`) – `backend/src/modules/places/places.dto.ts`.
  - Thêm `PlacesService.adminCreate` (lưu quán `source='admin_manual'`, `status='PENDING'`, `verified_at` là ngày hiện tại theo giờ Việt Nam, lưu danh sách món vào `menu_items`, tự tính `price_min_vnd`/`price_max_vnd` và `signature_dish` từ thực đơn nếu để trống, tự tạo link tọa độ OSM nếu không nhập `sourceUrl` để đủ điều kiện `studio_can_publish_legacy`, ghi log `moderation_logs`) và bổ sung đầy đủ trường hiển thị kèm `menu` cho `PlacesService.adminList` – `backend/src/modules/places/places.service.ts`.
  - Thêm endpoint `POST /api/moderation/places` (chỉ `@Roles(Role.Admin)`) – `backend/src/modules/moderation/moderation.controller.ts`.
- **Frontend:**
  - Tạo trang **Nhập dữ liệu** (`/admin/data-studio/input`) với các trường cần thiết (Tên quán, Địa chỉ, Quận, Nhóm món, ô dán nhanh tọa độ Google Maps tự tách `lat`/`lng`, Món đặc trưng, Khoảng giá, Giờ mở cửa, Link nguồn, Mô tả) – `frontend/src/app/[locale]/admin/data-studio/input/page.tsx`.
  - Tạo trang **Kiểm duyệt** (`/admin/data-studio/review`) với các tab trạng thái (`Chờ duyệt`, `Đã lên bản đồ`, `Đã ẩn`, `Từ chối`, `Tất cả`) và nút **Duyệt lên bản đồ** / **Từ chối** / **Ẩn khỏi bản đồ** – `frontend/src/app/[locale]/admin/data-studio/review/page.tsx`.
  - Cập nhật menu `StudioShell` (gồm 6 mục: Tổng quan, Nhập dữ liệu, Kiểm duyệt, Thư viện quán ăn, Dữ liệu ẩm thực, Lịch sử nhập), nút thao tác nhanh ở Tổng quan và bản dịch `vi.json`/`en.json` – `frontend/src/components/data-studio/StudioShell.tsx`, `frontend/src/app/[locale]/admin/data-studio/page.tsx`, `frontend/messages/vi.json`, `frontend/messages/en.json`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |

## Chưa xong / vấn đề

- Chưa chạy kiểm thử thủ công trực tiếp trên trình duyệt (cần đăng nhập bằng tài khoản ADMIN và thử tạo 1 quán → duyệt lên bản đồ).

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi/admin/data-studio/input` để nhập thử 1 quán mới, sau đó sang `http://localhost:3000/vi/admin/data-studio/review` bấm **Duyệt lên bản đồ** và kiểm tra quán xuất hiện trên bản đồ.
