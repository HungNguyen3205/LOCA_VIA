# Hình minh họa 3D (kiểu đất sét / isometric)

> **Trạng thái hiện tại: bản PROTOTYPE.** Các file `.svg` trong thư mục này do AI vẽ tay bằng mã vector
> (isometric 2.5D, nền trong suốt, không filter, không ảnh/font ngoài) để app có hình đồng bộ ngay.
> Đây **không phải** art 3D cuối cùng. Khi nhóm thiết kế làm bản PNG/WebP chính thức theo đặc tả bên dưới,
> chỉ cần **giữ nguyên tên gốc** (vd. `guide.svg → guide.webp`) và đổi phần đuôi file trong code (`ILLUSTRATIONS` trong `src/components/ui/illustration.tsx`).
> Code tạo bộ SVG prototype không nằm trong repo; sửa nhỏ thì sửa trực tiếp file SVG.

Chưa có file thì giao diện hiện emoji dự phòng, nên app vẫn chạy bình thường.

**Đặc tả cho bản art chính thức (nhóm thiết kế):**

- Định dạng: **WebP nền trong suốt** (hoặc PNG), vuông **512×512 px**, mỗi file **dưới 80 KB**. Nén bằng squoosh.app.
- Phong cách: 3D clay / isometric, màu tươi ấm, ánh sáng mềm, hợp với icon món ăn trong `../icons/dishes/`.
  Tạo cả bộ bằng **cùng một câu lệnh mẫu**, chỉ đổi chủ thể.
- Tên file phải khớp `ILLUSTRATIONS` trong [`src/components/ui/illustration.tsx`](../../src/components/ui/illustration.tsx):

| File (hiện tại) | Nội dung gợi ý | Dùng ở |
|---|---|---|
| `traveler.svg` | Bạn trẻ đeo balo cầm bản đồ, đang cười | Màn check-in, trang giới thiệu |
| `guide.svg` | Người dân địa phương vẫy tay, đội nón lá | Tour Guide |
| `checkin.svg` | Ghim bản đồ + tô mì Quảng | Màn check-in (trước khi bấm) |
| `checkin-success.svg` | Nhân vật giơ tay ăn mừng, pháo giấy | Check-in thành công |
| `locating.svg` | Điện thoại có sóng định vị / vệ tinh nhỏ | Đang lấy vị trí |
| `oops.svg` | Nhân vật gãi đầu bối rối | Lỗi, ngoài phạm vi 50 m |

Câu lệnh mẫu (sửa phần trong ngoặc):
> 3D clay style illustration of [a young traveler with a backpack holding a paper map, smiling], cute rounded shapes,
> soft studio lighting, warm pastel colors, orange and cream palette, isolated on transparent background, no text
