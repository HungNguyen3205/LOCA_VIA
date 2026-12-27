# Cầu 3D trong địa giới Đà Nẵng cũ

- **Ngày** 27/12/2026
- **Người / AI** Duy Phạm / Codex
- **Nhánh** feature/duy, chưa commit

## Mục tiêu

Bổ sung các cầu giao thông còn thiếu vào bản đồ Comic, giữ nguyên các cầu có GLB riêng và giới hạn trong địa giới Đà Nẵng trước sáp nhập Quảng Nam.

## Đã làm

- `frontend/src/components/map/da-nang-bridges.json` chứa 551 đoạn OSM, gồm 463 đoạn đường bộ, 80 đoạn đi bộ hoặc xe đạp và 8 đoạn đường sắt. Có cầu gồm nhiều đoạn. Dữ liệu 80.001 byte, gzip 18.207 byte. Nguồn và giấy phép ODbL ghi ở `frontend/public/landmarks/README.md`.
- `regional-bridges.ts` và `landmark-3d-layer.ts` dựng theo tuyến, dùng chung vật liệu, một lượt vẽ mỗi đoạn, tối đa ba đoạn mới mỗi khung hình. Mốc xuất hiện từ zoom 14 đến 17 tùy chiều dài. Cầu Vàng có tay đá, Mikazuki có đèn.
- `landmark-labels.ts`, `comic-pilot.ts`, `MapView.tsx` xử lý đường 2D, 12 nhãn Comic và 18 góc xem thử. Không tạo tuyến đường hay ghim DOM mới.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| TypeScript frontend với `--noEmit --incremental false` | ✅ |
| `node --test frontend/test/*.test.mjs` | ✅ 27/27, gồm 4 bài mới trong `regional-bridges.test.mjs` |
| `git diff --check` và `node scripts/check-clean.mjs` | ✅ |
| Soát tọa độ với [ranh giới OSM 1891418](https://www.openstreetmap.org/relation/1891418/history) ngày 01/01/2025 | ✅ 1.529 điểm nằm trong biên, không đoạn nào cắt ranh giới |
| Chrome 1280 × 790 và mô phỏng 390 × 844 | ✅ Đã xem Hòa Xuân, Cầu Đỏ, Cầu Vàng, Nguyễn Tri Phương và Nam Ô. Thu về zoom 12 khôi phục đường phẳng. |

## Chưa xong / vấn đề

Độ phủ phụ thuộc dữ liệu OSM ngày 27/12/2026. Loại cầu giáp ranh có phần vượt địa giới, dự án đang xây và mới đề xuất. Bề rộng, cao độ và chi tiết trang trí mang tính minh họa. Chưa đối chiếu thực địa hoặc đo FPS trên điện thoại thật.

## Việc tiếp theo cho người sau

Thử xoay và thu phóng trên thiết bị yếu ở `/vi?preview=cau-do` và `/vi?preview=cau-nam-o`. Kiểm tra lại các nhánh khi cập nhật nguồn bản đồ.
