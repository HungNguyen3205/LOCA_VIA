# Bổ sung hashtag `#Local` (Quán địa phương) do Admin đánh dấu

- **Ngày:** 2026-12-25
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** hung / chưa commit

## Mục tiêu

Phân biệt rõ quán lấy dữ liệu từ Google Maps (mặc định `is_local = false`) với quán **chuẩn địa phương (`#Local`)** đã được Admin xác nhận và đánh dấu.

## Đã làm

- **Database:** Thêm migration `backend/db/migrations/015_place_is_local.sql` (cột `food_places.is_local BOOLEAN NOT NULL DEFAULT false`, index và cập nhật view `studio_public_food_places`). Đã chạy `npm run db:migrate` trên DB local.
- **Shared & Backend:**
  - Thêm `isLocal?: boolean` vào `PlaceSummary` (`shared/src/contracts/places.ts`) và hỗ trợ lọc/tìm kiếm `#local` trong `matchesFilter` (`shared/src/search.ts`).
  - Cập nhật `places.dto.ts`, `place-file-parser.ts` (nhận cột `is_local`/`local`, mặc định `false`) và `places.service.ts` (trả & lưu `is_local` ở mọi API tạo/nhập/sửa/hiển thị).
- **Admin UI:**
  - Thêm công tắc bật/tắt **`#Local`** (mặc định tắt) ở **Nhập dữ liệu** (`input/page.tsx`), **Nạp file** (`ImportPlacesPanel.tsx`), **Kiểm duyệt** (`review/page.tsx`) và **Thư viện quán ăn** (`FoodPlaceDetailDrawer.tsx`).
  - Hiện nhãn **`#Local`** và nút lọc nhanh **`#Local (N)`** trong **Thư viện quán ăn** (`places/page.tsx`).
- **Bản đồ người dùng:**
  - Hiện hashtag **`#Local`** trên thẻ quán ở danh sách (`PlaceList.tsx`), xem nhanh bản đồ (`PlaceQuickView.tsx`) và trang chi tiết quán (`PlaceDetailScreen.tsx`); người dùng gõ `#local` hoặc `local` trên thanh tìm kiếm cũng lọc ra đúng các quán đã gắn `#Local`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:migrate` (DB local) | ✅ `015_place_is_local.sql … ok` |
| `npm --prefix shared run build` | ✅ Đạt |
| `npm --prefix backend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
