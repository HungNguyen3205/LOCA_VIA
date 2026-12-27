# Quán bún nhà Dev ở góc Cao Sơn Pháo – Hòa An 3

- **Ngày** 27/12/2026
- **Người / AI** Duy Phạm / Codex
- **Nhánh** feature/duy, chưa commit

## Mục tiêu

Đặt mô hình 35 Cao Sơn Pháo lên bản đồ, chỉnh lại ba mẹ chủ quán, nới cổng vàng và làm cửa xếp mở vào trong.

## Đã làm

- Chuyển GLB gốc trong bộ 3D BUILDING thành `frontend/public/landmarks/quan-bun-nha-dev.glb`. Giữ nhà kho, quán, xe bún, cây sứ và khách. Bỏ đường và vỉa hè dựng sẵn, làm lại mái, tủ bún, bàn ghế, cổng mở bốn cánh và hàng rào nối tiếp tường bên phải.
- Giữ trang phục và kiểu tóc gốc của ba mẹ. Chỉnh mắt, nét cười, tư thế cầm vá và đỡ khay hai tô. Gộp vật liệu và nén tọa độ còn 541.112 byte so với 1.252.012 byte gốc, 25.216 tam giác, 7 nhóm vật liệu.
- Thêm vị trí, nhãn, góc xem và phạm vi tải riêng trong `frontend/src/components/map/architecture-sites.ts`. Xe bún quay ra Hòa An 3, cổng quay ra Cao Sơn Pháo. Ghi cách căn và nguồn trong `frontend/public/landmarks/README.md`.
- Thêm kiểm tra hình học và hướng quán vào `frontend/test/architecture-sites.test.mjs`. Lưu riêng GLB và trang xem 3D ngoại tuyến `quan-bun-nha-dev-locavia.html` cạnh file gốc, ngoài repo.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| Chrome tại `/vi?preview=quan-bun-nha-dev` | ✅ GLB trả HTTP 200 ở 1280 × 790 và 390 × 844 giả lập. Đã xem cả hai mặt đường, góc từ trên cao và nhãn khi thu nhỏ |
| Kiểm tra mạng ở vị trí quán | ✅ Chưa tải ở zoom 16,4, tải một lần ở 16,6 và dùng lại ở 17,5 |
| Mở file HTML ngoại tuyến trong Chrome | ✅ Xem cả 5 góc, gồm cận cảnh mẹ múc bún và ba bưng khay |
| `tsc -p frontend/tsconfig.json --noEmit --incremental false` | ✅ |
| `node --test frontend/test/*.test.mjs` | ✅ 29/29 |
| `git diff --check` và `node scripts/check-clean.mjs` | ✅ |

## Chưa xong / vấn đề

Google Street View không có ảnh tại điểm giao. Vị trí trên lô đất và kích thước cổng là ước tính theo [ngã ba OSM](https://www.openstreetmap.org/node/1334208579), [ảnh vệ tinh](https://www.google.com/maps/@16.0580766,108.1764603,122m/data=!3m1!1e3) và mô hình người dùng cung cấp. Chưa thử trên điện thoại thật.

## Việc tiếp theo cho người sau

Nếu có ảnh mặt tiền thực tế, so lại khoảng lùi, bề rộng cổng và vị trí cây sứ. Khi thay GLB, kiểm tra hai góc đường và lối giữa cổng.
