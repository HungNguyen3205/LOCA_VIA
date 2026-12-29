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
| `linh-ung-son-tra.glb` | Chùa Linh Ứng Sơn Trà, 838.576 byte, 28.133 tam giác. Bản đồ tải từ zoom 14, giữ vật liệu gốc và điều chỉnh độ cao đồi theo zoom. Xem tại `/vi?preview=linh-ung`. |
| `ngu-hanh-son.svg` | Ngũ Hành Sơn |

Với mô hình 3D thật (`.glb`), xem đặc tả chuẩn hệ trục, kích thước thực tế, ánh sáng, vật liệu và hiệu năng tại [`docs/landmarks-3d-spec.md`](../../../docs/landmarks-3d-spec.md).

Thêm cột mốc mới: thêm file ảnh (SVG prototype hoặc PNG chính thức) + 1 dòng vào `LANDMARKS` (tên vi/en, toạ độ, emoji dự phòng, kích thước).
Không thêm quá nhiều (khoảng 8–15 là vừa) để bản đồ không rối và chạy nhẹ.

## Cảnh thử ở chân cầu Thuận Phước

Mở `/vi?preview=thuan-phuoc-urban` để xem khu dân cư, hồ và bờ sông. Góc `/vi?preview=thuan-phuoc-houses` xem gần các mặt bằng nhà dân và `/vi?preview=nhu-nguyet` xem toàn vòng đường. Các cảnh dùng chung dữ liệu với bản đồ chính.

