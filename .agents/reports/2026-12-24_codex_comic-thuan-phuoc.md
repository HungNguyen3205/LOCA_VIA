# Bản thử Comic Zine tại Thuận Phước

- **Ngày** 2026-12-24
- **Người / AI** Codex
- **Nhánh** `feature/duy`, chưa commit

## Mục tiêu

Thử phong cách truyện tranh theo ảnh người dùng ở khu vực hồ, đường Như Nguyệt và cầu Thuận Phước. Giữ giao diện cũ khi bỏ tham số `theme=comic`.

## Đã làm

- Thêm chế độ xem tại `/vi?theme=comic&preview=thuan-phuoc-urban`. Đổi `preview` thành `thuan-phuoc-bridge` hoặc `thuan-phuoc-houses` để xem cầu hoặc nhà.
- Đổi giao diện tìm kiếm, bộ lọc, la bàn, ghim, điều khiển và thanh dưới trong `frontend/src/app/comic.css`, `MapScreen.tsx`, `MapTopBar.tsx` và `MapView.tsx`. La bàn Comic cập nhật trực tiếp khi xoay để tránh vẽ lại toàn màn hình React.
- Tô nền giấy, cây cỏ, đường, sóng và nhãn trong `comic-theme.ts`. Nền dùng chung toàn bản đồ khi bật Comic. Chi tiết riêng tập trung tại Thuận Phước.
- Thêm nét mực cho nhà và cây, mặt kính cùng chữ LOCAVIA trên tháp cạnh hồ, vật liệu màu cho cầu trong `comic-3d.ts`, `landmark-3d-layer.ts` và `urban-buildings.ts`. Không sửa hình học cầu, tệp GLB, đường hay vị trí công trình.
- Auto Lite đo khi camera di chuyển trong 2 giây. Nếu dưới 30 FPS, hạ tỉ lệ điểm ảnh bản đồ về 1 trên màn hình mật độ cao và tắt chuyển động chuyển tiếp của ghim.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `frontend/node_modules/.bin/tsc.cmd -p frontend/tsconfig.json --noEmit --incremental false` | Đạt sau khi sửa kiểu bộ lọc MapLibre TS2322 và TS2345 |
| `node --test frontend/test/*.test.mjs` | Đạt 9/9, gồm 3 bài mới về Auto Lite, đường viền nhà và phạm vi đổi màu cầu. Node cảnh báo MODULE_TYPELESS_PACKAGE_JSON |
| `node scripts/check-clean.mjs`, `git diff --check` | Đạt |
| Chrome ẩn, dev server, camera xoay 65° trong 3 giây | 1360 × 768, 53,3 và 53,6 FPS sau khi tách cập nhật la bàn. Chrome khoảng 1073 MiB, JS heap 30 MiB. Bản cũ cùng góc đo một lượt 27,7 FPS, 1071 MiB |
| Chrome giả lập 390 × 844, DPR thiết bị 2, bản đồ 1,5 | 59,1 FPS, lượt quay về có thanh 360° đạt 49,2 FPS. Số chỉ hướng thay đổi từ 70° về 5°. Chrome khoảng 1187 MiB, JS heap 39 MiB |
| Chrome giảm tốc CPU 4 lần, 1360 × 768, DPR 1,5 | Chưa đạt mục tiêu 50 FPS. Auto Lite bật và hạ DPR bản đồ về 1. Hai lượt 7,7 và 6,6 FPS |
| API `/api/places` | HTTP 503 DATABASE_UNAVAILABLE |

Số RAM là tổng working set các tiến trình của phiên Chrome thử riêng. Thời gian đo ngắn, không đại diện thiết bị thật. Ảnh kiểm tra nằm tại `.agents/tmp/thuan-phuoc/comic/final-*.jpg`, đã loại khỏi Git.

## Chưa xong / vấn đề

- Chưa xác minh ghim và thẻ chọn quán với dữ liệu thật do lỗi API. Giữ hình món có sẵn, không thêm quán minh họa.
- Chưa thử trên điện thoại thật. Chưa đo số lượt vẽ GPU. Chưa chạy build production.

## Việc tiếp theo cho người sau

- Kiểm tra lại quán khi có PostGIS và dữ liệu xác minh. Đo trên điện thoại thật và phân tích chi phí vẽ khi CPU yếu trước khi mở rộng.
