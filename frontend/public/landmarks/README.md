# Cột mốc isometric trên bản đồ

## Mô hình 3D (GLB) – đang dùng

Từ zoom 12, bản đồ vẽ **mô hình 3D tỉ lệ thật** tại toạ độ thật (`src/components/map/landmark-3d-layer.ts`, three.js tải lười).
Mô hình nào tải xong thì ảnh SVG của cột mốc đó được ẩn (chỉ giữ nhãn); tải lỗi → vẫn hiện SVG.

| File | Cột mốc | Nguồn (Drive nhóm thiết kế) | Ghi chú |
|---|---|---|---|
| `cau-rong.glb` | Cầu Rồng | `cau-rong-locavia-v2` | 700 m, xoay 1,9° |
| `cau-song-han.glb` | Cầu sông Hàn | `cau-song-han-locavia-v1` | 510 m, xoay 7,7° |
| `cau-thuan-phuoc.glb` | Cầu Thuận Phước | `cau-thuan-phuoc-locavia-v1` | 1,86 km. JSON gốc ghi xoay 0° → **đã sửa 27,7°** theo đường "Cầu Thuận Phước" trên bản đồ nền. Đoạn dẫn phía Tây đi thẳng ra nước (đường thật rẽ Nam) – cần sửa mô hình |
| `linh-ung-son-tra.glb` | Chùa Linh Ứng + tượng Quan Âm + địa hình | `chua-linh-ung-locavia-v2` | Dùng bản v2 (có địa hình) vì tượng 67 m đứng riêng quá nhỏ trên bản đồ |

Quy ước file GLB: **1 đơn vị = 1 m, trục Y hướng lên**, tâm mô hình ở gốc toạ độ, không texture, **mỗi file < 1 MB** (giới hạn repo).
Mục tiêu cho mô hình mới (để nhiều mô hình không lag): **< 500 KB, < 15.000 tam giác, gộp phần cùng màu (< 10 mesh)**.

**Danh sách cột mốc nằm trong database** (bảng `landmarks`, migration `013`), nạp từ [`data/seed/landmarks.json`](../../../data/seed/landmarks.json) bằng `npm run db:seed`.
Bản đồ chỉ hỏi cột mốc trong khung nhìn (`GET /api/landmarks?bbox=…`), chỉ tải GLB khi tới gần, vẽ tối đa 8 mô hình cùng lúc.
Toạ độ, góc xoay (độ, dương = ngược chiều kim đồng hồ nhìn từ trên), `min_zoom` khai báo ở `model` của từng cột mốc trong file JSON đó.
Các bản "chi tiết" (5–12 MB: `*-chi-tiet.glb`, `tuong-quan-am.glb`) và ảnh preview **không đưa vào repo** – vẫn nằm trên Drive.

## Ảnh SVG (dự phòng / cột mốc chưa có 3D)

**Cách hiển thị hiện tại (2026-12-18, `landmarkElement` trong `MapView.tsx`):**

- Cột mốc **chưa có GLB** mà có `image_url` (cầu Trần Thị Lý, chợ Hàn, trung tâm Hải Châu, biển Mỹ Khê, Ngũ Hành Sơn): hiện ảnh isometric trong khung cố định (`icon_size` × 0.8). Chưa tải xong / tải lỗi → huy hiệu emoji; nhãn tên giữ nguyên.
- Cột mốc **có GLB** (cầu Rồng, cầu sông Hàn, cầu Thuận Phước, Linh Ứng): huy hiệu 2D làm hình thay thế; mô hình tải xong → ẩn huy hiệu, chỉ còn nhãn (không bao giờ hiện cả hai). Vì vậy `cau-rong.svg`, `cau-song-han.svg`, `linh-ung.svg` hiện có trong DB nhưng bản đồ không vẽ.
- Ghi nhận lệch: đoạn dẫn phía Tây của `cau-thuan-phuoc.glb` đi thẳng ra mặt nước (~300 px ở zoom 15.3), đường thật (Như Nguyệt) rẽ Nam; mô hình Linh Ứng là một gò địa hình riêng nổi trên nền phẳng. **Chưa sửa toạ độ / mô hình** – cần nhóm làm mô hình xử lý.

> **Trạng thái hiện tại: bản PROTOTYPE.** Các file `.svg` trong thư mục này do AI vẽ tay bằng mã vector
> (isometric 2.5D, nền trong suốt, không filter, không ảnh/font ngoài) để app có hình đồng bộ ngay.
> Đây **không phải** art 3D cuối cùng. Khi nhóm thiết kế làm bản PNG/WebP chính thức theo đặc tả bên dưới,
> chỉ cần **giữ nguyên tên gốc** (vd. `cau-rong.svg → cau-rong.png`) và đổi `image_url` trong `data/seed/landmarks.json` rồi chạy `npm run db:seed`.
> Code tạo bộ SVG prototype không nằm trong repo; sửa nhỏ thì sửa trực tiếp file SVG.

Ảnh cột mốc đặt cố định tại toạ độ thật (thay cho khối nhà 3D tự động, vốn chỗ có chỗ không). Chưa có file thì hiện emoji.

**Đặc tả cho bản art chính thức (nhóm thiết kế):**

- Định dạng: **PNG nền trong suốt**, vuông **256×256 px** (hoặc 384×384 cho cầu Rồng), mỗi file **dưới 120 KB**.
- Phong cách: isometric 3D phẳng, giống ảnh mẫu của nhóm (góc nhìn chéo từ trên xuống, màu tươi, có đế đất/nước nhỏ).
- Tên file và toạ độ khai báo trong [`data/seed/landmarks.json`](../../../data/seed/landmarks.json) (nạp vào DB). **Toạ độ hiện là gần đúng – nhóm kiểm tra lại.**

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

Thêm cột mốc mới: thêm file ảnh/GLB vào thư mục này + 1 mục vào `data/seed/landmarks.json` (id, tên vi/en, toạ độ, emoji dự phòng, kích thước, `model` nếu có 3D) rồi `npm run db:seed`.
Mỗi khu vực khoảng 8–15 cột mốc là vừa để bản đồ không rối (cả nước thì không giới hạn – bản đồ chỉ tải theo khung nhìn).
