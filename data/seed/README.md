# Dữ liệu quán (seed)

| File | Nội dung | Lệnh |
|---|---|---|
| `places.json` | **Quán thật**: 8 quán đã xác minh (2026-12-01) + 19 quán `PENDING` chưa xác minh (nhập từ catalog AI cũ, chờ admin kiểm tra) | `npm run db:seed` |
| `landmarks.json` | **Cột mốc bản đồ** (cầu, chùa, chợ…) + mô hình 3D → bảng `landmarks`. Ảnh/GLB nằm ở `frontend/public/landmarks/` (xem README ở đó) | `npm run db:seed` (cùng lúc với quán thật) |
| `demo-places.json` | Quán **demo** (`is_demo = true`) – tên "Demo · …", không có giá/giờ/đánh giá. Chỉ hiện khi dev, **không bao giờ** trả ra ở production | `npm run db:seed -- --demo` |

Chạy lại nhiều lần không tạo trùng (khớp theo tên + địa chỉ, cập nhật các trường còn lại).

Seed **không ghi đè quyết định của admin**: quán đã có nhật ký kiểm duyệt (`moderation_logs`) giữ nguyên trạng thái; quán chưa ai duyệt lấy `status` trong file.

Trường thêm:

- `menu[].kind`: nhóm món `kho` / `nuoc` / `trang_mieng` → cột `menu_items.dish_kind` (AI dùng để lọc).
- `menu[].unverified_price_vnd`: giá chưa có nguồn, **chỉ để tham khảo khi xác minh**, không nạp vào DB (`price_vnd` để `null`).
- Link OSM trong `notes` của 19 quán PENDING chỉ là toạ độ tham khảo, **không** phải nguồn xác minh.

## Quy tắc xác minh (quán thật)

- **Toạ độ:** lấy từ điểm (node) của chính quán trên OpenStreetMap (giấy phép ODbL) – link nằm đầu `sources`.
- **Giá / giờ mở cửa:** chỉ điền khi có nguồn còn hiệu lực (`price_source`, `hours_source`). Nguồn mâu thuẫn hoặc không ghi ngày → để `null` (giao diện hiện "Chưa có thông tin").
- **Không** điền điểm đánh giá / lượt đánh giá – chỉ tính từ feedback đã duyệt trong app (RULE-04).
- `notes`: ghi chú của người xác minh (chỗ chưa chắc chắn), không hiển thị trên app.
- `district`: tên quận **cũ** (trước sắp xếp đơn vị hành chính 01/7/2025) để người dùng dễ nhận biết.

Chỗ còn cần nhóm kiểm tra lại tại chỗ: xem `notes` của từng quán (vd Bé Mặn "Lô 8" hay "Lô 9", Chè Liên số 189 hay 198, Mì Quảng Bà Mua chỉ có nguồn chính chủ).
