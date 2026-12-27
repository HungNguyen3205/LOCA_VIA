# Bàn ghế và thẻ Cá viên chiên Như Nguyệt

- Ngày 2026-12-26
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Mỗi xe có một bộ bàn ghế. Chạm một ghim món ăn để xem thông tin của cả dãy xe.

## Đã làm

- `nhu-nguyet-carts.glb` dùng cùng phép biến đổi cho 10 xe và 10 bộ bàn ghế. Mỗi bộ gồm một bàn và hai ghế. Tổng cộng 134.476 byte, 32.320 tam giác khi hiển thị đủ, 7 nhóm vẽ và một nhóm bóng.
- `comic-pilot.ts`, `MapScreen.tsx` và `MapView.tsx` dùng chung tọa độ cho thẻ và dãy xe. Thẻ cục bộ tham gia tìm kiếm, bỏ nhãn địa danh cũ.
- `ComicDishCard.tsx`, `comic.css`, `dish-icons.ts`, bản dịch Việt và Anh cùng hình WebP 400 × 400 (52.270 byte) cho thẻ thu nhỏ và thẻ mở rộng. Chọn thẻ để xem dãy xe, lưu trên thiết bị hoặc mở Google Maps.
- Cập nhật README mô hình và kiểm thử `thuan-phuoc-urban.test.mjs`.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome 1280 × 790 và mô phỏng 390 × 844 | Mở, lưu, bỏ lưu, đóng và trở lại góc xem ban đầu. Kiểm tra đích liên kết chỉ đường |
| Tìm kiếm và giá | Lần đầu mã kiểm tra không tìm được nút theo chữ. Đổi sang chọn nút theo cấu trúc bộ lọc. Tìm không dấu ra một ghim, lọc theo giá ẩn ghim, bỏ lọc hiện lại, chọn từ zoom 15,2 mở thẻ ở 19,6 |
| `node --test frontend/test/*.test.mjs` | 20/20 đạt |
| TypeScript frontend, `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

Thẻ minh họa theo vị trí người dùng cung cấp. Không thêm quán vào cơ sở dữ liệu. Chưa xác nhận giá, giờ cụ thể hay đánh giá. Chưa kiểm tra trên điện thoại thật hoặc đi theo tuyến đường.

## Việc tiếp theo cho người sau

Khi có dữ liệu quán được xác minh, thay bản xem thử bằng bản ghi thật để tránh hai ghim cùng vị trí.
