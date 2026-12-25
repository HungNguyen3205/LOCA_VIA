# Gỡ cao ốc tự dựng khỏi bản đồ

- Ngày 2026-12-25
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Gỡ các khối nhà cao tầng tự tạo như VietinBank trên đường Trần Quốc Toản.

## Đã làm

- `landmark-3d-layer.ts` bỏ khởi tạo nhóm bảy tháp trung tâm, gồm khối dự phòng của tháp Hành chính, và Blooming Tower ở Thuận Phước. Thư viện dựng tháp cũ vẫn có trong mã nguồn để bảo toàn công việc trước đó.
- `urban-buildings.ts` dùng mặt bằng 2D cho các nhà từ 24 m trở lên trong cả Comic và Classic. Bỏ bảng màu khối cao tầng, điểm tương tác Novotel và Blooming cùng chuỗi dịch tương ứng.
- Giữ mô hình GLB, gồm tháp Hành chính và cụm ba văn phòng Thuận Phước.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome ở đường Trần Quốc Toản, Thuận Phước và tháp Hành chính | Không còn lớp đùn khối đang hiển thị. Ảnh kiểm tra cho thấy mặt bằng VietinBank, ba văn phòng và tháp GLB đúng vị trí |
| TypeScript frontend, `git diff --check`, `node scripts/check-clean.mjs` | Đạt |
| `node --test frontend/test/*.test.mjs` | 17/17 đạt. Đã kiểm tra hai điểm tương tác cũ bị loại |

## Chưa xong / vấn đề

Kiểm tra trực quan dùng Chrome desktop với giao diện Comic.

## Việc tiếp theo cho người sau

Nếu bổ sung công trình 3D, đăng ký file GLB trong `landmarks.ts`.
