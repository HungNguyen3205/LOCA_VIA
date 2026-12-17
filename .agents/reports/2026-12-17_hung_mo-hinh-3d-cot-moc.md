# Mô hình 3D (GLB) cho cột mốc trên bản đồ

- **Ngày:** 2026-12-17
- **Người / AI:** Hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Đưa các file GLB của nhóm thiết kế (Drive, thư mục cột mốc) vào dự án và đặt đúng chỗ trên bản đồ.

## Đã làm

- Đưa 4 mô hình dùng cho bản đồ vào `frontend/public/landmarks/`:
  - `cau-rong.glb` (v2);
  - `cau-song-han.glb`;
  - `cau-thuan-phuoc.glb`;
  - `linh-ung-son-tra.glb` (v2, có địa hình).
- Mỗi file dưới 1 MB. Các bản chi tiết 5–12 MB vẫn để trên Drive.
- Thêm `frontend/src/components/map/landmark-3d-layer.ts`:
  - Lớp custom của MapLibre vẽ GLB theo tỉ lệ thật bằng `getMatrixForModel`.
  - three.js được import động, nên trang bản đồ chỉ tăng 0,7 KB.
  - Chỉ vẽ khi zoom ≥ `minZoom`.
  - Tải lỗi thì giữ ảnh SVG.
- `landmarks.ts`:
  - Thêm trường `model3d` (url, toạ độ, góc xoay, minZoom) theo các file `*-locavia.json`.
  - Thêm cột mốc mới Cầu Thuận Phước.
- `MapView.tsx` và `globals.css`: mô hình tải xong thì ẩn ảnh SVG, chỉ giữ nhãn. Có thêm móc `window.__locaviaMap`, chỉ bật ở môi trường dev, để kiểm thử giao diện.
- Cầu Thuận Phước: JSON gốc ghi xoay 0°, khi đặt lên bản đồ bị lệch khỏi đường thật. Đã đo hướng tuyến "Cầu Thuận Phước" trên bản đồ nền và sửa thành **27,7°**. Tâm mô hình giữ nguyên (chỉ lệch 6 m).
- Cài `three` và `@types/three`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint --prefix frontend` | ✅ |
| `next build` | ✅; `/[locale]` 504 → 505 KB |
| Playwright: chụp 4 cột mốc ở zoom 15–16 và ảnh tổng quan | ✅ 4/4 mô hình tải xong. Cầu Rồng và cầu sông Hàn khớp đường thật. Thuận Phước khớp sau khi sửa góc. Linh Ứng nằm đúng trên Sơn Trà |

## Chưa xong / vấn đề

- Mô hình Thuận Phước có đoạn dẫn phía Tây đi thẳng ra mặt nước, trong khi đường thật rẽ về phía Nam. Nhóm thiết kế cần sửa trong mô hình.
- JSON của cả 4 mô hình ghi `mapAlignmentVerified: false`. Cần nhóm thiết kế nhìn lại trên bản đồ.
- Chưa thử trên điện thoại yếu. Nếu giật thì có thể nâng `minZoom` hoặc giảm số tam giác.

## Việc tiếp theo cho người sau

- Thêm mô hình mới: đặt file GLB (< 1 MB, 1 đơn vị = 1 m, trục Y lên) vào `public/landmarks/` và thêm `model3d` cho cột mốc trong `landmarks.ts`.
