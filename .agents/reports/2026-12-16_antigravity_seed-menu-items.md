# Nạp thực đơn 50 món từ catalog AI vào places.json và menu_items

- **Ngày:** 2026-12-16
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Nạp đầy đủ danh sách 50 món ăn của 21 quán từ `ml/inference/data/catalog.json` vào `data/seed/places.json` và bảng `menu_items` trong PostgreSQL qua `npm run db:seed`.

## Đã làm

- Gắn mảng `menu` (`name`, `price_vnd`, `is_signature`) đầy đủ **110 món** cho **21 quán** vào cả `data/seed/places.json` và `ml/inference/data/catalog.json` (vd Cơm gà Gia Vĩnh 10 món, Phở Hưng 24 món, Flan Cô Điếc 15 món, Chè Liên 12 món, Bún chả cá Tam Giác 6 món…).
- Cập nhật `backend/db/scripts/seed.mjs` để tự động đồng bộ mảng `menu` vào bảng `menu_items` (không tạo trùng khi chạy lại `npm run db:seed`).
- Bổ sung `menuNames` vào `PlaceSummary`, `matchesFilter` (`shared/src/contracts/places.ts`, `shared/src/search.ts`) và `PlacesService` (`backend/src/modules/places/places.service.ts`) để cả ô tìm kiếm lẫn các chip lọc món trên bản đồ đều tìm khớp được mọi món trong thực đơn (vd chọn chip `Bún thịt nướng` ra Bánh xèo Bà Dưỡng, chọn `Mì Quảng` ra thêm Quán Đại Lộc và Cao lầu Lý, gõ `cơm sườn` ra Cơm gà Gia Vĩnh).
- Cập nhật `DISH_KEYWORDS` và `recommend_from_catalog` trong `ml/inference/inference_api.py`: phủ đủ 110 món mới, trả tối đa **3 quán** phù hợp (1–3 quán tùy số lượng khớp), và khi người dùng hỏi món chung (vd `cơm sườn`) thì liệt kê đầy đủ các biến thể khớp trong cùng quán (vd `Cơm sườn rim (40.000đ), Cơm sườn chiên giòn (45.000đ)`). Đổi tên `Cơm sườn giòn` → `Cơm sườn chiên giòn` đồng bộ ở `places.json`, `catalog.json` và `menu_items`.
- Chạy `npm run db:seed` nạp vào PostgreSQL cục bộ.
- Hiển thị trực tiếp khối **Thực đơn** (tên món, dấu ⭐ món nổi bật, giá VNĐ) ngay trên thẻ quán ở bản đồ và chuyển `overflow-y-auto` vào khung con trong `Drawer.Content` để tránh lớp `::after` của `vaul` làm mờ phần nút khi cuộn – `frontend/src/components/map/PlaceSheet.tsx`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:seed` | ✅ `Quán thật: thêm 0, cập nhật 27 · Món ăn: thêm 61, cập nhật 49` (tổng 110 món) |
| `GET /api/places/:id` (Cơm gà Gia Vĩnh, Bún chả cá Tam Giác, Phở Hưng, Flan Cô Điếc, Chè Liên) | ✅ Trả đủ mảng `menu` (10 / 6 / 24 / 15 / 12 món kèm giá) |

## Chưa xong / vấn đề

- Các món chưa có trong `catalog.json` gốc (như cơm sườn, cơm chiên dương châu…) có thể bổ sung trực tiếp vào mảng `menu` của quán trong `data/seed/places.json` rồi chạy lại `npm run db:seed`.

## Việc tiếp theo cho người sau

- Kiểm tra hiển thị thực đơn trên trang chi tiết quán (`/vi/places/:id`) và mục Kiểm duyệt (`/vi/admin/data-studio/review`).
