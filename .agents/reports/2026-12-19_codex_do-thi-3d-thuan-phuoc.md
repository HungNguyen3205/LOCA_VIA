# Bản đồ đô thị 3D Thuận Phước

- Ngày 2026-12-19
- Người thực hiện: Codex
- Nhánh `main`, thay đổi trong workspace

## Mục tiêu

Phân biệt đất đô thị và công viên, thể hiện mật độ nhà theo footprint, giữ các công trình cầu và giao diện tìm quán. Mở `/vi?preview=thuan-phuoc-urban` để xem.

## Đã làm

- `map-style.ts` phân cấp mặt đường, viền hè, nét đứt tim trục chính và halo tên đường. Dải Như Nguyệt bám tim đường OSM. Nền đô thị màu kem, cây cỏ theo vùng đất xanh.
- `thuan-phuoc-landscape.ts` cùng dữ liệu ranh hiển thị dải ven sông bo mềm, công viên quanh hồ và hai công viên bỏ túi có lối dạo. Các công viên bỏ túi là minh họa quy hoạch ở khoảng đất trống.
- `urban-buildings.ts` dùng layer `urban-filler-buildings` từ OpenMapTiles/building và 648 footprint Overture bổ sung, 146.782 byte GeoJSON. Chiều cao có dữ liệu dùng chiều cao nguồn, nhà bổ sung thiếu dữ liệu dùng 5–10 m. Khu vực loại trừ phủ các nhà GLB, tòa văn phòng, cầu, chùa và cột mốc 3D có tọa độ.
- GLB 199.316 byte có 48 nhà, ba tòa văn phòng và 290 cây. Nhà cao bằng 1,30 lần mẫu trước và quay song song đoạn đường gần nhất, mặt tiền hướng ra phố. 23 căn đạt ít nhất 1,25 lần theo chiều ngang. Các lô chật dùng chiều ngang vừa khoảng hở. Hai lưới cây có 193 cây tán tròn và 97 cây tán nón. Phân bố gồm 70 cây ven sông, 24 quanh hồ, 10 ở hai công viên bỏ túi, 71 dọc các trục đường và 115 ở vùng cây bụi.
- Three.js vẽ cảnh khu vực bằng 8 lượt hình học, 64.797 tam giác. Bóng tiếp xúc dùng một lượt vẽ cho cả 341 đối tượng, thêm 682 tam giác. Mặt bóng nằm cao 0,05 m, opacity 0,25. Các cầu và chùa có bóng ở scene tương ứng. Mô hình nạp khi khung nhìn và zoom cần đến. Canvas bản đồ giới hạn DPR ở 1,5.

## Kiểm tra

| Phép kiểm | Kết quả |
|---|---|
| TypeScript frontend, `tsc -p frontend/tsconfig.json --noEmit --incremental false` | Đạt |
| `node --test frontend/test/*.test.mjs` | Đạt 6/6, gồm bốn cầu, đồi và bóng instanced |
| Kiểm tra hình học theo mét với Shapely | 48 nhà GLB không chồng nhau hay lấn mặt đường. 648 footprint bổ sung ngoài vùng bảo vệ GLB. 290 tán cây đủ khoảng hở với nhà, lối đi, đường và nước trong bộ dữ liệu đầu vào |
| So sánh footprint bổ sung với lớp building từ các tile quan sát trong Chrome | Không có giao nhau lớn hơn 2 m² |
| Chrome, di chuyển qua bốn cầu, chùa Linh Ứng rồi về Thuận Phước | Đã tải cả năm cột mốc. GLB khu vực tải một lần, dùng lại cùng nguồn GeoJSON và hiển thị nhà khi quay về. Kiểm tra ban đầu dùng Performance API của trang để đếm request GeoJSON trong worker nên không thu được số đếm. Đã kiểm tra lại bằng tham chiếu nguồn và feature thực sự hiển thị |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

Đo Chrome 159 headless, Windows, Ryzen 5 3500U/Radeon, tổng RAM khả dụng cho hệ điều hành 13,89 GiB. Mở góc xem đô thị trên dev server với profile mới, tải tile từ mạng và xoay bản đồ trong 3 giây. RAM là tổng working set các tiến trình Chrome của phiên đo, tính cả renderer và GPU. Cột sẵn sàng tính từ lúc điều hướng tới khi đã thấy nguồn GLB, lớp cỏ và tile đã tải.

| Màn hình | Zoom | Sẵn sàng | RAM sau tải | JS heap | FPS khi xoay |
|---|---:|---:|---:|---:|---:|
| Desktop 1400 × 850 | 17,1 | 11,1 giây | 1.037 MiB | 41,4 MiB | 37,9 |
| Mô phỏng 390 × 844, DPR thiết bị 3 | 16,6 | 12,6 giây | 957 MiB | 36,5 MiB | 48,6 |

Ảnh desktop, mobile và công cụ kiểm tra cục bộ nằm trong `.agents/tmp/thuan-phuoc/urban/`.

## Chưa xong / vấn đề

- MapLibre GL JS của dự án hỗ trợ `fill-extrusion-vertical-gradient` và ánh sáng định hướng. Thuộc tính `fill-extrusion-ambient-occlusion-intensity` chưa có trong style spec của phiên bản này. Đã dùng viền footprint làm mờ và chuyển sắc mặt đứng để tạo bóng chân. [Đặc tả lớp MapLibre](https://maplibre.org/maplibre-style-spec/layers/#fill-extrusion).
- Cả hai phép đo khi xoay đều dưới 60 FPS. Tốc độ tải bao gồm dev server và mạng tile. Chưa đo trên điện thoại vật lý.

## Việc tiếp theo

Đo lại góc xem đô thị trên iPhone Safari và Android Chrome thật, cùng thiết bị mục tiêu cho mức 60 FPS.
