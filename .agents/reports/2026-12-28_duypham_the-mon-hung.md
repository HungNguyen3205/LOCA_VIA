# Thẻ món trên bản đồ Comic

- **Ngày** 2026-12-28
- **Người / AI** duypham / Codex
- **Nhánh** `feature/duy`, dữ liệu từ `origin/hung` tại `20abd2d`.

## Mục tiêu

Cho phép tìm và mở từng món của hung trên bản đồ Comic đang có. Giữ nguyên các công trình 3D.

## Đã làm

- `map-menu.ts`, `[locale]/page.tsx`, `MapScreen.tsx` gom 110 mục thực đơn (105 tên) ở 21 quán. Sáu quán còn lại dùng thẻ món đại diện. Khi chạy dev, mở `/vi?preview=menu` để kiểm tra đủ 27 quán. Thẻ xe cá viên chiên Như Nguyệt vẫn độc lập.
- `MapView.tsx`, `ComicDishCard.tsx`, `comic.css`, `MapTopBar.tsx`, `dish-icons.ts`, bản dịch và 9 PNG lấy từ hung. Chạm ghim để xem từng món, lật trang, chọn từ thực đơn, lưu quán. Dùng chung minh họa theo nhóm. Chỉ gọi API chi tiết cho quán thật khi mở thẻ.
- Bản công khai chỉ dùng dữ liệu dự phòng đã xác minh. Bản phát triển có thêm các quán chờ duyệt khi API lỗi hoặc mở bản xem thử. Viền đứt, nhãn chờ duyệt, không có hành động chỉ đường cho các quán này. Bỏ qua trường giá chưa xác minh. Bộ lọc giá áp dụng theo khoảng giá của quán như trước.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| `npm --prefix frontend run lint` | TypeScript đạt |
| `node --test frontend/test/*.test.mjs` | 33/33 đạt, gồm ba bài mới cho dữ liệu, lọc, ảnh và giá |
| Chrome với OpenFreeMap | Tìm không dấu, mở Phở trộn nạm, đổi sang món thứ 24, mở Flan trân châu cốt dừa ở 390 px. Một lần tải nền bị hủy, thử lại HTTP 200. Chủ động chặn nền để thử danh sách dự phòng, đủ 110 mục. |
| Chrome mô phỏng iPhone 13, Galaxy S9+ và 320 × 568 với nền cục bộ | Lật món, chọn từ danh sách, lưu và bỏ lưu, đóng thẻ đạt. Mô phỏng API Bánh xèo Bà Dưỡng để kiểm tra món Bún thịt nướng và giá thiếu. |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

API quán trên máy trả 503 vì database chưa sẵn sàng. Chưa thử với database thật hay điện thoại thật. Không công khai 19 quán chưa duyệt. Chưa có ảnh riêng cho từng biến thể.

## Việc tiếp theo cho người sau

Xác minh quán và thực đơn trước khi xuất bản. Thử lại với API thật, đặc biệt các biến thể món và giá còn thiếu.
