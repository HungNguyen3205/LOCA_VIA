# Xóa icon cột mốc 2D cũ & thay bằng thẻ chú thích công trình nổi Comic

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

Xóa bỏ các icon isometric 2D kiểu cũ (`Chợ Hàn`, `Trung tâm Hải Châu`, `Biển Mỹ Khê`, `Chùa Linh Ứng`, `Ngũ Hành Sơn`), xử lý chồng chữ `SÔNG HÀN` / `Da Nang` và thay bằng bộ thẻ chú thích công trình nổi 3D-pop phong cách Comic Zine có mũi tên cong vẽ tay.

## Đã làm

- **Xóa bỏ toàn bộ marker icon 2D prototype trên bản đồ** – `frontend/src/components/map/MapView.tsx`, `frontend/src/app/comic.css`:
  - Lọc `active3DLandmarks` để chỉ tạo neo cho các công trình 3D thực (`cau-rong`, `cau-song-han`, `cau-tran-thi-ly`, `cau-thuan-phuoc`, `hospital-building-3d`); không hiển thị icon 2D kiểu cũ của `Chợ Hàn`, `Trung tâm Hải Châu`, `Biển Mỹ Khê`, `Chùa Linh Ứng`, `Ngũ Hành Sơn`.
  - Ẩn nhãn DOM tĩnh `.landmark__label` ở chế độ Comic để tránh trùng lặp với thẻ công trình nổi mới (vẫn giữ nguyên bong bóng Easter Egg Cầu Sông Hàn và Cầu Rồng).
- **Tạo thẻ chú thích công trình nổi 3D-pop kèm mũi tên cong vẽ tay** – `frontend/src/components/map/comic-pilot.ts`:
  - Thêm `COMIC_LANDMARK_CALLOUTS` gồm 9 công trình nổi bật: `CẦU RỒNG`, `CẦU SÔNG HÀN`, `CẦU TRẦN THỊ LÝ`, `CẦU THUẬN PHƯỚC`, `CHỢ HÀN`, `BIỂN MỸ KHÊ`, `CÔNG VIÊN BIỂN ĐÔNG`, `CHÙA LINH ỨNG`, `NGŨ HÀNH SƠN`.
  - Vẽ biển chữ Comic nghiêng nhẹ với bóng khối đen lệch (`+7/+7px`), viền mực dày `4px`, dải màu phân loại (cầu nền vàng `#FFE033`, di tích/chợ viền hồng `#FF2E7E`, biển viền xanh `#3FC5E8`, tự nhiên viền xanh lá `#8CE64C`), mũi tên cong vẽ tay chỉ xuống chấm neo và bóng tiếp xúc mờ sát mặt đất.
  - Đưa lên layer `comic-landmark-callouts` với `icon-pitch-alignment: 'viewport'`, `icon-rotation-alignment: 'viewport'`, `icon-anchor: 'bottom'`, `minzoom: 11.5`, `icon-allow-overlap: false` để thẻ luôn đứng nổi lên khỏi mặt bản đồ khi nghiêng 2.5D và xoay 360°, không bị đè chữ nhau.
  - Thêm bóng nổi nhẹ cho stencil tên quận (`HẢI CHÂU`, `SƠN TRÀ`).
- **Sửa lỗi chồng chữ trên Sông Hàn & chữ xám `"Da Nang"`** – `frontend/src/components/map/comicTheme.ts`:
  - Tách nhãn `SÔNG HÀN` thành 3 đoạn mặt nước thoáng giữa các cây cầu (`symbol-placement: 'line-center'`) để không bao giờ đè lên Cầu Rồng hay Cầu Sông Hàn.
  - Ẩn nhãn thành phố xám mặc định (`label_city` / `place_city`) ở chế độ Comic để không dính phía sau `CHỢ HÀN`.
- Cập nhật unit test – `frontend/test/comic-map.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ 14/14 pass |
| MapLibre `validateStyleMin` (32 layer gồm `comic-landmark-callouts`) | ✅ 0 lỗi style-spec |
| `npm run lint` (`backend` + `frontend` `tsc --noEmit`) | ✅ pass |
| `node scripts/check-clean.mjs` | ✅ 337 file, không thấy rác |
| `git diff --check` | ✅ pass |
| `GET http://localhost:3000/vi` | ✅ HTTP 200 |
| Kiểm tra trực quan trên trình duyệt | ⚠️ Chờ người dùng reload kiểm tra trực tiếp góc nhìn thẻ nổi & mũi tên |

## Chưa xong / vấn đề

- Các file `.svg` prototype cũ trong `frontend/public/landmarks/` (`cho-han.svg`, `nha-cao-tang.svg`, `bien-my-khe.svg`, `ngu-hanh-son.svg`) chưa xóa khỏi ổ đĩa (chỉ gỡ khỏi bản đồ) — nếu muốn xóa hẳn file sẽ hỏi người dùng duyệt trước theo quy tắc housekeeping.

## Việc tiếp theo cho người sau

- Reload `http://localhost:3000/vi` xem các thẻ công trình nổi ở zoom 12–16 và điều chỉnh thêm danh sách công trình hoặc kích thước thẻ nếu cần.
