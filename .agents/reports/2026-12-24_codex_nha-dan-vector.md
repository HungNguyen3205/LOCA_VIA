# Giao diện Comic Zine và nhà dân vector tại Thuận Phước

- Ngày 2026-12-24
- Người thực hiện Codex
- Nhánh `feature/duy`, thay đổi tại máy

## Mục tiêu

Áp dụng bảng màu và kiểu điều khiển Comic Zine, chuyển nhà nhỏ sang mặt bằng vector, giảm tải cảnh 3D và kiểm tra luồng tìm kiếm, lọc món.

## Đã làm

- Chọn Comic làm mặc định, mở giao diện tông cũ bằng `?theme=classic`. Áp dụng Be Vietnam Pro 800 có sẵn, token và kiểu nhấn nút qua `comicTheme.ts`, `comic-tokens.css` và `comic.css`.
- `urban-buildings.ts` phân loại tại 24 m. Ba lớp bóng, màu và viền áp dụng cho nhà thấp tầng của nguồn vector building và nguồn bổ sung. Phục hồi 48 footprint Overture theo ID gốc. Tổng nguồn bổ sung 696 đối tượng.
- GLB văn phòng riêng 70.708 byte, trước đây tệp cảnh chung 199.316 byte. Ba khối dùng chung lưới hình học. Three.js chỉ nhận dữ liệu cầu, văn phòng và bệnh viện có vị trí. Tài sản bệnh viện hiện thiếu tọa độ. Cây và nhà dân trong tệp cũ không còn được tải.
- Cập nhật lớp đường, bờ nước, màu và pattern SVG công viên 16 × 16. Nền xanh và chấm bi được vẽ cùng một lượt trên mỗi lớp công viên.

## Kiểm tra

| Phép thử | Kết quả |
|---|---|
| TypeScript frontend với `--noEmit --incremental false` | Đạt |
| `node --test frontend/test/*.test.mjs` | 8/8. Bài kiểm thử GLB xác nhận đúng ba khối dùng chung một geometry |
| Bốn phép thử `matchesFilter` | Khớp tên và quận khi bỏ dấu, kết hợp loại món và giá, loại giá thiếu hoặc sai khoảng |
| Chrome qua DevTools Protocol | Nhập “mì quảng”, chọn Mì Quảng và Dưới 30k. Hai lựa chọn và nội dung nhập đều được ghi nhận. API dữ liệu quán hiện trả HTTP 503 |
| Camera khu đô thị | Tile tải xong, các lớp mặt bằng có đối tượng. Chỉ ghi nhận yêu cầu GLB cầu Thuận Phước và văn phòng. Kiểm tra hình ảnh tổng thể, cầu, khu dân cư và giao diện hẹp |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

### Hiệu năng

Chrome ẩn trên máy phát triển, xoay 65° trong 3 giây. Các phiên chạy tuần tự. RAM là tổng working set của các tiến trình Chrome.

| Khung nhìn | FPS | RAM Chrome |
|---|---:|---:|
| Desktop 1360 × 768 | 48,2 và 49,4 | 1.144 MiB |
| Giả lập 390 × 844 | 37,3 và 36,8 | 1.121 MiB |
| Giả lập 320 × 740 | 53,0 | 1.089 MiB |
| Desktop, CPU giảm tốc 4 lần | 6,4 và 7,0 | 1.088 MiB |

Auto Lite chuyển DPR về 1 ở phép thử CPU chậm. Trong lượt có CPU profiler, mẫu tổng quát của trình duyệt chiếm phần lớn. Những mẫu định danh được gồm MapLibre, lệnh WebGL và cập nhật ma trận. Phép đo này chưa xác định riêng chi phí GPU.

## Chưa xong / vấn đề

Cấu hình CPU giả lập yếu chưa đạt 50 FPS. Chưa thử điện thoại thật hoặc bản build production. Kiểm thử danh sách quán thực tế đang phụ thuộc API.

## Việc tiếp theo cho người sau

Đo lại trên thiết bị thật với bản production và kiểm tra thẻ quán khi database hoạt động.
