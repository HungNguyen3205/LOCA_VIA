# Gỡ biển ở trục Vòng quay Mặt Trời

- **Ngày** 27/12/2026
- **Người / AI** Duy Phạm / Codex
- **Nhánh** feature/duy, chưa commit

## Mục tiêu

Gỡ biển Sun World ở hai mặt vòng quay Đà Nẵng Downtown trong bộ 3D BUILDING.

## Đã làm

- Xuất `da-nang-downtown-khong-bien.glb` cạnh tệp gốc trong Downloads/3D BUILDING/Danang Dowtown. Gỡ hai mặt biển, vật liệu và ảnh chữ. Giữ cảnh quan gốc và cấu trúc 64 cabin.
- Bản dùng cho bản đồ `frontend/public/landmarks/da-nang-downtown.glb` chỉ giữ vòng quay và nhà ga. Dùng một lưới cho 64 cabin. Không đặt nhãn nổi lên trục.
- Gắn vào [điểm OSM của vòng quay](https://www.openstreetmap.org/node/12319954780) trong `architecture-sites.ts`. Ghi thông số ở README mô hình, bổ sung kiểm tra trong `architecture-sites.test.mjs`.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| Soát bản đầy đủ | ✅ Giữ nguyên dữ liệu nhị phân của 957 vùng đệm còn dùng và ma trận của 714 nút. Tệp gốc không thay đổi |
| Chrome tại `/vi?preview=da-nang-downtown` | ✅ GLB trả HTTP 200, kiểm tra mặt trước và sau |
| TypeScript frontend với `--noEmit --incremental false` | ✅ |
| `node --test frontend/test/*.test.mjs` | ✅ 29/29 |
| `git diff --check`, `node scripts/check-clean.mjs` | ✅ |

## Chưa xong / vấn đề

Chưa thử trên điện thoại thật. Tệp HTML xuất mô hình gốc vẫn giữ cấu hình biển của tác giả.

## Việc tiếp theo cho người sau

Nếu xuất lại từ HTML gốc, loại cả hai nút `Bien_Sun_World_Truoc` và `Bien_Sun_World_Sau` trước khi đóng gói.
