# Cỏ, mặt đường và nhà dân quanh cầu Thuận Phước

Ngày 19/12/2026 · Codex · main · chưa commit

## Mục tiêu

Tinh chỉnh cảnh chân cầu đang thử, làm mảng xanh tự nhiên hơn, tô xám đường hiện có và minh họa một khu đông nhà ở gần cầu.

## Đã làm

- `thuan-phuoc-landscape.ts`, `thuan-phuoc-grass.json` và `thuan-phuoc-grass.png` dùng một ảnh hoa văn cỏ lặp 256 × 256 px, nặng 59.780 byte. Khi chưa tải ảnh, ranh cỏ vẫn hiện bằng màu nền. Thay ba mảng sáng hình bầu dục bằng độ loang màu nhỏ trên ranh cỏ cũ. Cảnh có 96 cây to nhỏ phối thành cụm và bụi thấp quanh tán.
- `map-style.ts` tô trực tiếp mặt đường ô tô trên nền Positron, theo khoảng cách của đối tượng đường tới đầu cầu. Áp dụng tông xám trong 950 m và chuyển dần sang bảng màu cũ tới 1.500 m. Giữ hình học mạng đường, loại các đoạn có thuộc tính cầu hoặc hầm khỏi phép đổi màu. Bổ sung viền chữ sáng cho tên phố.
- `MapView.tsx` mở góc tổng thể tại `/vi?preview=thuan-phuoc` và góc cận nhà tại `/vi?preview=thuan-phuoc-houses`. Cụm nhà nằm trong các ô phố Huỳnh Lý, Nguyễn Đức Cảnh, Đinh Công Tráng và lân cận.
- Đối chiếu thông tin dân cư của thành phố với dữ liệu công trình Overture ngày 16/12/2026. Chọn 48 nền nhỏ từ Microsoft ML Buildings, loại đường, vùng có POI dịch vụ hoặc công cộng đã gắn thẻ ở sát nền, và các nền chồng nhau. Mỗi căn dùng mẫu rút gọn từ `stylized-residential-house-3d.glb` của người dùng. Hướng mặt tiền theo phố gần nhất. 48 ID Overture nằm trong GLB. [Thông tin địa phương](https://gopy.danang.gov.vn/gop-y?pageid=view&ykien=102805), [dữ liệu công trình Overture](https://docs.overturemaps.org/guides/buildings/).
- `thuan-phuoc-landscape.glb` nặng 458.384 byte, có 5 lưới, 1 vật liệu, 0 texture trong GLB. Ba nhóm nhà dùng GPU instancing theo màu mái, 856 tam giác mỗi căn. Cả cảnh hiển thị tối đa 54.051 tam giác trong 7 lượt vẽ hình học. Hoa văn cỏ được dùng riêng trong lớp fill MapLibre. Ghi nguồn và cách mở trong `frontend/public/landmarks/README.md`.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| Giải mã GLB, đối chiếu đa giác nguồn và đường OSM | Toàn bộ 48 căn nằm trong ranh tương ứng, không giao đường hay giao nhau. Đỉnh cây, bụi và bóng nằm trong vùng cỏ. Ba khối văn phòng vẫn nằm trong ranh cũ |
| TypeScript frontend với `--noEmit --incremental false` | Đạt |
| `node --test frontend/test/landmark-grounding.test.mjs` | Đạt 5/5 |
| Chrome trên trang thật | Đã xem hai góc desktop và hai khung điện thoại 390 × 844, 320 × 658. Nền, hoa văn và GLB tải thành công |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

Máy đo là Ryzen 5 3500U, Radeon Graphics, 13,89 GiB RAM, Chrome headless 159 trên Windows. Mỗi góc bên dưới chạy một phiên Chrome riêng. RAM là tổng working set của tiến trình Chrome sau khi tải, gồm cả trang và trình duyệt. FPS tính từ số khung bản đồ vẽ khi xoay 44° trong ba giây.

| Góc nhìn | RAM sau tải | FPS |
|---|---:|---:|
| Tổng thể 1400 × 850 | 949 MiB | 53,6 |
| Cận nhà 1400 × 850 | 965 MiB | 43,0 |
| Cận nhà 390 × 844, DPR 3 giả lập | 921 MiB | 42,1 |
| Tổng thể 320 × 658, DPR 4,5 giả lập | 876 MiB | 40,2 |

## Giới hạn và việc tiếp theo

Ranh công trình lấy từ bộ dữ liệu nhận dạng mái nhà. Công năng cụ thể của từng căn, chiều cao, màu mái và mặt tiền chưa đối chiếu ngoài thực địa. Cảnh là bản minh họa khu dân cư. Số đo một lượt dùng để kiểm tra trên máy phát triển. Cần kiểm tra tiếp trên điện thoại thật nếu dùng bản này để mở rộng sang khu vực khác.
