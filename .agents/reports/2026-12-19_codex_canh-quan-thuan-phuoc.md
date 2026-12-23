# Cảnh quan thử tại chân cầu Thuận Phước

Ngày 19/12/2026 · Codex · nhánh main · chưa commit

## Mục tiêu

Thử phong cách isometric ở đầu cầu phía đường Như Nguyệt trên nền Locavia hiện có, dùng mô hình Studio và đo RAM khi tải bản đồ.

## Đã làm

- Mở `/vi?preview=thuan-phuoc` để vào góc nhìn thử. Cảnh cũng xuất hiện khi di chuyển tới khu vực trên bản đồ chính. Lớp cỏ bắt đầu hiện từ zoom 14. GLB chỉ tải từ zoom 15,5 khi tâm cảnh nằm trong khung nhìn có đệm.
- Tô khoảng 15,38 ha cỏ theo ba vùng cây bụi OSM, sau khi trừ phần giao với nhà, đường, lối đi bộ và mặt nước đã được lập bản đồ. 56 cây và bóng tán là minh họa. Dùng lớp fill MapLibre phía dưới lớp đường và nước. Chi tiết tại `frontend/src/components/map/thuan-phuoc-landscape.ts` và `thuan-phuoc-grass.json`.
- Dùng mẫu văn phòng trong bộ export `thuan-phuoc-buildings-v1` cho ba nền công trình ở Công viên phần mềm số 2. Kiểm tra cả bốn góc của từng khối trong ranh tương ứng. Chiều cao minh họa là 28, 31 và 36 m. Người dùng chọn để trống vị trí chưa xác định cho bệnh viện và nhà dân. Giữ mạng đường và các công trình cầu có sẵn. [Ranh 1560970087](https://www.openstreetmap.org/way/1560970087), [ranh 1560970088](https://www.openstreetmap.org/way/1560970088), [ranh 1560970089](https://www.openstreetmap.org/way/1560970089).
- Dùng chung renderer WebGL của bản đồ. Lưới văn phòng được tái sử dụng ba lần. Cây và bóng tán gộp một lưới. Dùng màu đỉnh, vị trí 16 bit và pháp tuyến 8 bit. Tệp là `frontend/public/landmarks/thuan-phuoc-landscape.glb`. Nguồn dữ liệu và giấy phép ghi trong `frontend/public/landmarks/README.md`.

## Thông số mô hình

| Tài sản | Byte GLB | Đỉnh lưu | Tam giác lưu | Trong cảnh |
|---|---:|---:|---:|---|
| Văn phòng gốc | 259.536 | 6.738 | 5.404 | Dùng bản rút gọn |
| Bệnh viện gốc | 587.276 | 16.668 | 6.252 | Chưa đặt |
| Nhà dân stylized-house | 3.385.380 | 97.987 | 39.068 | Chưa đặt |
| Nhà dân stylized-residential-house | 283.592 | 6.960 | 6.958 | Chưa đặt |
| GLB cảnh dùng trên bản đồ | **191.696** | **9.940** | **5.002** | **8.958 tam giác khi vẽ đủ cảnh** |

Cảnh có 2 mesh, mỗi mesh 1 primitive, dùng chung 1 vật liệu và 0 texture. Ba văn phòng × 1.978 tam giác cộng 3.024 tam giác cho cây và bóng. Tối đa 4 lượt vẽ hình học cho phần GLB này. Dữ liệu nhị phân của GLB là 189.052 byte. Ranh cỏ GeoJSON là 4.889 byte. So với nguyên mẫu cảnh 310.788 byte trước khi lượng tử hóa, tệp triển khai giảm khoảng 38%.

## Đo trên máy tính

Chrome headless 159, Windows, Ryzen 5 3500U, Radeon Graphics, RAM hệ thống khả dụng cho Windows 13,89 GiB. Cùng trang dev, khung 1400 × 850, DPR 1, zoom 16,45, góc nghiêng 50°. Mỗi lượt mở một phiên Chrome mới. Xen kẽ ba lượt đối chứng và ba lượt bật cảnh. Ở lượt đối chứng, Chrome chặn GLB cảnh mới và ẩn lớp cỏ trước phép đo sau tải. Lớp cỏ vẫn được khởi tạo ở cả hai trường hợp nên đối chứng lúc tải chỉ cô lập việc nạp GLB. Dữ liệu nền, các cầu và các cột mốc cũ đều được tải.

| Chỉ số | Đối chứng, 3 lượt | Bật cảnh, 3 lượt | Trung vị đối chứng → bật cảnh |
|---|---|---|---|
| Mức RAM cao nhất lấy mẫu trong lúc tải (MiB) | 902,4 / 832,1 / 906,0 | 949,7 / 959,1 / 901,6 | **902,4 → 949,7** |
| RAM sau khi tải (MiB) | 907,1 / 877,0 / 905,4 | 864,9 / 877,8 / 905,2 | **905,4 → 877,8** |
| FPS khi xoay camera 44° trong 3 giây | 47,3 / 37,2 / 43,8 | 34,7 / 41,7 / 39,4 | **43,8 → 39,4** |

RAM là tổng Working Set của các PID trong phiên Chrome do CDP trả về, có thể đếm lại trang nhớ dùng chung. Phép đo không bao gồm Node hoặc dung lượng VRAM riêng. Mỗi lượt có 5–7 mẫu RAM lúc tải. Số tiến trình Chrome và tải hệ thống dao động giữa các lượt. Chênh lệch sau tải không đủ để kết luận thêm mô hình làm giảm RAM. Một lần đo trên bản gốc trước khi sửa mã cho 875,8 MiB sau tải và 59,7 FPS; do cách khởi tạo camera khác, dùng các cặp cùng góc máy ở bảng để so sánh.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| `tsc -p frontend/tsconfig.json --noEmit --incremental false` và lệnh tương ứng cho backend | Đạt cả hai |
| `node --test frontend/test/landmark-grounding.test.mjs` | Đạt 5/5 trên GLB thật |
| Đọc GLB và đối chiếu hình học | Chỉ số đỉnh hợp lệ. Ba khối văn phòng nằm trong ranh OSM tương ứng. Mọi đỉnh cây và bóng nằm trong ranh cỏ. Đa giác cỏ hợp lệ |
| `node scripts/check-clean.mjs` và `git diff --check` | Đạt |
| Chrome, tải mô hình khi di chuyển | 0 yêu cầu GLB ở màn hình ban đầu, 0 khi zoom gần ở ngoài khu vực, 0 ở chân cầu zoom 15, đúng 1 khi tới chân cầu zoom 17. Rời đi và quay lại vẫn chỉ có 1 yêu cầu |
| Ảnh trực tiếp từ trang thử | Đã xem ở 1400 × 850, 390 × 844 (DPR 3) và 320 × 658 (DPR 4,5). Hai khung điện thoại là giả lập trên cùng máy tính. Lần lượt 37,1 và 35,8 FPS khi xoay ở hai khung này |

## Giới hạn và việc tiếp theo

Ranh đất theo OpenStreetMap ngày 19/12/2026, chưa đối chiếu ngoài thực địa. Các mẫu nhà thể hiện ý tưởng mặt đứng. FPS là phép đo xoay ngắn trên máy phát triển. Bước tiếp theo là kiểm tra cùng góc nhìn trên điện thoại thật trước khi nhân rộng cảnh. Lệnh `npm run skills` đã chạy; CLI tải skill ngoài báo `Unknown option: -y`. Hai skill nội bộ của Locavia đã có sẵn và được sử dụng.
