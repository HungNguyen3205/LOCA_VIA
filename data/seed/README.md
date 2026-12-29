# Dữ liệu quán (seed)

| File | Nội dung | Lệnh |
|---|---|---|
| `places.json` | **Quán thật**: 8 quán đã xác minh (2026-12-01) + 19 quán `PENDING` chưa xác minh (nhập từ catalog AI cũ, chờ admin kiểm tra) | `npm run db:seed` |
| `demo-places.json` | Quán **demo** (`is_demo = true`) dùng cho kiểm thử. API công khai loại các quán này. | `npm run db:seed -- --demo` |

Chạy lại nhiều lần không tạo trùng (khớp theo tên + địa chỉ, cập nhật các trường còn lại).

Trên nhánh Comic, lệnh này chỉ nạp quán và thực đơn. Tọa độ và mô hình công trình vẫn do bản đồ quản lý riêng.

### Chỉ đường cho quán mới

- Ghi `lat` (vĩ độ) và `lng` (kinh độ) dạng số tại lối vào của từng chi nhánh. Giữ đúng tên và địa chỉ để phân biệt các chi nhánh trùng tên.
- Nếu nhập qua `places.json`, chạy `npm run db:seed` khi PostgreSQL/PostGIS đang hoạt động. Hoàn thành bước xác minh và xuất bản quán theo quy trình hiện có.
- Trên trang chính `/vi`, tìm tên quán hoặc món rồi bấm **Chỉ đường**. Mỗi quán công khai có tọa độ hợp lệ dùng chung chức năng tính tuyến. Danh sách được cập nhật khi trở lại tab và mỗi phút khi đang xem bản đồ. Không cần tạo tệp tuyến đường riêng.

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
