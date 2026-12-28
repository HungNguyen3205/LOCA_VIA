# Nền cỏ và mép bờ khu Như Nguyệt – 3 Tháng 2

Ngày 19/12/2026 · Codex · main · chưa commit

## Mục tiêu

Thay nền vàng bằng cỏ trong toàn bộ vòng đường, bao gồm khu dân cư và dải đất ven sông mà người dùng đã xác nhận. Làm mềm góc và tạo cảm giác có bề dày ở mép đất.

## Đã làm

- Nối 10 đoạn đường OSM theo các nút chung qua đường dẫn cầu, vòng xoay Thuận Phước, 3 Tháng 2, đoạn Đống Đa và Như Nguyệt. Phạm vi trong vòng đường xấp xỉ 43,56 ha. Sau khi loại hồ gần Xuân Diệu, nền liên tục còn 43,19 ha, bao gồm cả đất dưới các đường và nhà để tránh khe màu vàng. [Đường Như Nguyệt](https://www.openstreetmap.org/way/344533399), [đoạn Đống Đa khép ranh](https://www.openstreetmap.org/way/1523588548).
- Nối thêm dải từ Như Nguyệt tới bờ tây sông Hàn. Đoạn lấy từ đường bờ OSM dài khoảng 1,43 km. Bo góc lồi và lõm ở phía đất liền, giữ viền đất mỏng phía nước. Dải đất sau bo khoảng 4,31 ha. Lớp nước của bản đồ nằm trên các lớp dải bờ. Bình đồ này phục vụ minh họa. [Đoạn bờ sông trên OSM](https://www.openstreetmap.org/way/303047261).
- Dùng một nguồn GeoJSON cho nền đất, mặt cỏ, bóng viền và dải bờ. Tạo 60 phần mặt cỏ lùi vào theo mép đường và lối đi, bo góc theo bán kính thiết kế 3,6 m. Nền xanh chạy xuyên suốt giữa các ô. Bóng viền thay đổi nhẹ theo zoom. Tái sử dụng ảnh cỏ 256 × 256 px và các mô hình hiện có.
- Dữ liệu ở `frontend/src/components/map/thuan-phuoc-grass.json` (56.132 byte), cách vẽ ở `thuan-phuoc-landscape.ts`. Góc mới `/vi?preview=nhu-nguyet` trong `MapView.tsx` nhìn về phía nam theo ảnh người dùng. Góc `/vi?preview=thuan-phuoc-houses` vẫn xem được nền cỏ dưới các căn nhà.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Hình học sau khi xuất | Đa giác hợp lệ. Nền chính loại khoảng 3.707 m² mặt nước. Giải mã GLB và kiểm tra toàn bộ mặt bằng của 48 căn nằm trên nền cỏ |
| Kiểm tra các lớp thật trong Chrome | Trong vùng dân cư và phía nam có nền và mặt cỏ. Tại hồ và điểm ngoài sông chỉ có nước. Điểm giữa đường Như Nguyệt và sông có lớp bờ và mặt cỏ |
| Giao diện | Đã đối chiếu góc toàn khu, cận bờ, cận nhà, cùng ảnh khung 390 × 844 và 320 × 658. Ảnh trong `.agents/tmp/thuan-phuoc/nen-dat/` |
| Kiểm thử | TypeScript frontend, 5/5 kiểm thử cột mốc, kiểm tra repo và diff |

## Giới hạn và việc tiếp theo

Cao độ của viền là hiệu ứng khi vẽ, chưa khảo sát địa hình. Lớp GLB vẫn nặng 458.384 byte. Một lượt đo trước lượt tinh chỉnh đường cong bờ cuối, Chrome headless trên máy phát triển đạt khoảng 31 FPS và 942 MiB working set sau tải ở góc toàn khu 1400 × 850. Ở góc cận nhà 320 × 658, DPR 4,5 giả lập, ghi nhận khoảng 17 FPS. Các góc, DPR và số tiến trình Chrome khác nhau. Cần thử trên điện thoại thật trước khi dùng số liệu này cho quyết định mở rộng.
