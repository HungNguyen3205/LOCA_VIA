# Cột mốc isometric trên bản đồ

> **Trạng thái hiện tại: bản PROTOTYPE.** Các file `.svg` trong thư mục này do AI vẽ tay bằng mã vector
> (isometric 2.5D, nền trong suốt, không filter, không ảnh/font ngoài) để app có hình đồng bộ ngay.
> Đây **không phải** art 3D cuối cùng. Khi nhóm thiết kế làm bản PNG/WebP chính thức theo đặc tả bên dưới,
> chỉ cần **giữ nguyên tên gốc** (vd. `cau-rong.svg → cau-rong.png`) và đổi phần đuôi file trong code (`image` trong `LANDMARKS` ở `src/components/map/landmarks.ts`).
> Code tạo bộ SVG prototype không nằm trong repo; sửa nhỏ thì sửa trực tiếp file SVG.

Ảnh cột mốc đặt cố định tại toạ độ thật (thay cho khối nhà 3D tự động, vốn chỗ có chỗ không). Chưa có file thì hiện emoji.

**Đặc tả cho bản art chính thức (nhóm thiết kế):**

- Định dạng: **PNG nền trong suốt**, vuông **256×256 px** (hoặc 384×384 cho cầu Rồng), mỗi file **dưới 120 KB**.
- Phong cách: isometric 3D phẳng, giống ảnh mẫu của nhóm (góc nhìn chéo từ trên xuống, màu tươi, có đế đất/nước nhỏ).
- Tên file và toạ độ khai báo trong [`src/components/map/landmarks.ts`](../../src/components/map/landmarks.ts). **Toạ độ hiện là gần đúng – nhóm kiểm tra lại.**

| File (hiện tại) | Cột mốc |
|---|---|
| `cau-rong.svg` | Cầu Rồng (prototype dùng viewBox 256 như các file khác) |
| `cau-song-han.svg` | Cầu sông Hàn |
| `cau-tran-thi-ly.svg` | Cầu Trần Thị Lý |
| `cho-han.svg` | Chợ Hàn |
| `nha-cao-tang.svg` | Cụm nhà cao tầng trung tâm Hải Châu |
| `bien-my-khe.svg` | Biển Mỹ Khê (dù, cát, sóng) |
| `linh-ung.svg` | Chùa Linh Ứng / tượng Phật Quan Âm Sơn Trà |
| `ngu-hanh-son.svg` | Ngũ Hành Sơn |

Thêm cột mốc mới: thêm file ảnh (SVG prototype hoặc PNG chính thức) + 1 dòng vào `LANDMARKS` (tên vi/en, toạ độ, emoji dự phòng, kích thước).
Không thêm quá nhiều (khoảng 8–15 là vừa) để bản đồ không rối và chạy nhẹ.
