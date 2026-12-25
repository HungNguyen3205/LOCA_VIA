# Kiến trúc Chợ Hàn, Chợ Cồn và biểu tượng cầu

- Ngày 2026-12-25
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Giữ kiến trúc hai chợ, sửa chữ nhấp nhô trên mặt tiền Chợ Cồn và gỡ hình cầu thu nhỏ che nhãn.

## Đã làm

- Dùng hai mô hình từ thư mục 3D BUILDING của người dùng. Gộp hình học tĩnh, nén ảnh WebP, bỏ cây, xe, dù, quầy rời, băng quảng cáo và đường giả. Giữ độ cong mặt biển Chợ Cồn, đặt đỉnh thành hai hàng ngang, điều chỉnh UV để chữ cân đối.
- Trong `frontend/public/landmarks`, Chợ Hàn còn 105.044 byte và 1.816 tam giác, Chợ Cồn còn 175.040 byte và 4.488 tam giác. Tổng ban đầu 1.618.952 byte. README cùng thư mục ghi thông số và nguồn tọa độ OpenStreetMap.
- `landmarks.ts`, `MapView.tsx`, `comic-pilot.ts`, `comic-fx.ts` đồng bộ vị trí, tải GLB từ zoom 15 và nhường chỗ cho biển hiệu khi nhìn gần. Không tạo ảnh dự phòng trên cầu, giữ nguyên GLB và tương tác cầu.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome trên máy tính | Kiểm tra từ trên xuống và sát biển chợ. Hai GLB hiện trong bản đồ. Không còn phần tử ảnh nổi trên sáu cầu ngay cả khi đang tải |
| `node --test frontend/test/*.test.mjs` | 18/18 đạt, gồm kiểm tra hai mép ngang của biển và giới hạn dung lượng |
| TypeScript frontend, `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

Kích thước minh họa căn theo ô đất bản đồ. Chrome dùng dữ liệu quán dự phòng khi backend chưa kết nối. Chưa thử trên điện thoại thật.

## Việc tiếp theo cho người sau

Khi thay tệp GLB kiểm tra hai góc `/vi?preview=cho-han` và `/vi?preview=cho-con` để tránh phục hồi các chi tiết phụ và mặt biển bị méo.
