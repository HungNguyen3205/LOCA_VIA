# Cột mốc isometric trên bản đồ

Ảnh cột mốc đặt cố định tại toạ độ thật (thay cho khối nhà 3D tự động, vốn chỗ có chỗ không). Chưa có file thì hiện emoji.

- Định dạng: **PNG nền trong suốt**, vuông **256×256 px** (hoặc 384×384 cho cầu Rồng), mỗi file **dưới 120 KB**.
- Phong cách: isometric 3D phẳng, giống ảnh mẫu của nhóm (góc nhìn chéo từ trên xuống, màu tươi, có đế đất/nước nhỏ).
- Tên file và toạ độ khai báo trong [`src/components/map/landmarks.ts`](../../src/components/map/landmarks.ts). **Toạ độ hiện là gần đúng – nhóm kiểm tra lại.**

| File | Cột mốc |
|---|---|
| `cau-rong.png` | Cầu Rồng |
| `cau-song-han.png` | Cầu sông Hàn |
| `cau-tran-thi-ly.png` | Cầu Trần Thị Lý |
| `cho-han.png` | Chợ Hàn |
| `nha-cao-tang.png` | Cụm nhà cao tầng trung tâm Hải Châu |
| `bien-my-khe.png` | Biển Mỹ Khê (dù, cát, sóng) |
| `linh-ung.png` | Chùa Linh Ứng / tượng Phật Quan Âm Sơn Trà |
| `ngu-hanh-son.png` | Ngũ Hành Sơn |

Thêm cột mốc mới: thêm file PNG + 1 dòng vào `LANDMARKS` (tên vi/en, toạ độ, emoji dự phòng, kích thước).
Không thêm quá nhiều (khoảng 8–15 là vừa) để bản đồ không rối và chạy nhẹ.
