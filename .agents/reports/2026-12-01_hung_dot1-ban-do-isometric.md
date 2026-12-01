# Đợt 1 – Bản đồ theo ảnh mẫu (cột mốc, phóng gần, khoảng cách, chi tiết quán)

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Làm theo ảnh mẫu 4 màn của nhóm, phần Đợt 1 (màn 1 + màn 2): bỏ khối 3D loang lổ, có cột mốc isometric đồng đều, phóng gần thấy icon cửa hàng, thẻ quán có khoảng cách/thời gian, trang chi tiết quán.

## Đã làm

- `map-style.ts`: bỏ lớp nhà 3D + ẩn lớp nhà phẳng (dữ liệu OSM Đà Nẵng không đồng đều).
- `landmarks.ts` + lớp cột mốc trong `MapView`: 8 cột mốc (cầu Rồng, cầu sông Hàn, cầu Trần Thị Lý, chợ Hàn, trung tâm Hải Châu, Mỹ Khê, Linh Ứng, Ngũ Hành Sơn), to/nhỏ theo zoom, nhãn hiện khi zoom ≥ 13.5. Toạ độ gần đúng.
- Phóng gần (zoom ≥ 16): marker đổi sang icon cửa hàng (`STORES` trong `dish-icons.ts`), bong bóng món thu nhỏ phía trên.
- Nút "Vị trí của tôi": xin GPS khi bấm, chấm xanh tỏa sóng, báo lỗi khi bị từ chối. Không bay khỏi quán đang xem.
- `lib/geo.ts`: khoảng cách đường chim bay + ước lượng phút xe máy.
- Thẻ quán: bấm vào tên mở trang chi tiết, dòng "x km · khoảng y phút", nút Chỉ đường (chính) + Check-in.
- Trang chi tiết `places/[placeId]` (`PlaceDetailScreen`): ảnh bìa/icon món, nhãn món + quận, địa chỉ, khoảng cách, giá, đánh giá, giờ mở cửa, món đặc trưng, cảm nhận (chưa có → "Chưa có thông tin"), thanh Chỉ đường/Check-in cố định; trạng thái không tìm thấy.
- `components/place/place-bits.tsx`, `components/ui/sprite-image.tsx` (ảnh có emoji dự phòng, dùng chung). `Illustration` dùng lại `SpriteImage`.
- `shared`: thêm `coverPhoto`, `ratingCount` vào `PlaceSummary`. `fetchPlace` chuyển về `lib/api/places.ts`.
- Sửa lỗi phát hiện khi kiểm tra: ảnh trong marker dựa vào sự kiện `error` bị bỏ lỡ (ảnh hỏng vô hình) → đổi sang tải trước; quán chọn bị đẩy dưới thanh chip; nút Check-in tràn trên máy 320px.
- README ảnh: `public/landmarks/`, `public/icons/places/`. Cập nhật `.agents/PROJECT.md`, `STATUS.md`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `tsc` frontend + backend (sau khi build lại `shared`) | ✅ |
| `npm run lint`, `npm run check:clean`, `next build` | ✅ |
| Giả lập iPhone 13 + Galaxy S9+: tổng quan có cột mốc, nút vị trí, chạm marker → thẻ quán (touchstart→click), phóng gần có icon cửa hàng, khoảng cách, trang chi tiết, trang không tìm thấy, không tràn ngang | ✅ |
| Giả lập có file ảnh (Playwright trả PNG cho `mi-quang.png`, `cau-rong.png`) → marker/cột mốc tự đổi từ emoji sang ảnh | ✅ |

## Chưa xong / vấn đề

- Chưa có ảnh thật: cột mốc, icon cửa hàng, icon món đều đang là emoji.
- Toạ độ cột mốc gần đúng, cần nhóm kiểm tra.
- Khoảng cách là đường chim bay; giờ mở cửa / món đặc trưng / cảm nhận chưa có dữ liệu (backend chưa trả).
- Chưa thử trên điện thoại thật.

## Việc tiếp theo cho người sau

- Đợt 2: màn xem lộ trình (OpenRouteService/Valhalla qua backend).
- Backend `GET /api/places/:id` trả `PlaceDetail` (menu, openingHours, photos) để trang chi tiết có dữ liệu.
