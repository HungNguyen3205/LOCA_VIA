# Hoàn thiện khu vực thí điểm Comic Zine (Như Nguyệt – Xuân Diệu – Hồ Điều Hòa)

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

Hoàn thiện khu vực thí điểm Comic Zine quanh Đường Như Nguyệt, Đường Xuân Diệu, Đường Đống Đa, Hồ Điều Hòa và cụm cao tầng Thuận Phước làm chuẩn thẩm mỹ và hiệu năng: tiện ích 3D `applyComicStyle`, 3 lớp đồ họa 2D siêu nhẹ, sticker món ăn 2.5D và hiệu ứng "Focus Pop" khi chọn quán.

## Đã làm

- Nâng cấp `applyComicStyle` và thêm `configureComicRenderer` – `frontend/src/components/map/comic-3d.ts`, `frontend/src/components/map/landmark-3d-layer.ts`:
  - Chuyển material sang `THREE.MeshToonMaterial` với `DataTexture` 3 nấc sáng-tối sắc nét (`[72, 158, 255]`, `NearestFilter`), giữ nguyên màu gốc và `map`.
  - Hỗ trợ `outline: 'edges' | 'shell' | 'auto'` (mặc định `auto` trong `landmark-3d-layer.ts`): khối kiến trúc góc cạnh dùng `THREE.EdgesGeometry(geometry, 25)` + `LineBasicMaterial` `#141414`, khối cong mịn tự động dùng vỏ ngược `BackSide` scale `1.02`, hỗ trợ cả `InstancedMesh` và tự giải phóng probe `EdgesGeometry` khi chuyển sang vỏ ngược.
  - Tắt `renderer.shadowMap.enabled = false`, giữ `pixelRatio <= 1.5` trên canvas dùng chung với MapLibre (không gọi `setSize` làm nhân đôi kích thước canvas) và hỗ trợ giới hạn `Math.min(devicePixelRatio, 1.5)` cho renderer độc lập.
  - Hoàn thiện mural Graffiti trên mặt tiền trên cao của tòa tháp 131 m góc Đống Đa – Xuân Diệu (khung truyện tranh, nền halftone, chữ `LOCAVIA` + `ĐÀ NẴNG · ZINE`, giữ unlit để không bị tối ở mọi góc xoay 360°).
- Hoàn thiện 3 lớp đồ họa 2D siêu nhẹ – `frontend/src/components/map/comicTheme.ts`, `frontend/src/components/map/comic-pilot.ts`:
  - Nhãn trục đường chính (`Đường Như Nguyệt`, `Đường Xuân Diệu`, `Đường Đống Đa`, `Đường 3 Tháng 2`): font đậm in hoa nghiêng màu vàng `#FFE033`, halo đen `2.5px` bám dọc tuyến, khớp cả biến thể không có tiền tố `Đường` / không dấu, bật từ `minzoom: 14.5`.
  - Chữ Graffiti / Stencil nằm bẹt trên mặt đất (`icon-pitch-alignment: 'map'`): `HẢI CHÂU`, `HẺM BÍ MẬT`, `KHU ĂN ĐÊM` kèm mũi tên vẽ tay ở các lô đất trống lớn, fade-in từ `minzoom: 15`.
  - Từ tượng thanh Comic SFX (`XÈO XÈO!`, `RỘP RỘP!`, `XÌ XỤP!`, `THƠM NỨC!`): kiểu chữ nghiêng viền mực dày có bóng cứng lệch + viền nhấn `#FF2E7E`, tự động gắn theo cụm quán thật khi có dữ liệu và bổ sung lớp trang trí trên 4 ô phố dân cư khu thí điểm (không bịa dữ liệu quán).
  - Micro-Doodle vỉa hè: dùng 1 Sprite Atlas duy nhất (`frontend/public/landmarks/thuan-phuoc-doodles.svg`, 4 icon: bàn ghế nhựa, cây xanh comic, xe máy, xe đẩy ăn vặt) rải 16 điểm dọc vỉa hè và công viên quanh Hồ Điều Hòa – Như Nguyệt bằng 1 Symbol Layer (`pilot-doodles`).
