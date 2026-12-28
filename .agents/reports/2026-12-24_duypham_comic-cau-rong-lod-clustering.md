# Cầu Rồng 3D bản Toon (Easter Egg khè lửa 2D) + Phân tầng LOD & Comic Clustering

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

Đưa Cầu Rồng 3D vào hệ sinh thái Comic Zine (vật liệu Toon + Easter Egg chạm đầu rồng khè lửa 2D không dùng particle 3D) và xây dựng hệ thống phân tầng hiển thị 3 ngưỡng zoom (LOD) kèm Comic Clustering để lõi trung tâm Hải Châu đông quán nhưng vẫn thoáng và mượt.

## Đã làm

- **Cầu Rồng 3D bản Toon + Easter Egg khè lửa 2D** – `frontend/src/components/map/comic-3d.ts`, `frontend/src/components/map/landmark-3d-layer.ts`, `frontend/public/landmarks/dragon-fire.svg`, `frontend/src/components/map/MapView.tsx`, `frontend/src/app/comic.css`, `frontend/messages/vi.json`, `frontend/messages/en.json`:
  - Giữ tệp `frontend/public/landmarks/cau-rong.glb` (`245 KB`, đã căn chuẩn hai bờ sông — repo chưa có tệp tên riêng `cau-rong-da-nang.glb`) đi qua `styleDragonBridgeComic` rồi `applyComicStyle`: thân/đầu rồng vàng rực `#FFC928` (vây `#FFE066`, bóng vảy `#E08C14`), vỉa hè đỏ san hô `#EC5B49`, lan can xanh ngọc `#27B59B`, viền mực `#141414`.
  - Tạo sprite lửa truyện tranh 2D thuần SVG (`dragon-fire.svg`, `1,36 KB`, 0 particle 3D) gắn tại tọa độ đầu rồng `DRAGON_HEAD_COORDS` (`[108.2252, 16.06109]`). Khi người dùng chạm vào phần đầu rồng (`isDragonHeadHit`), bật hiệu ứng lửa 2D cùng khung nổ `"KHÈ LỬA!!"` (`map.dragonFireBurst`) trong 2 giây rồi tự tắt (có hỗ trợ `prefers-reduced-motion` và chặn `dblclick` zoom khi chạm đầu rồng).
  - Thêm preset xem nhanh `?preview=dragon-bridge`.
- **Phân tầng hiển thị 3 ngưỡng zoom (LOD) & Comic Clustering** – `frontend/src/components/map/comicTheme.ts`, `frontend/src/components/map/comic-pilot.ts`, `frontend/src/components/map/MapView.tsx`, `frontend/src/app/comic.css`:
  - `zoom < 14` (`overview`): chỉ hiển thị cầu 3D bản Toon, tòa nhà biểu tượng và stencil tên quận (`HẢI CHÂU`, `SƠN TRÀ` ở layer `pilot-district-stencils`, `minzoom: 11.5`); ẩn toàn bộ sticker quán lẻ, cụm quán ăn, Comic SFX (`pilot-food-sounds`), stencil khu nhỏ (`pilot-ground-prints`), sticker trang trí Bờ Đông (`east-bank-dish-stickers`) và Micro-Doodle (`pilot-doodles`).
  - `zoom 14 – 15.5` (`cluster`): `buildComicLodItems` gom cụm quán ăn thành huy hiệu hình tròn màu vàng `#FFE033` viền đen dày `2.5px` + bóng cứng `4px 4px 0 #141414` (hiển thị dạng `12+`, `25+` qua `formatClusterBadge`); bấm vào cụm sẽ `easeTo` phóng mượt vào vùng đó (`zoom >= 15.85`).
  - `zoom >= 15.5` (`detail`): bung chi tiết từng sticker món ăn 2.5D cho toàn bộ quán ở chế độ Comic (gồm cả lõi Hải Châu), Comic SFX (`minzoom: 15.5`, bổ sung 2 SFX ở lõi Hải Châu), tên đường nhánh (`highway-name-minor` / `highway-name-path` `minzoom: 15.5`) và Micro-Doodle vỉa hè (`minzoom: 15.5`).
- Bổ sung unit test trên `cau-rong.glb` thật (`#FFC928`, đỏ san hô, xanh ngọc, viền mực `#141414`, hit-test đầu rồng) và 3 ngưỡng LOD / Comic Clustering (`12+`, `25+`) – `frontend/test/comic-map.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ 14/14 pass |
| MapLibre `validateStyleMin` (31 layer Comic + LOD) | ✅ 0 lỗi style-spec |
| `npm run lint` (`backend` + `frontend` `tsc --noEmit`) | ✅ pass |
| `node scripts/check-clean.mjs` | ✅ 335 file, không thấy rác |
| `git diff --check` | ✅ pass |
| `GET http://localhost:3000/vi` | ✅ HTTP 200 |
| Kiểm tra trực quan trên Chrome & chạm thử đầu rồng / cụm quán trên điện thoại thật | ⚠️ Chưa kiểm tra trực quan trong phiên này (Chrome DevTools remote port chưa mở; máy cục bộ chưa cài PostgreSQL nên `/api/places` trả `503` — cần kiểm tra trực tiếp huy hiệu cụm với danh sách quán thật khi DB chạy) |

## Chưa xong / vấn đề

- Chưa duyệt trực quan trên trình duyệt và điện thoại thật hướng phun lửa 2D khi xoay bản đồ 360° ở nhiều góc bearing khác nhau.
- Cần test end-to-end huy hiệu cụm (`12+`, `25+`) và thao tác chạm cụm `easeTo` khi PostgreSQL chạy và có đủ danh sách quán ở lõi Hải Châu.

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi?preview=dragon-bridge` để xem Cầu Rồng bản Toon và chạm vào đầu rồng phía Tây (hướng Đường Nguyễn Văn Linh) để thử hiệu ứng `"KHÈ LỬA!!"` 2 giây.
- Thu phóng qua 3 ngưỡng `zoom 13 → 14.5 → 16` để đối chiếu chuyển tầng LOD (stencil `HẢI CHÂU` / `SƠN TRÀ` → huy hiệu cụm vàng `#FFE033` → sticker 2.5D + SFX + tên đường nhánh + Micro-Doodle).
