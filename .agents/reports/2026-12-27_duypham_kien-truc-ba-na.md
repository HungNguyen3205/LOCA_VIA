# Kiến trúc 3D Đà Nẵng và Cầu Vàng

- **Ngày** 27/12/2026
- **Người / AI** Duy Phạm / Codex
- **Nhánh** feature/duy, chưa commit

## Mục tiêu

Đưa các mẫu mới trong 3D BUILDING lên bản đồ. Tại Bà Nà chỉ dùng kiến trúc, giữ một Cầu Vàng dựng theo đường tâm sẵn có.

## Đã làm

- Tách 9 mẫu trong Downloads/3D BUILDING thành 17 GLB độc lập ở `frontend/public/landmarks`. Tổng dung lượng 16.527.864 → 3.082.344 byte, 124.180 tam giác trên tất cả các tệp. Tệp gốc được giữ nguyên. Thông số và link xem thử trong README thư mục.
- Bà Nà có Làng Pháp, Lâu đài Mặt Trăng, vòm và hành lang Nhật Thực, chính điện Linh Ứng. Loại toàn bộ nhóm cầu và tay đá, địa hình, cáp treo, mây, hồ, tượng và cây từ GLB. Trong `regional-bridges.ts` tinh chỉnh bàn tay, lan can, ván gỗ và hoa trên chính cầu cũ.
- `architecture-sites.ts` và `landmarks.ts` đăng ký các điểm neo. Ngũ Hành Sơn có 5 khối tách rời. Tượng cá và Cầu Tình Yêu khớp theo bến. Thêm Bảo tàng Đà Nẵng, Thành Điện Hải, Nhà hát Trưng Vương, Nhà thờ Con Gà, Hải đăng Tiên Sa và nhà ga T2.
- `MapView.tsx`, `comic-pilot.ts`, `comic-fx.ts`, `landmark-3d-layer.ts`, `urban-buildings.ts` xử lý góc xem, nhãn theo zoom, bóng và mặt bằng. Dùng lại lớp Three.js tải theo góc nhìn và lớp nhãn Comic.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| TypeScript frontend `--noEmit --incremental false` | ✅ |
| `node --test frontend/test/*.test.mjs` | ✅ 29/29, gồm 2 bài mới trong `architecture-sites.test.mjs` |
| `git diff --check`, `node scripts/check-clean.mjs` | ✅ |
| Chrome 1280 × 790 và 390 × 844 | ✅ Đã xem vị trí từng nhóm, điều chỉnh chỗ vướng đường ở Kim Sơn và bóng dưới bến. Lần mở ban đầu hết thời gian chờ bản đồ, chạy lại thành công. |

## Chưa xong / vấn đề

Dựa vào tọa độ và hình bao [OpenStreetMap](https://www.openstreetmap.org/copyright), tỉ lệ và góc xoay có tinh chỉnh để dễ nhận ra ở góc nhìn nghiêng. Chưa đối chiếu thực địa, chưa đo tốc độ khung hình trên điện thoại thật.

## Việc tiếp theo cho người sau

Thử `/vi?preview=ba-na-hills`, `/vi?preview=cau-vang` và `/vi?preview=cau-tinh-yeu` trên máy yếu. Giữ Cầu Vàng tách khỏi các lần xuất GLB Bà Nà tiếp theo.
