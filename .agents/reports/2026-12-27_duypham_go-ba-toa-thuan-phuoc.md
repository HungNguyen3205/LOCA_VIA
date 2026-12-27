# Gỡ ba tòa văn phòng gần Hồ Điều Hòa

- **Ngày** 27/12/2026
- **Người / AI** Duy Phạm / Codex
- **Nhánh** feature/duy, chưa commit

## Mục tiêu

Gỡ cụm nhà vàng, đỏ, xanh giữa Hồ Điều Hòa và đường Như Nguyệt. Giữ nguyên các công trình khác.

## Đã làm

- Bỏ cụm văn phòng khỏi danh sách tải 3D trong `MapView.tsx`. Giữ phạm vi công viên độc lập trong `thuan-phuoc-landscape.ts`.
- Gỡ phần tạo bóng riêng, màu mặt đứng và biển trang trí của cụm trong `landmark-3d-layer.ts`, `comic-3d.ts` và `comic-towers.ts`.
- Cập nhật `frontend/public/landmarks/README.md`, `comic-map.test.mjs` và `thuan-phuoc-urban.test.mjs`. Chuyển kiểm tra độ cao bóng sang cụm xe Như Nguyệt đang dùng.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Chrome `/vi?preview=thuan-phuoc` | ✅ Không có yêu cầu tải GLB văn phòng trên máy tính và khung điện thoại giả lập ở các mức zoom 15,65, 16 và 17,3. Ảnh chụp không còn nhà, biển hoặc bóng. Cầu Thuận Phước trả HTTP 200 |
| `tsc -p frontend/tsconfig.json --noEmit --incremental false` | ✅ |
| `node --test frontend/test/*.test.mjs` | ✅ 28/28 |
| `git diff --check`, `node scripts/check-clean.mjs` | ✅ |

## Chưa xong / vấn đề

Chưa thử trên điện thoại thật. Tệp gốc `thuan-phuoc-offices.glb` vẫn lưu trong dự án.

## Việc tiếp theo cho người sau

Khi kiểm tra Thuận Phước trên điện thoại thật, xem lại ô đất bên hồ ở cả góc nghiêng và góc thẳng đứng.
