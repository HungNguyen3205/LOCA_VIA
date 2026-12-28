# Ba công trình từ bộ 3D BUILDING

- Ngày 2026-12-25
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Đưa ba GLB người dùng mới cung cấp vào bản đồ Locavia và giảm chi phí tải trên thiết bị cấu hình thấp.

## Đã làm

| Công trình | Nguồn (byte) | Bản đồ (byte) | Tam giác | Nhóm vẽ theo vật liệu |
|---|---:|---:|---:|---:|
| Trung tâm Hành chính | 4.014.916 | 198.960 | 9.269 | 10 |
| Cung Thể thao Tiên Sơn | 1.164.488 | 180.028 | 7.085 | 14 |
| Cầu Nguyễn Văn Trỗi | 3.102.808 | 614.292 | 32.455 | 8 |

- Tổng giảm 88,0%. Mỗi GLB có một mesh tĩnh, ảnh WebP nhúng tối đa 512 px. Các file gốc nằm trong thư mục Downloads của người dùng.
- `frontend/src/components/map/landmarks.ts` đăng ký tọa độ, tỉ lệ và mức zoom tải. Tâm Tiên Sơn và hướng cầu dựa theo footprint và tim cầu. Tháp Hành chính dùng tâm footprint sẵn có. [Nhà thi đấu](https://www.openstreetmap.org/way/302765735) · [Cầu](https://www.openstreetmap.org/way/160628033).
- `landmark-3d-layer.ts` giữ vật liệu tác giả và chuyển tháp Hành chính từ khối dự phòng sang GLB sau khi tải thành công. Đã chỉnh vỏ viền mực của tháp và bỏ sân trang trí, dữ liệu cảnh thừa của Tiên Sơn.
- Thông số và ba đường dẫn xem thử nằm trong `frontend/public/landmarks/README.md`.

## Kiểm tra

| Lệnh hoặc thao tác | Kết quả |
|---|---|
| TypeScript frontend với `--noEmit --incremental false` | Đạt |
| `node --test frontend/test/*.test.mjs` | 17/17 đạt, gồm kiểm tra dung lượng và cấu trúc GLB |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |
| Chrome trên Windows, Comic, khung nhìn 1400 × 850, DPR 1 | Đã tải và chụp được đủ ba mô hình. Bấm năm lần vào marker cầu Sông Hàn kích hoạt xoay, tự đóng sau bốn giây |
| Xoay camera 24° trong 2,2 giây, điều hướng lần lượt giữa các điểm trong cùng tab | Tháp Hành chính 53,4 FPS / JS heap 40 MiB. Tiên Sơn 56,5 FPS / 41 MiB. Cầu Nguyễn Văn Trỗi 49,5 FPS / 62 MiB |

## Chưa xong / vấn đề

Tỉ lệ là tỉ lệ minh họa dựa trên kích thước mặt bằng. Kết quả hiệu năng là một lượt đo trên Chrome desktop, JS heap chỉ đo phần bộ nhớ JavaScript của tab.

## Việc tiếp theo cho người sau

Dùng ba đường dẫn xem thử để so sánh khi thay asset và đo lại trên điện thoại mục tiêu.
