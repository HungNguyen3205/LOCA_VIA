# Cầu Tiên Sơn trên bản đồ Locavia

- Ngày 2026-12-26
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Dựng mô hình riêng cho cầu Tiên Sơn, lắp vào đúng hai đầu đường, giữ nguyên Cung Thể thao Tiên Sơn và các cầu khác.

## Đã làm

- Dựng `frontend/public/landmarks/cau-tien-son.glb` với mặt đường phân làn, dải giữa, đèn đôi, lan can, dầm và trụ. Mô hình dùng một lưới 9.244 tam giác, một vật liệu, 192.532 byte. Nguồn tham khảo và cách căn chỉnh ghi trong README cạnh tệp.
- `landmarks.ts`, `comic-pilot.ts` và `MapView.tsx` dùng tâm hai chiều đường ở 108.23568061, 16.03537344 và đường dẫn `/vi?preview=cau-tien-son`.
- `landmark-labels.ts` giữ đường mặc định đến khi mô hình tải thành công và chỉ ẩn phần mặt đường trùng với mô hình trong vùng cầu.
- Thêm kiểm thử hình học, bộ lọc và tên gọi trong `landmark-grounding.test.mjs` và `comic-map.test.mjs`.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome 1280 × 790 | Lần đầu thấy đường 2D trùng dưới cầu. Sau khi sửa, kiểm tra từ trên, bên hông và hướng ngược. Chặn riêng GLB cho thấy đường mặc định vẫn hiển thị, mở chặn và tải lại thì đường trùng được ẩn. |
| Chrome mô phỏng 390 × 844 | Lượt đầu gặp `SyntaxError: Invalid or unexpected token` khi mở trang. Chạy lại thành công, zoom 13 có đường phẳng, 16,9 và 18,4 có mô hình, GLB chỉ tải một lần |
| `node --test frontend/test/*.test.mjs` | 22/22 đạt |
| `frontend/node_modules/.bin/tsc.cmd -p frontend/tsconfig.json --noEmit --incremental false` | Ban đầu TS2345 do bộ lọc MapLibre có thể trả void. Đã đưa giá trị trống về null, chạy lại đạt |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

Mô hình minh họa, bố trí trụ và cao độ dựa trên ảnh. Chưa kiểm tra trên điện thoại thật.

## Việc tiếp theo cho người sau

Nếu nguồn bản đồ đổi, kiểm tra lại hai đầu đoạn đường và các thuộc tính dùng để ẩn lớp đường phẳng.
