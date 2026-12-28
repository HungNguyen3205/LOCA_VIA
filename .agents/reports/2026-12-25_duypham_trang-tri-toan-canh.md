# Trang trí góc toàn cảnh Sông Hàn

- Ngày 2026-12-25
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Thêm vài chi tiết vui mắt trên nền Comic khi nhìn từ xa và trả lại khoảng trống khi người dùng phóng gần.

## Đã làm

- `comic-overview.ts` vẽ bốn hình 2D một lần khi khởi tạo bản đồ. Một lớp ký hiệu dùng lại các hình này cho hai mẩu giấy có nội dung tiếng Việt hoặc tiếng Anh, hai vịt vàng và hai thuyền.
- `MapView.tsx` chỉ bật lớp này ở giao diện Comic. Số hình tăng từ ba lên năm rồi sáu ở các mốc zoom 11,8, 13 và 14. Các hình mờ dần từ zoom 14,7 và ẩn ở 15,5.
- `comic-map.test.mjs` kiểm tra số lượng, đăng ký hình và mốc ẩn lớp trang trí.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome 1344 × 756 và mô phỏng 390 × 844 | Kiểm tra vị trí trên hai bờ và giữa các cầu, mở thẻ Mì Quảng 1A từ ảnh thu nhỏ. Lớp trang trí ẩn ở zoom 15,5 |
| `node --test frontend/test/*.test.mjs` | 17/17 đạt |
| TypeScript frontend, `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

Chrome dùng dữ liệu quán dự phòng khi dịch vụ chưa kết nối. Chưa thử trên thiết bị di động thật.

## Việc tiếp theo cho người sau

Khi thêm quán gần sông, kiểm tra lại khoảng cách tới các thẻ món ở góc nhìn mặc định.
