# Cột mốc chuyển vào DB + khối nhà 3D cho bản đồ

- **Ngày:** 2026-12-17
- **Người / AI:** Hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

- Chuyển danh sách cột mốc vào database, để sau này mở rộng ra cả nước mà bản đồ không bị nặng.
- Bản đồ hiện chỉ có tên đường, không có khối nhà; cần thêm khối nhà cho sinh động.

## Đã làm

**Cột mốc trong DB**
- Migration `013_landmarks.sql`: bảng `landmarks`. Toạ độ lưu dạng PostGIS, có chỉ mục GIST. Thông tin mô hình 3D gồm url, tâm, góc xoay, độ cao, minZoom, dung lượng và số tam giác. Có cột `is_active` và cột `notes` (ghi chú nội bộ, không trả ra API).
- `data/seed/landmarks.json`: 9 cột mốc, trong đó 4 cột mốc có mô hình 3D. `npm run db:seed` nạp file này, chạy lại không tạo trùng (khớp theo `id`).
- Module backend `landmarks`: `GET /api/landmarks?bbox=minLng,minLat,maxLng,maxLat`.
  - Công khai, cache 5 phút, trả tối đa 200 cột mốc.
  - Bbox sai, quá lớn (> 6°) hoặc thiếu thì trả 400.
- Frontend:
  - Bỏ danh sách viết cứng trong `landmarks.ts`. Bản đồ hỏi API mỗi khi kéo (khung nhìn nới 50%, từ zoom 11,5), thêm và bớt marker theo kết quả.
  - `landmark-3d-layer.ts` nhận danh sách mô hình động:
    - chỉ tải GLB khi ở gần, tối đa 3 file song song;
    - vẽ tối đa 8 mô hình gần tâm màn hình;
    - giữ tối đa 24 mô hình trong bộ nhớ, quá thì giải phóng mô hình xa nhất (ảnh SVG hiện lại);
    - tải lỗi thì giữ ảnh SVG.

**Khối nhà 3D** (`frontend/src/components/map/buildings.ts`)
- **Nhà thật** từ OpenStreetMap (OpenFreeMap): dựng khối 3D từ zoom 14,5, tô màu pastel theo chiều cao, khối mọc dần lên khi phóng to.
- **Nhà phố tự sinh** dọc hai bên đường từ zoom 15, cho những khu OSM thiếu dữ liệu (như Thanh Khê):
  - Sinh trong trình duyệt từ dữ liệu đường của tile đang xem, nên dùng được ở mọi nơi.
  - Không đè lên nhà thật, lòng đường, sông/hồ/biển, công viên, rừng hay nghĩa trang.
  - Kích thước và chiều cao cố định theo toạ độ (kéo bản đồ không đổi hình). Đường lớn có nhà cao hơn, thỉnh thoảng có một toà cao.
  - Gặp kiệt thì làm nhà nông hơn.
  - Hiệu năng:
    - lưới kiểm tra dùng `Int32Array`;
    - kết quả kiểm tra sông/hồ được nhớ theo ô 12 m;
    - đường gần tâm màn hình được xử lý trước;
    - kéo trong vùng đã sinh thì dùng lại;
    - tối đa 6.000 khối; máy ≤ 4 nhân hoặc ≤ 4 GB RAM còn 3.000; bật Tiết kiệm dữ liệu thì không sinh.
- `map-style.ts`: bỏ dòng ẩn lớp nhà.
- `window.__locaviaMap` và `window.__locaviaFillStats` chỉ có ở môi trường dev, dùng để kiểm thử giao diện.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` | ✅ |
| `cd backend && npm test` | ✅ 28/28 |
| `npm run test:api` (DB local) | ✅ 28/28, gồm 3 test cột mốc mới (trong/ngoài khung nhìn, cột mốc tắt, bbox sai → 400) |
| `next build` | ✅; `/[locale]` 504 → 508 KB |
| `npm run db:migrate` + `db:seed` chạy 2 lần (DB local) | ✅ |
| Playwright ở Hải Châu, Thanh Khê, cầu Rồng, Bạch Đằng, ảnh tổng quan | ✅ nhà thật + nhà phố kín các khu, không nhà nào trên sông; cột mốc lấy từ API (9), 4 mô hình 3D |
| Thời gian sinh nhà (máy test giả lập GPU bằng CPU) | 125–240 ms mỗi lần sinh (trước tối ưu 450–1.500 ms); chỉ chạy khi kéo ra khỏi vùng đã sinh |

## Chưa xong / vấn đề

- DB chung (Supabase) đã chạy migration 013 và seed cột mốc cùng lúc với lần gộp main này.
- Chưa đo trên điện thoại thật.
- Nhà tự sinh chỉ là minh hoạ, không phải dữ liệu thật: không dùng để tính toán hay chỉ đường.
- Nếu đổi sang style MapTiler riêng (`NEXT_PUBLIC_MAPTILER_STYLE`), lớp nhà chỉ hoạt động khi style đó dùng schema OpenMapTiles và có lớp `building`.

## Việc tiếp theo cho người sau

- Đồng đội lấy code: làm theo `docs/lay-code-moi.md` (cần `npm run setup` vì có thư viện `three`).

- Đo trên điện thoại tầm thấp. Nếu giật thì giảm `MAX_BOXES` hoặc nâng `FILL_MIN_ZOOM` trong `buildings.ts`.
- Khi có nhiều thành phố: chuyển file GLB lên CDN (đổi `model.url` thành URL đầy đủ) và nén Draco/Meshopt (cần thêm DRACOLoader/MeshoptDecoder).
