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

Mở `/vi?preview=thuan-phuoc-urban` để xem khu dân cư, hồ và bờ sông. Góc `/vi?preview=thuan-phuoc-houses` xem gần các mặt bằng nhà dân và `/vi?preview=nhu-nguyet` xem toàn vòng đường. Các cảnh dùng chung dữ liệu với bản đồ chính.

- Nhà nền lấy từ lớp vector `building` và 696 footprint bổ sung trong `thuan-phuoc-buildings.geojson`. Nguồn bổ sung là Overture Maps Buildings 2026-12-16.0, gồm Microsoft ML Buildings và Google Open Buildings. Chiều cao thiếu dữ liệu được minh họa ở mức 5–10 m. [Nguồn và ghi công Overture](https://overturemaps.org/attribution/).
- Tệp `thuan-phuoc-offices.glb` chứa ba khối văn phòng dùng chung một lưới, theo các OSM way 1560970087, 1560970088 và 1560970089. Footprint của 48 nhà dân trước đây được khôi phục từ dữ liệu Overture ban đầu và vẽ bằng vector.
- Đường hiện hữu, bãi cây bụi, hồ và dải bờ tây lấy từ OpenStreetMap. Hai công viên bỏ túi và lối đi là phương án minh họa trên các khoảng đất trống. Dữ liệu phân vùng nằm trong `thuan-phuoc-grass.json`. [Nguồn và giấy phép OpenStreetMap](https://www.openstreetmap.org/copyright).
- Nhà dưới 24 m dùng ba lớp vector gồm bóng cứng, mặt bằng và viền. Công viên dùng ô halftone SVG 16 × 16 px. GLB văn phòng và footprint bổ sung tải khi đến gần từ zoom 14,5.

## Công trình từ bộ 3D BUILDING

| Công trình | Cảnh xem thử | Zoom tải GLB | Dung lượng | Tam giác |
|---|---|---:|---:|---:|
| Trung tâm Hành chính Đà Nẵng | `/vi?preview=city-hall` | 14,5 | 198.952 byte | 9.269 |
| Cung Thể thao Tiên Sơn | `/vi?preview=tien-son` | 14,5 | 180.028 byte | 7.085 |
| Cầu Nguyễn Văn Trỗi | `/vi?preview=nguyen-van-troi` | 13,5 | 614.284 byte | 32.455 |
| Cầu vượt Ngã Ba Huế | `/vi?preview=nga-ba-hue` | 13,5 | 204.304 byte | 11.348 |
| Chợ Hàn | `/vi?preview=cho-han` | 15 | 105.044 byte | 1.816 |
| Chợ Cồn | `/vi?preview=cho-con` | 15 | 175.040 byte | 4.488 |

Hai chợ dùng GLB tĩnh đã gộp khối kiến trúc, đường viền và biển hiệu. Chỉ xuất nhóm `Cho_Han_Da_Nang` và `Cho_Con_Da_Nang`, bỏ các cụm dù, quầy rời và băng quảng cáo. Với `Mat_Bien_Cho_Con`, giữ cung XZ và đặt các đỉnh dưới tại Y = 6,17, các đỉnh trên tại Y = 7,93. Tỉ lệ UV ngang được căn lại quanh tâm để chữ có khoảng trống hai bên.

Vị trí tham chiếu theo mặt bằng [Chợ Hàn](https://www.openstreetmap.org/way/204885903) và [Chợ Cồn](https://www.openstreetmap.org/way/204790989) của OpenStreetMap. Kích thước minh họa trong bản đồ được căn theo các tuyến đường bao quanh.

Các bản dành cho bản đồ dùng geometry tĩnh gộp theo vật liệu, tọa độ lượng tử hóa và ảnh WebP nhúng tối đa 512 px. Cờ `bakedComic` giữ vật liệu và hình vẽ gốc. Vỏ mực của tháp Hành chính dùng thứ tự đỉnh đảo để giữ mặt kính nhìn thấy từ ngoài. Phần sân trang trí của Tiên Sơn được lược bỏ để dùng nền và đường thật trên bản đồ.

Tâm tháp Hành chính lấy từ footprint của tháp trong `comic-towers.ts`. Tâm Cung Tiên Sơn lấy từ footprint nhà thi đấu. Tâm và hướng cầu Nguyễn Văn Trỗi lấy từ hai đầu đoạn cầu. Tỉ lệ theo từng trục là tỉ lệ hiển thị minh họa. [Cung Tiên Sơn trên OSM](https://www.openstreetmap.org/way/302765735) · [Cầu Nguyễn Văn Trỗi trên OSM](https://www.openstreetmap.org/way/160628033).

Tại Ngã Ba Huế, vòng xuyến có đường kính hiển thị 150 m. Trục −Z của GLB hướng về Điện Biên Phủ. Các nhánh dẫn được căn trên bản GLB dùng cho bản đồ. [Thông số nút giao](https://cttdt.danangportal.gov.vn/vi/w/cau-vuot-nga-ba-hue-i) · [Mặt đường tầng trên](https://www.openstreetmap.org/way/583538127) · [Vòng xuyến](https://www.openstreetmap.org/way/303615121).

Tháp Hành chính dùng trọng tâm mặt bằng thân tháp. Bậc thang của Cung Tiên Sơn hướng về Phan Đăng Lưu. Hai đầu cầu Nguyễn Văn Trỗi hạ dần về cao độ mặt đường. [Thân tháp](https://www.openstreetmap.org/way/1101626174) · [Cung Tiên Sơn](https://www.openstreetmap.org/way/302765735).
