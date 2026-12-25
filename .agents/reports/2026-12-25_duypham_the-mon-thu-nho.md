# Thẻ món thu nhỏ ở màn hình đầu

- Ngày 2026-12-25
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Mở trang chính thấy ngay thẻ món ăn và chạm một lần để xem thẻ lớn.

## Đã làm

- `MapView.tsx`, `comic-pilot.ts` và `comic.css` hiển thị ảnh và tên món tại tọa độ quán. Dưới zoom 15,5, chọn quán đại diện cho các thẻ sát nhau theo vị trí trên màn hình.
- Khi đóng thẻ, bản đồ về góc nhìn trước đó nếu người dùng chưa di chuyển bản đồ.
- `page.tsx`, `MapScreen.tsx` và `ComicDishCard.tsx` dùng tạm 8 quán đã xác minh trong seed khi chờ API. Lỗi kết nối có nút thử lại. Thẻ dự phòng được đánh dấu bản xem thử và chỉ đường bằng Google Maps.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome 1344 × 756 và mô phỏng di động 390 × 844 tại /vi | Mỗi màn hình có 4 thẻ nhỏ bấm được ở góc nhìn đầu. Bấm một lần mở Mì Quảng 1A. Đóng thẻ khôi phục đúng zoom và 4 thẻ nhỏ |
| Mô phỏng API riêng trong Chrome | Liên kết lộ trình dùng ID từ API. Tìm kiếm loại quán khỏi kết quả thì thẻ đóng |
| TypeScript frontend, `git diff --check`, `node scripts/check-clean.mjs` | Đạt |
| `node --test frontend/test/*.test.mjs` | 17/17 đạt, có kiểm tra thẻ đại diện ở zoom xa |

## Chưa xong / vấn đề

API cục bộ trả 503. Chưa kiểm tra với PostgreSQL đang hoạt động hoặc trên điện thoại thật.

## Việc tiếp theo cho người sau

Kiểm tra lại chuyển đổi từ seed sang danh sách quán của API khi PostgreSQL hoạt động.
