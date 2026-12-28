# Chùa Linh Ứng trên bán đảo Sơn Trà

- Ngày 2026-12-26
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Hiển thị mô hình Chùa Linh Ứng ở Sơn Trà trên bản đồ.

## Đã làm

- `landmarks.ts` cho phép mô hình `linh-ung-son-tra.glb` đã đồng bộ đi qua bộ lọc 3D. Giữ vật liệu, tọa độ và tỉ lệ gốc, tải từ zoom 14. Tệp có 838.576 byte, 28.133 tam giác.
- `landmark-3d-layer.ts` bỏ bóng chung phủ toàn đồi. `comic-pilot.ts` nâng nhãn tên khi phóng gần và ẩn nhãn từ zoom 16.
- `MapView.tsx` và README trong `public/landmarks` thêm góc xem `/vi?preview=linh-ung`.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome 1140 × 740 và mô phỏng 390 × 844 | Một mô hình tại vị trí chùa, kiểm tra góc xem và các mốc zoom |
| `node --test frontend/test/*.test.mjs` | 18/18 đạt, gồm kiểm tra chân công trình bám đồi |
| TypeScript frontend, `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

Địa hình và bố cục trong GLB mang tính minh họa theo tệp gốc. Chưa đo trên điện thoại thật.

## Việc tiếp theo cho người sau

Nếu thay GLB, kiểm tra lại các nhóm `SonTraRelief` và `LinhUngArchitecture` để giữ chuyển động đồng bộ khi zoom.