- Nhà nền lấy từ lớp vector `building` và 696 footprint bổ sung trong `thuan-phuoc-buildings.geojson`. Nguồn bổ sung là Overture Maps Buildings 2026-12-16.0, gồm Microsoft ML Buildings và Google Open Buildings. Chiều cao thiếu dữ liệu được minh họa ở mức 5–10 m. [Nguồn và ghi công Overture](https://overturemaps.org/attribution/).
- Bản đồ đã ngừng tải `thuan-phuoc-offices.glb` và giữ ẩn mặt bằng của ba khối văn phòng cạnh Hồ Điều Hòa (OSM way 1560970087, 1560970088 và 1560970089). Footprint của 48 nhà dân trước đây được khôi phục từ dữ liệu Overture ban đầu và vẽ bằng vector.
- Đường hiện hữu, bãi cây bụi, hồ và dải bờ tây lấy từ OpenStreetMap. Hai công viên bỏ túi và lối đi là phương án minh họa trên các khoảng đất trống. Dữ liệu phân vùng nằm trong `thuan-phuoc-grass.json`. [Nguồn và giấy phép OpenStreetMap](https://www.openstreetmap.org/copyright).
- Nhà dưới 24 m dùng ba lớp vector gồm bóng cứng, mặt bằng và viền. Công viên dùng ô halftone SVG 16 × 16 px. Footprint bổ sung tải khi đến gần từ zoom 14,5.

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

Tại Ngã Ba Huế, vòng xuyến có đường kính hiển thị 150 m. Trục −Z của GLB hướng về Điện Biên Phủ. Phía +Z, từ đoạn gần Tôn Đản, nhịp chính và hai nhánh bên được uốn riêng trong GLB để khớp tim đường Tôn Đức Thắng. Khi xuất lại mô hình, kiểm tra cả ba điểm tiếp đất bằng `node --test frontend/test/architecture-assets.test.mjs`. [Thông số nút giao](https://cttdt.danangportal.gov.vn/vi/w/cau-vuot-nga-ba-hue-i) · [Mặt đường tầng trên](https://www.openstreetmap.org/way/583538127) · [Vòng xuyến](https://www.openstreetmap.org/way/303615121).

Tháp Hành chính dùng trọng tâm mặt bằng thân tháp. Bậc thang của Cung Tiên Sơn hướng về Phan Đăng Lưu. Hai đầu cầu Nguyễn Văn Trỗi hạ dần về cao độ mặt đường. [Thân tháp](https://www.openstreetmap.org/way/1101626174) · [Cung Tiên Sơn](https://www.openstreetmap.org/way/302765735).

## Xe cá viên chiên Như Nguyệt

Mở `/vi?preview=ca-vien-chien` hoặc chạm thẻ nhỏ **Cá viên chiên** gần đường Đống Đa. Đây là cảnh minh họa cho cả dãy xe. Nội dung trên biển lấy từ mẫu của tác giả, không dùng làm dữ liệu giá hoặc giờ mở cửa.

- `nhu-nguyet-carts.glb` (134.476 byte) được rút gọn từ `xe-ca-vien-chien-nhu-nguyet-trendy.glb`. Bỏ nền vỉa hè và lề đường của bản mẫu để giữ đường gốc trên bản đồ.
- Mỗi xe trong dãy mười xe có một bàn và hai ghế. Xe và bàn ghế dùng chung các phép biến đổi trong `EXT_mesh_gpu_instancing`. Giữ tên nhóm và thuộc tính `extras.contactShadow` của thân xe và bàn ghế khi xuất lại. Các bộ phận khác có giá trị `false` để tránh nhân bóng.
- `NHU_NGUYET_CARTS` trong `comic-pilot.ts` đặt trục X dọc vỉa hè và mặt quầy hướng sông. Mô hình tải từ zoom 16,5 khi khu vực nằm trong khung nhìn. Thẻ **Cá viên chiên Như Nguyệt** dùng chung tọa độ với mô hình, có thể tìm không dấu, lưu trên thiết bị và mở chỉ đường đến dãy xe.

## Cầu Tiên Sơn

Mở `/vi?preview=cau-tien-son` để xem cầu. `/vi?preview=tien-son` vẫn dẫn tới Cung Thể thao Tiên Sơn.

- `cau-tien-son.glb` là mô hình minh họa tự dựng. Tham khảo [ảnh dầm, lan can và đèn đôi trên Tuổi Trẻ](https://tuoitre.vn/nhung-nhip-cau-phat-trien-da-nang-ky-6-gach-noi-tren-hanh-lang-xuyen-a-20190413094950959.htm) và [kích thước 529 × 25 m](https://giaothong.tapchixaydung.vn/nhung-cay-cau-dep-nhat-da-nang-nhin-tu-camera-bay-1831864.htm). Một lưới, một vật liệu tô màu theo đỉnh, 9.244 tam giác, 192.532 byte. Không tải ảnh ngoài.
- Trục +X đi từ tây sang đông. Hai đầu lấy theo trung điểm hai chiều đường trong OpenFreeMap, từ (108.2332921, 16.0348811) đến (108.2380691, 16.0358658). Hệ số 0,987 và góc 12,106° khớp đoạn đường dài khoảng 522 m trên bản đồ. Hình dáng và số trụ là ước lệ.
- Từ zoom 13,5, sau khi GLB tải thành công, `landmark-labels.ts` ẩn phần đường trùng dưới gầm cầu. Khi đổi nguồn bản đồ, kiểm tra lại thuộc tính `class=trunk`, `brunnel=bridge` và hai đầu cầu. Khi thu nhỏ, bản đồ dùng lại đường phẳng.

## Công viên APEC và Trung tâm Hội chợ Triển lãm

| Tệp GLB trong thư mục này | Xem thử | Zoom tối thiểu | Byte | Tam giác | Nhóm vẽ kiến trúc |
|---|---|---:|---:|---:|---:|
| `cong-vien-apec-da-nang.glb` | `/vi?preview=apec` | 15 | 329.772 | 13.180 | 3 |
| `trung-tam-hoi-cho-trien-lam-da-nang.glb` | `/vi?preview=trien-lam` | 14 | 347.456 | 20.492 | 4 |

Hai bản trên được rút gọn từ các bản xuất cùng tên trong `3D BUILDING`. Giữ tọa độ theo tâm công trình trong OpenFreeMap. Dùng màu đỉnh, tọa độ lượng tử hóa, ảnh WebP nhúng và vật liệu có sẵn.

- APEC đặt theo mái lưới ở phía Bình Minh 4 giữa đường 2 Tháng 9 và Bạch Đằng. Bỏ tấm nền vuông ngoài khối đế để giữ thảm cỏ và vỉa hè.
- Trung tâm triển lãm quay mặt về Cách Mạng Tháng Tám. Thu gọn bệ theo hình khối nhà, đặt cổng vòm trên trục lối vào. Không đưa hồ, đường và hàng cây từ bản mẫu lên bản đồ. Hai nút `Structure` và `Gate` dùng `extras.contactShadow` để nhận bóng riêng.
- Các công trình nằm trong nhóm đa giác có cả nhà lân cận. Giữ mặt bằng 2D dưới đế thay vì lọc toàn bộ nhóm. Kiểm tra lại khi thay nguồn bản đồ.

## Cầu trong địa giới Đà Nẵng trước sáp nhập

Dữ liệu [da-nang-bridges.json](../../src/components/map/da-nang-bridges.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), phân phối theo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Nguồn là các đường có thẻ `bridge` trên OpenStreetMap qua Overpass ngày 27/12/2026, lọc theo [địa giới 1891418](https://www.openstreetmap.org/relation/1891418/history) ngày 01/01/2025. Khi cập nhật cần kiểm tra cả đỉnh và giao cắt đoạn với biên giới cũ, bỏ công trình dự kiến, đang thi công, đường ống, đường cáp và những nhịp đã có GLB riêng.

Mỗi bản ghi giữ ID đường OSM, tọa độ theo thứ tự kinh độ và vĩ độ, kiểu cầu, bề rộng minh họa tính bằng mét và tên nếu có. Các nhánh tách chiều, đường đi bộ bên cạnh và đường sắt có thể thuộc cùng một cầu. Bề rộng ước tính từ số làn và khoảng cách giữa các nhánh. Chiều cao và kiểu dáng được cách điệu.

[regional-bridges.ts](../../src/components/map/regional-bridges.ts) dựng theo đường tâm khi vào khung nhìn, từ zoom 14 cho nhịp dài tối thiểu 120 m, 15 cho 45 m, 16 cho 15 m và 17 cho các đoạn ngắn hơn. Dùng chung vật liệu, dựng tối đa ba đoạn mỗi khung hình. Sau khi bản đồ đứng yên chỉ lọc đường 2D có `brunnel=bridge` trong phạm vi các đoạn đang vẽ.

Thử bằng `/vi?preview=cau-do`, `cau-hoa-xuan`, `cau-nguyen-tri-phuong`, `cau-nam-o`, `cau-mikazuki` hoặc `cau-vang`. Kiểm tra ở góc nghiêng và thu nhỏ về zoom 12 để thấy đường phẳng trở lại.

## Bộ 3D BUILDING ngày 27/12/2026

Chín mẫu GLB do người dùng cung cấp được tách thành 17 tệp độc lập. Tọa độ và hướng lấy theo dấu công trình, bến và đỉnh núi trên [OpenStreetMap](https://www.openstreetmap.org/copyright). Kích thước là tỉ lệ minh họa. Cấu hình trong [architecture-sites.ts](../../src/components/map/architecture-sites.ts) điều khiển cả góc xem thử, nhãn và vị trí mô hình. Mở `/vi?preview=` kèm mã trong bảng.

| Công trình | Mã xem thử | Số tam giác | Byte GLB |
|---|---|---:|---:|
| Bà Nà Hills | `ba-na-hills` | 7.246 | 214.088 |
| Bảo tàng Đà Nẵng | `bao-tang-da-nang` | 4.572 | 203.512 |
| Thành Điện Hải | `thanh-dien-hai` | 8.586 | 247.604 |
| Nhà hát Trưng Vương | `nha-hat-trung-vuong` | 3.358 | 143.580 |
| Nhà thờ Con Gà | `nha-tho-con-ga` | 28.092 | 672.320 |
| Nhà ga quốc tế T2 | `nha-ga-quoc-te-t2` | 2.318 | 93.644 |
| Hải đăng Tiên Sa | `hai-dang-tien-sa` | 10.090 | 208.880 |
| Tượng Cá Chép Hóa Rồng | `ca-chep-hoa-rong` | 32.509 | 593.640 |
| Cầu Tình Yêu | `cau-tinh-yeu` | 12.584 | 385.032 |
| Ngũ Hành Sơn | `ngu-hanh-son` | 14.825 | 320.044 |

Các bản rút gọn giữ màu đổ sáng theo đỉnh, dùng vật liệu unlit và nhúng ảnh ngay trong GLB. Tải theo vùng nhìn và mức zoom. Bỏ nền cảnh, đường, sông và xe cộ mẫu. Nhà ga dùng đường dẫn hiện có. Tượng và cầu được căn riêng theo [bến ven sông](https://www.openstreetmap.org/way/1243663176). Năm cụm núi dùng năm điểm neo riêng, tránh phủ kín khu dân cư ở giữa.

Tại Bà Nà, giữ Làng Pháp (`ba-na-lang-phap`), Lâu đài Mặt Trăng (`ba-na-lau-dai-mat-trang`), mái vòm và hành lang Nhật Thực (`ba-na-nhat-thuc`), chính điện Linh Ứng (`ba-na-linh-ung`). Giữ chi tiết mặt tiền và bỏ tượng Phật, mây, nền núi, cây, hồ, cáp treo và toàn bộ nhóm cầu, bàn tay trong tệp nguồn. [Cầu Vàng](https://www.openstreetmap.org/way/683416736) chỉ dùng bộ dựng hình hiện có trong `regional-bridges.ts` với góc xem `cau-vang`.

## Vòng quay Mặt Trời Đà Nẵng Downtown

`da-nang-downtown.glb` đặt tại [trục vòng quay](https://www.openstreetmap.org/node/12319954780) từ zoom 14. Xem thử bằng `/vi?preview=da-nang-downtown`. Hai mặt biển trước và sau trục, vật liệu và ảnh Sun World đã được gỡ. Không thêm nhãn nổi trên trục. Bản đồ chỉ dùng vòng quay và nhà ga, giữ cảnh quan nền của bản đồ. 64 cabin dùng chung một lưới qua `EXT_mesh_gpu_instancing`. Tệp 256.008 byte, 26.460 tam giác sau khi tính các cabin, 4 lượt vẽ hình học.

## Quán bún nhà Dev

Mở `/vi?preview=quan-bun-nha-dev` để xem góc 35 Cao Sơn Pháo – Hòa An 3. Mô hình dựa trên `35-cao-son-phao-da-nang.glb` do người dùng cung cấp. Căn theo [ngã ba trên OpenStreetMap](https://www.openstreetmap.org/node/1334208579) và [ảnh vệ tinh](https://www.google.com/maps/@16.0580766,108.1764603,122m/data=!3m1!1e3). Vị trí tâm quán ước tính trên lô đất phía tây đường Hòa An 3. Trục +X quay 108° từ hướng đông, hướng cổng ra Cao Sơn Pháo. Xe bún hướng ra Hòa An 3 (+Z), nằm bên phải khi nhìn từ đường vào, sát tường vàng bồn cây sứ.

`quan-bun-nha-dev.glb` có 25.216 tam giác, 7 nhóm vật liệu và 3 ảnh nhúng, dung lượng 541.104 byte. Tọa độ lưu bằng `KHR_mesh_quantization` với bước 0,5 mm. Giữ tỉ lệ nút gốc khi xuất lại. File chỉ chứa quán và sân, bỏ đường và vỉa hè đúc sẵn. Bản đồ tải ở zoom 16,5 khi khung nhìn giao với khu đất. Nhãn ẩn từ zoom 18.

## Tượng đài Mẹ Nhu

Mở `/vi?preview=tuong-dai-me-nhu` để xem tượng đài tại vòng xuyến Điện Biên Phủ – Trần Cao Vân – Huỳnh Ngọc Huệ. Tâm mô hình lấy theo các cung [583538119](https://www.openstreetmap.org/way/583538119), [1280614486](https://www.openstreetmap.org/way/1280614486), [1280614487](https://www.openstreetmap.org/way/1280614487) và [1280614502](https://www.openstreetmap.org/way/1280614502) của OpenStreetMap. Tâm này cách [điểm đánh dấu tượng đài](https://www.openstreetmap.org/node/11555496744) khoảng 2,1 m. Lối lên quay về phía Trần Cao Vân theo [ảnh vệ tinh](https://www.google.com/maps/@16.0652606,108.1833538,82m/data=!3m1!1e3).

Mô hình cách điệu theo ảnh người dùng cung cấp và ảnh từ [Dân trí](https://dantri.com.vn/thoi-su/mat-hieu-cua-me-nhu-va-can-ham-bi-mat-nuoi-chien-si-biet-dong-20250423215119969.htm), [Thanh Niên](https://thanhnien.vn/di-nhan-dieu-khac-185296030.htm). Phần tượng cao 11,94 m theo tỷ lệ [Báo Đà Nẵng](https://baodanang.vn/ba-bieu-tuong-bao-dung-o-xu-quang-3143918.html) mô tả. Bán kính đảo hoa 17,45 m, chiều cao tính cả bệ 16,62 m trong mô hình. Các chi tiết trang trí được giản lược theo ảnh.

`tuong-dai-me-nhu.glb` gồm 10.653 tam giác, 4 nhóm vật liệu, 286.744 byte. Màu và ánh sáng được lưu trên các đỉnh, không tải thêm ảnh. Tệp dùng `KHR_mesh_quantization` với bước 1 mm. Mô hình tải từ zoom 15 khi đảo hoa nằm trong tầm nhìn. Nhãn tự ẩn khi phóng gần.