- Hoàn thiện Sticker món ăn 2.5D & hiệu ứng "Focus Pop" – `frontend/public/landmarks/focus-burst.svg`, `frontend/src/components/map/comic-pilot.ts`, `frontend/src/components/map/MapView.tsx`, `frontend/src/components/map/PlaceSheet.tsx`, `frontend/src/app/comic.css`:
  - Xác nhận toàn bộ 10 sticker `.webp` trong `frontend/public/icons/dishes/comic/` đúng `192×192px` (`6.5–10.9 KB`), thêm bóng cứng lệch + hiệu ứng phóng nhẹ khi chọn.
  - Tạo `focus-burst.svg` làm khung nổ gai màu vàng `#FFE033` có viền đen `#141414` sắc nét và bóng lệch, đi kèm helper `pilotPopCaption` sinh câu ngắn kiểu Gen Z (`"VIEW SÔNG CHILL!"`, `"QUÁN HẺM NGON ĐIÊN!"`, `"GIÒN RỤM ĐỈNH NÓC!"`…) và vẫn ưu tiên bình luận thật ngắn đã duyệt nếu có.
  - Đặt lớp SVG vệt tốc độ manga (`focus-speedlines.svg`) phía sau sticker (`z-index: -1`) và hoàn thiện khung truyện tranh cho `PlaceSheet` (`data-place-sheet`, viền mực đen + bóng cứng cho khung thẻ, ảnh, badge, 4 ô thông tin và nút hành động, giữ nguyên `?theme=classic`).
- Bổ sung unit test cho `applyComicStyle` (khối cong `BackSide` `1.02`, `InstancedMesh`, giới hạn DPR), `foodSoundMarks`, `pilotPopCaption`, `addPilotArt` – `frontend/test/comic-map.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ 11/11 pass |
| MapLibre `validateStyleMin` (`addComicRoads` + `applyComicTheme` + `addPilotArt`) | ✅ 0 lỗi style-spec |
| `npm run lint` (`backend` + `frontend` `tsc --noEmit`) | ✅ pass |
| `node scripts/check-clean.mjs` | ✅ 331 file, không thấy rác |
| `git diff --check` | ✅ pass |
| `GET http://localhost:3000/vi` | ✅ HTTP 200 |
| Kiểm tra kích thước `frontend/public/icons/dishes/comic/*.webp` | ✅ 10/10 file đều `192×192px` (`6.5–10.9 KB`) |
| Kiểm tra hiển thị trực quan trên Chrome & đo FPS 60 trên điện thoại thật | ⚠️ Chưa kiểm tra trong phiên này (Chrome DevTools remote port chưa mở; máy cục bộ chưa cài PostgreSQL nên `/api/places` trả `503` — cần kiểm tra trực tiếp Focus Pop với dữ liệu quán thật khi DB chạy) |

## Chưa xong / vấn đề

- Chưa chụp ảnh đối chiếu trực quan trong trình duyệt và chưa đo FPS thực tế trên điện thoại di động khi xoay 360° quanh cụm Thuận Phước – Như Nguyệt.
- Máy cục bộ chưa có PostgreSQL nên luồng bấm vào sticker quán ăn thật trong khu thí điểm chưa kiểm tra end-to-end với `/api/places`.

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi?preview=thuan-phuoc-urban` và `?preview=nhu-nguyet` trên Chrome/điện thoại để duyệt tỷ lệ chữ đường, stencil mặt đất, Comic SFX, micro-doodle và mural tòa tháp.
- Khi có DB chạy với quán thật trong vùng Thuận Phước (`108.213..108.225, 16.082..16.097`), bấm chọn quán để kiểm tra trực quan Focus Pop (`focus-burst.svg` + `focus-speedlines.svg` + `PlaceSheet` khung truyện tranh) trên cả màn hình `320px` và desktop.
