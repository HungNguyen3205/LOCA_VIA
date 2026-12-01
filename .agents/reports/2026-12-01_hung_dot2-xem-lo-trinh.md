# Đợt 2 – Xem lộ trình tới quán

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Làm màn 3 trong ảnh mẫu: vị trí của bạn → quán, chọn xe máy / ô tô / đi bộ, vẽ đường, km + phút, "Bắt đầu đi". Màn 4 (dẫn đường từng bước) giao cho Google Maps (Đợt 3).

## Đã làm

- **Không cần key:** dùng Valhalla (mã nguồn mở, có chế độ xe máy `motor_scooter`), mặc định máy chủ công khai của cộng đồng OSM; đổi bằng `VALHALLA_URL`.
- `shared/src/contracts/routing.ts`: `TravelMode`, `RouteRequest`, `RouteResponse`, `RouteStep`.
- Backend `modules/routing/`: `POST /api/routing/route` (`@Public`), DTO kiểm tra toạ độ + phương tiện, gọi Valhalla (timeout 10 s), giải mã polyline6, cache RAM 10 phút (toạ độ làm tròn), lỗi `NO_ROUTE` (422) / `ROUTING_UNAVAILABLE` (502), không log toạ độ.
- Frontend `components/route/`: `RouteScreen` (thẻ trên: điểm đi → đến + 3 tab phương tiện; thẻ dưới: km · phút · "Đường nhanh nhất", danh sách bước, "Bắt đầu đi", "Chi tiết"; trạng thái đang lấy vị trí / đang tìm đường / bị từ chối quyền / không có đường / lỗi), `RouteMap` (đường xanh viền trắng, chấm vị trí, ghim quán màu món, tự canh khung).
- Trang `places/[placeId]/route`. Nút "Chỉ đường" ở thẻ quán + trang chi tiết mở màn này.
- `lib/directions.ts`: link Google Maps có `travelmode` (xe máy = `two-wheeler`), `origin`, `dir_action=navigate`.
- Bottom nav ẩn ở màn lộ trình. Chuỗi vi/en. `.env.example` (`VALHALLA_URL`), `backend/README.md`, `.agents/PROJECT.md`, `STATUS.md`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Gọi thẳng Valhalla 3 phương tiện | ✅ có đường, hướng dẫn tiếng Việt |
| `POST /api/routing/route`: xe máy, lần 2 (cache 3 ms), đi bộ tiếng Anh, dữ liệu sai (400 kèm lý do) | ✅ |
| `tsc` frontend + backend, `npm run lint`, `npm run check:clean`, `next build` | ✅ |
| Giả lập iPhone 13 + Galaxy S9+: xe máy 1.3 km · 3 phút, đổi sang đi bộ 15 phút, mở 9 bước, link "Bắt đầu đi" đúng, không tràn ngang; từ chối quyền vị trí → thông báo + nút lấy lại | ✅ |

## Chưa xong / vấn đề

- Máy chủ Valhalla công khai chỉ hợp cho dev/thử nghiệm (chính sách dùng hợp lý, không cam kết uptime). Production cần tự cài hoặc thuê.
- **Quyền riêng tư:** vị trí người dùng được backend gửi tới máy chủ chỉ đường bên thứ ba để tính đường – cần ghi vào chính sách quyền riêng tư.
- Chưa giới hạn tần suất gọi API chỉ đường.
- Thời gian đi xe máy do Valhalla ước tính (giao thông thật có thể lâu hơn); chưa thử trên điện thoại thật.

## Việc tiếp theo cho người sau

- Giới hạn tần suất (`@nestjs/throttler`) cho `routing`.
- Chọn phương án Valhalla cho production.
