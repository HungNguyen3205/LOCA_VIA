# Nạp 19 quán từ catalog AI vào data/seed/places.json

- **Ngày:** 2026-12-16
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Bổ sung các quán ăn từ `ml/inference/data/catalog.json` vào `data/seed/places.json` theo đúng form hiện tại (giữ nguyên 8 quán sẵn có, không tạo trùng) để hiển thị trên bản đồ qua `npm run db:seed`.

## Đã làm

- Đối chiếu 21 quán trong `ml/inference/data/catalog.json` với 8 quán đã xác minh trong `data/seed/places.json`: giữ nguyên 2 quán trùng (**Bánh xèo Bà Dưỡng** `Q001`, **Chè Liên** `Q019`), chuyển đổi **19 quán mới** (`Q002`–`Q018`, `Q020`, `Q021`) sang đúng schema của `data/seed/places.json` (tổng 27 quán) – `data/seed/places.json`.
- Map `dish_type` / `icon_key` theo `dish-icons.ts`, chuyển `opening_intervals` sang `opening_hours` 7 ngày, giữ `district`, `price_source`, `hours_source` là `null` khi chưa có nguồn xác minh riêng, gắn link tọa độ OpenStreetMap thật trong `sources` và ghi chú cần xác minh tại chỗ trong `notes`.
- Chạy `npm run db:seed` nạp vào PostgreSQL cục bộ.
- Bổ sung trường `district` (tên quận cũ theo `data/seed/README.md`) cho đủ 19 quán mới và chạy lại `npm run db:seed` (phân bố 27 quán: Hải Châu 14, Thanh Khê 9, Sơn Trà 3, Cẩm Lệ 1).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:seed` | ✅ `Quán thật: thêm 19, cập nhật 8 (.\data\seed\places.json)` |
| Truy vấn PostgreSQL `food_places` & `studio_public_food_places` | ✅ `food_places: 27`, `studio_public_food_places: 27` |

## Chưa xong / vấn đề

- 19 quán mới được lấy từ `ml/inference/data/catalog.json` chưa có link node OSM riêng, `district`, `price_source`, `hours_source`; đã ghi rõ trong `notes` để nhóm kiểm tra và bổ sung dần khi khảo sát thực địa.
- Một số món mới (`xoi`, `banh-mi`, `com-ga`, `banh-canh`, `banh-beo`, `pho`, `cao-lau`, `mit-tron`, `kem`, `flan`) chưa có icon riêng trong `dish-icons.ts`, hiện sẽ hiển thị icon dự phòng `🍽️`.

## Việc tiếp theo cho người sau

- Khởi chạy lại `npm run dev` và mở `http://localhost:3000/vi` để xem 27 quán trên bản đồ.
- (Tùy chọn) Bổ sung icon cho các nhóm món mới trong `frontend/src/components/map/dish-icons.ts` và nối nút chọn quán trong khung **Hỏi AI** để bay trực tiếp tới quán trên bản đồ.
