# Chỉ đường theo món và bỏ số thứ tự trên thẻ Comic

- **Ngày** 2026-12-29
- **Người / AI** duypham / Codex
- **Nhánh** `feature/duy`

## Mục tiêu

Mở chỉ đường từ nhiều món trên bản đồ và bỏ số đếm trên ghim, thẻ và thực đơn.

## Đã làm

- `ComicDishCard.tsx`, `MapView.tsx` và `MapScreen.tsx` duy trì nút Chỉ đường khi người dùng mở thực đơn, bỏ số lượng trên ghim và chỉ số món trong danh sách, khôi phục đúng món khi quay về thẻ.
- `RouteScreen.tsx` và `NavigationScreen.tsx` hiển thị tên món đã chọn khi xem tuyến và nhãn vị trí tham khảo cho các điểm chờ duyệt. Cập nhật `comic.css`, `comic-route.css` và thông điệp tiếng Việt, tiếng Anh.
- `place-directory.ts` cho phép chỉ đường đến ghim mẫu chờ duyệt có tọa độ hợp lệ trong bản xem thử. Giữ nguyên kiểm tra công khai, trạng thái duyệt và bộ lọc quán thật.
- Bản thử tĩnh trên điện thoại dùng 84 tệp tuyến từ Chợ Cồn tới 27 quán và điểm xe cá viên chiên Như Nguyệt, mỗi điểm ba phương tiện. Không lưu tệp tuyến hoặc khóa truy cập vào Git.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | 41/41 đạt, bao gồm kiểm tra 110 mục thực đơn và các ghim mẫu |
| `npm.cmd --prefix frontend run lint`, `next build` trong thư mục tạm cho điện thoại | Đạt |
| Chrome 390 × 844 trên máy | Chọn phở tái, bò nướng lá lốt, chè Thái không sầu và bánh mì ốp la chảo, kiểm tra đích đến, thực đơn không đánh số và quay về món đã chọn |
| Bản HTTPS trong Chrome | Đã thử Phở Hưng, Chè Liên và Cao lầu Lý, chuyển cả ba phương tiện và kết thúc mô phỏng. 0 lần gọi GPS, 0 POST |
| Kiểm tra trực tiếp máy chủ tĩnh | 84/84 tuyến hợp lệ, từ chối POST và yêu cầu thiếu khóa |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

- 19 điểm trong bộ mẫu vẫn chờ xác minh và có nhãn vị trí tham khảo. Chưa thử ngoài thực địa. Link HTTPS là bản tạm, không dùng định vị thật trên điện thoại.

## Việc tiếp theo cho người sau

- Kiểm tra lối vào và xác minh tọa độ của từng quán trước khi xuất bản công khai.
