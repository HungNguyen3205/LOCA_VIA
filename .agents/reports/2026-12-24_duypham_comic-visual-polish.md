# Tinh chỉnh thị giác bản đồ Comic (đường nhỏ nhạt, giảm mật độ nhà, tô màu cao ốc, giảm đen nét 3D)

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

Khắc phục 4 điểm thị giác từ ảnh chụp thực tế trên bản đồ Comic Zine: đường nhỏ còn đậm ngang trục chính, khu đông nhà dân còn rối và nặng tải, các tòa cao tầng đơn sắc nhạt, và các công trình 3D (như Cầu Rồng) bị bệt đen khi nhìn từ trên cao do viền nét mực quá dày.

## Đã làm

- **Phân cấp màu và ngưỡng zoom cho đường nhỏ & đường cấp trung** – `frontend/src/components/map/comicTheme.ts`:
  - Đường trục chính (`major`, `riverside`): giữ đậm làm xương sống (`#2F343D`, viền `#141414`, vạch kẻ tim trắng).
  - Đường cấp trung (`secondary`, `tertiary`): sáng hơn rõ rệt (`#EFE3C8 → #7D8694`), viền xám đậm mềm `#474D57` thay vì đen đặc.
  - Đường nhỏ / hẻm (`minor`, `residential`, `service`, `street`, `path`): nâng `minzoom` từ `14.5` lên `15.2` (fade-in `15.2 → 16.0`), đổi sang màu kem xám sáng `#F2E9D5 → #EAE0CB` với viền mảnh `#A89E8C` để hoàn toàn tách biệt với trục chính.
  - Đẩy nhẹ 2 đoạn vệt highlight bờ Đông Sông Hàn vào sâu trong lòng nước hơn để không chạm mỏm bờ.
- **Giảm ~50% mật độ nhà dân khu đông đúc & làm dịu nét** – `frontend/src/components/map/comicTheme.ts`, `frontend/src/components/map/urban-buildings.ts`:
  - Thêm `comicResidentialThinFilter` giữ trọn công trình `>= 14 m` và chỉ vẽ 50% nhà thấp tầng `< 14 m` theo `id % 2 == 0` (đổi xen kẽ màu theo `id % 4 == 0` để vẫn giữ 2 tông `#F4D8AE` / `#FAE8C8`), giảm ~50% polygon/line trên GPU.
  - Nâng `minzoom` nhà dân (`fill: 14.5`, `outline: 14.8`, `shadow: 15.2`), đổi viền sang nâu mực dịu `#5E5042` (`0.35 → 0.85 px`, `opacity <= 0.7`) và bóng sang nâu mờ `#2D241C` (`opacity <= 0.28`, lệch `[2.2, 2.2]`).
- **Tô màu Comic cho tòa nhà cao tầng** – `frontend/src/components/map/comicTheme.ts`, `frontend/src/components/map/urban-buildings.ts`, `frontend/src/components/map/comic-3d.ts`, `frontend/src/components/map/landmark-3d-layer.ts`:
  - Áp `COMIC_TOWER_COLOR` (bảng 6 màu Comic: xanh kính `#74C8F2`, san hô `#FF8A7A`, vàng nắng `#FFD859`, bạc hà `#6ED4B3`, oải hương `#B89BF5`, cam mơ `#FFA96B`) + `fill-extrusion-vertical-gradient: true` cho toàn bộ cao ốc `>= 24 m`.
  - Thêm `styleThuanPhuocOfficesComic` tô 3 sắc `#74C8F2`, `#FFD859`, `#FF8A7A` cho 3 tòa văn phòng `thuan-phuoc-offices.glb`.
- **Chống đen công trình 3D khi nhìn từ trên cao** – `frontend/src/components/map/comic-3d.ts`, `frontend/src/components/map/landmark-3d-layer.ts`:
  - Nâng ngưỡng góc mặc định `edgeAngle` từ `25° → 42°`, giảm `outlineOpacity` tối đa từ `0.78 → 0.42`, nâng nấc tối của toon ramp từ `72 → 108` (`[108, 178, 255]`) và bỏ tạo `LineSegments` lên các chi tiết mảnh dày đa giác (`Thanh_treo`, `Railing`, `Road_marking`, `Dây_văng`, `Đuôi_rồng`, `Light_gold`, `Ochre`).
  - Thêm `comicInkOpacityForZoom` & `updateComicInkForZoom`: ẩn hoàn toàn nét mực 3D khi nhìn từ trên cao (`zoom <= 14.5`, vỏ `BackSide` chỉ hiện từ `zoom >= 15.2`) và hiện dần mảnh thanh khi phóng sát (`14.5 → 16.5`).
- Cập nhật unit test – `frontend/test/comic-map.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ 14/14 pass |
| MapLibre `validateStyleMin` (35 layer gồm đường mới, nhà dân lọc 50%, cao ốc 6 màu) | ✅ 0 lỗi style-spec |
| `npm run lint` (`backend` + `frontend` `tsc --noEmit`) | ✅ pass |
| `node scripts/check-clean.mjs` | ✅ 336 file, không thấy rác |
| `git diff --check` | ✅ pass |
| `GET http://localhost:3000/vi` | ✅ HTTP 200 |
| So sánh ảnh trực quan 4 góc chụp sau chỉnh sửa | ⚠️ Chưa chụp lại trực tiếp trên trình duyệt (chờ người dùng reload kiểm tra thực tế) |

## Chưa xong / vấn đề

- Cần người dùng reload 4 góc chụp thực tế trên trình duyệt để xác nhận độ nhạt đường nhỏ, mật độ nhà dân khu Hải Châu, màu sắc cao ốc và độ sạch của Cầu Rồng khi nhìn từ trên cao.

## Việc tiếp theo cho người sau

- Reload `http://localhost:3000/vi` ở 4 góc (nút giao 2 Tháng 9 – Trần Thị Lý, đầu Cầu Rồng, lõi Lê Duẩn – Nguyễn Chí Thanh và góc nhìn trên cao Sông Hàn) để duyệt tinh chỉnh cuối cùng nếu cần.
