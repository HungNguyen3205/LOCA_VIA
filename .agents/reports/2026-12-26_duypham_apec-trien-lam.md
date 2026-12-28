# Công viên APEC và Trung tâm Hội chợ Triển lãm Đà Nẵng

- Ngày 2026-12-26
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Tích hợp hai mẫu GLB người dùng cung cấp trong 3D BUILDING vào bản đồ và giữ đường, vỉa hè hiện có.

## Đã làm

- Đưa bản rút gọn vào `frontend/public/landmarks`. APEC còn 329.772 byte, giữ mái lưới và cầu thang. Trung tâm triển lãm còn 347.456 byte, giữ sảnh, hai cánh, biển tên và cổng vòm. Chỉnh bệ theo khuôn viên, bỏ nền vuông, đường, hồ và cây của bản mẫu. Không sửa tệp nguồn.
- Đặt tâm theo đa giác mái và sảnh trong OpenFreeMap, điều chỉnh góc và tỉ lệ trong `landmarks.ts`. `comic-pilot.ts` dùng chung tọa độ cho nhãn. `MapView.tsx` thêm `/vi?preview=apec` và `/vi?preview=trien-lam`.
- `landmark-3d-layer.ts` tách bóng cổng và sảnh. `urban-buildings.ts` giữ mặt bằng 2D bên dưới hai khối đế do chúng dùng chung đối tượng đa giác với nhà lân cận.
- Ghi thông số trong README mô hình, kiểm tra tệp và nhãn trong `architecture-assets.test.mjs`, `comic-map.test.mjs`.

## Kiểm tra

| Lệnh hoặc cách kiểm tra | Kết quả |
|---|---|
| Chrome 1280 × 790 và 390 × 844 mô phỏng | Đã kiểm tra các góc nghiêng, từ trên xuống và ở xa. Đã căn lại biển hiệu và cổng. Lúc đọc dữ liệu vị trí, mã kiểm tra ban đầu báo `i.toFixed is not a function` do nhiều đa giác gộp chung. Đã tách đúng đa giác cho từng công trình |
| `node --test frontend/test/*.test.mjs` | 23/23 đạt |
| `frontend/node_modules/.bin/tsc.cmd -p frontend/tsconfig.json --noEmit --incremental false` | Đạt |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

Góc quay, độ cao, bệ và vị trí cổng được căn theo hình minh họa và nền bản đồ. Chưa đo thực địa hoặc thử trên điện thoại thật.

## Việc tiếp theo cho người sau

Nếu xuất lại GLB, kiểm tra lại tỉ lệ và giữ hai nút bóng riêng tại trung tâm triển lãm.
