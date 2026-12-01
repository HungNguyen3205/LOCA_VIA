# Hình minh họa 3D (kiểu đất sét / isometric)

Đặt ảnh vào thư mục này. Chưa có file thì giao diện hiện emoji dự phòng, nên app vẫn chạy bình thường.

- Định dạng: **WebP nền trong suốt** (hoặc PNG), vuông **512×512 px**, mỗi file **dưới 80 KB**. Nén bằng squoosh.app.
- Phong cách: 3D clay / isometric, màu tươi ấm, ánh sáng mềm, hợp với icon món ăn trong `../icons/dishes/`.
  Tạo cả bộ bằng **cùng một câu lệnh mẫu**, chỉ đổi chủ thể.
- Tên file phải khớp `ILLUSTRATIONS` trong [`src/components/ui/illustration.tsx`](../../src/components/ui/illustration.tsx):

| File | Nội dung gợi ý | Dùng ở |
|---|---|---|
| `traveler.webp` | Bạn trẻ đeo balo cầm bản đồ, đang cười | Màn check-in, trang giới thiệu |
| `guide.webp` | Người dân địa phương vẫy tay, đội nón lá | Tour Guide |
| `checkin.webp` | Ghim bản đồ + tô mì Quảng | Màn check-in (trước khi bấm) |
| `checkin-success.webp` | Nhân vật giơ tay ăn mừng, pháo giấy | Check-in thành công |
| `locating.webp` | Điện thoại có sóng định vị / vệ tinh nhỏ | Đang lấy vị trí |
| `oops.webp` | Nhân vật gãi đầu bối rối | Lỗi, ngoài phạm vi 50 m |

Câu lệnh mẫu (sửa phần trong ngoặc):
> 3D clay style illustration of [a young traveler with a backpack holding a paper map, smiling], cute rounded shapes,
> soft studio lighting, warm pastel colors, orange and cream palette, isolated on transparent background, no text
