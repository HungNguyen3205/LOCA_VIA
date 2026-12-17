# Tối ưu và gắn 11 icon món ăn 3D mới lên bản đồ

- **Ngày:** 2026-12-16
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Xử lý tách nền trắng, tối ưu kích thước cho 11 file PNG món ăn mới và đăng ký vào `dish-icons.ts` để hiển thị trên marker bản đồ, thanh lọc món và form Nhập dữ liệu admin.

## Đã làm

- Tách nền trắng (edge flood-fill giữ nguyên chi tiết màu trắng bên trong món ăn), căn giữa và thu gọn 11 file PNG từ `2048×2048` (~4 MB/ảnh) xuống `256×256` RGBA PNG (~83–107 KB/ảnh) – `frontend/public/icons/dishes/{banh-trang-cuon,banh-canh,xoi,banh-mi,cao-lau,com-ga,banh-beo,pho,mit-tron,kem,flan}.png`.
- Cập nhật `banh-trang-cuon` sang file `.png` mới và thêm 10 nhóm món mới (`banh-canh`, `xoi`, `banh-mi`, `cao-lau`, `com-ga`, `banh-beo`, `pho`, `mit-tron`, `kem`, `flan`) kèm màu đậm tương phản ≥ 4.5:1 và màu pastel tương ứng – `frontend/src/components/map/dish-icons.ts`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
| Kiểm tra trực quan 3 ảnh sau tách nền (`pho.png`, `kem.png`, `banh-trang-cuon.png`) | ✅ Nền trong suốt sạch, giữ nguyên chi tiết bát/kem/bánh tráng |

## Chưa xong / vấn đề

- 8 món cũ (`mi-quang`, `bun-cha-ca`, `banh-trang-kep`, `bun-thit-nuong`, `banh-xeo`, `hai-san`, `ca-phe`, `che`) hiện vẫn dùng SVG prototype; có thể thay dần bằng PNG 3D cùng phong cách sau.

## Việc tiếp theo cho người sau

- Bật lại `npm run dev` và mở `http://localhost:3000/vi` để kiểm tra toàn bộ 11 icon 3D mới trên bản đồ và thanh chip lọc món.
