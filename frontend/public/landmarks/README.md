# Cột mốc isometric trên bản đồ

> **Trạng thái hiện tại: bản PROTOTYPE.** Các file `.svg` trong thư mục này do AI vẽ tay bằng mã vector
> (isometric 2.5D, nền trong suốt, không filter, không ảnh/font ngoài) để app có hình đồng bộ ngay.
> Đây **không phải** art 3D cuối cùng. Khi nhóm thiết kế làm bản PNG/WebP chính thức theo đặc tả bên dưới,
> chỉ cần **giữ nguyên tên gốc** (vd. `cau-rong.svg → cau-rong.png`) và đổi phần đuôi file trong code (`image` trong `LANDMARKS` ở `src/components/map/landmarks.ts`).
> Code tạo bộ SVG prototype không nằm trong repo; sửa nhỏ thì sửa trực tiếp file SVG.

Ảnh cột mốc đặt tại vị trí đã khai báo trong danh mục. Chưa có file thì hiện emoji.

**Đặc tả cho bản art chính thức (nhóm thiết kế):**

- Định dạng: **PNG nền trong suốt**, vuông **256×256 px** (hoặc 384×384 cho cầu Rồng), mỗi file **dưới 120 KB**.
- Phong cách: isometric 3D phẳng, giống ảnh mẫu của nhóm (góc nhìn chéo từ trên xuống, màu tươi, có đế đất/nước nhỏ).
- Tên file và toạ độ khai báo trong [`src/components/map/landmarks.ts`](../../src/components/map/landmarks.ts). **Toạ độ hiện là gần đúng – nhóm kiểm tra lại.**

| File (hiện tại) | Cột mốc |
|---|---|
| `cau-rong.svg` + `cau-rong.glb` | Cầu Rồng (mô hình 3D GLB ~240 KB căn mố theo hai bờ nước) |
| `cau-song-han.svg` + `cau-song-han.glb` | Cầu sông Hàn (mô hình 3D GLB ~289 KB căn mố theo hai bờ nước) |
| `cau-tran-thi-ly.svg` + `cau-tran-thi-ly.glb` | Cầu Trần Thị Lý (mô hình 3D GLB ~195 KB căn vừa 2 mép bờ sông) |
| `cau-thuan-phuoc.glb` | Cầu Thuận Phước (mô hình 3D GLB ~281 KB căn mố theo hai bờ nước, góc +27.75°) |
| `cho-han.svg` | Chợ Hàn |
| `nha-cao-tang.svg` | Cụm nhà cao tầng trung tâm Hải Châu |
| `bien-my-khe.svg` | Biển Mỹ Khê (dù, cát, sóng) |
| `linh-ung.svg` + `linh-ung-son-tra.glb` | Chùa Linh Ứng ở Sơn Trà trên đồi minh họa, 838.576 byte. Đồng bộ từ `chua-linh-ung-locavia-v2`. |
| `ngu-hanh-son.svg` | Ngũ Hành Sơn |

Với mô hình 3D thật (`.glb`), xem đặc tả chuẩn hệ trục, kích thước thực tế, ánh sáng, vật liệu và hiệu năng tại [`docs/landmarks-3d-spec.md`](../../../docs/landmarks-3d-spec.md).

Thêm cột mốc mới: thêm file ảnh (SVG prototype hoặc PNG chính thức) + 1 dòng vào `LANDMARKS` (tên vi/en, toạ độ, emoji dự phòng, kích thước).
Không thêm quá nhiều (khoảng 8–15 là vừa) để bản đồ không rối và chạy nhẹ.

## Cảnh thử ở chân cầu Thuận Phước

Mở `/vi?preview=thuan-phuoc-urban` để xem khu dân cư, hồ và bờ sông. Góc `/vi?preview=thuan-phuoc-houses` xem gần các nhà GLB và `/vi?preview=nhu-nguyet` xem toàn vòng đường. Các cảnh dùng chung dữ liệu với bản đồ chính.

- Nhà nền lấy từ lớp vector `building` và 648 footprint bổ sung trong `thuan-phuoc-buildings.geojson`. Nguồn bổ sung là Overture Maps Buildings 2026-12-16.0, gồm Microsoft ML Buildings và Google Open Buildings. Chiều cao thiếu dữ liệu được minh họa ở mức 5–10 m. [Nguồn và ghi công Overture](https://overturemaps.org/attribution/).
- Cảnh GLB dùng hai mẫu từ bộ `thuan-phuoc-buildings-v1` của Studio. Ba khối văn phòng lấy theo OSM way 1560970087, 1560970088 và 1560970089. Mặt tiền của 48 nhà hướng về đoạn đường gần nhất. ID Overture của từng căn nằm trong `extras.overture_ids`. Quy mô theo chiều ngang được giới hạn tại các lô hẹp.
- Đường hiện hữu, bãi cây bụi, hồ và dải bờ tây lấy từ OpenStreetMap. Hai công viên bỏ túi và lối đi là phương án minh họa trên các khoảng đất trống. Dữ liệu phân vùng nằm trong `thuan-phuoc-grass.json`. [Nguồn và giấy phép OpenStreetMap](https://www.openstreetmap.org/copyright).
- 290 cây dùng hai nhóm `EXT_mesh_gpu_instancing`. Mỗi nhà và tòa văn phòng có bóng tiếp xúc dùng chung một texture. Toàn cảnh địa phương dùng 9 lượt vẽ Three.js gồm cả bóng. File GLB và footprint bổ sung tải khi đến gần từ zoom 14,5.
