# Hoàn thiện Comic Zine Sông Hàn, Cầu Sông Hàn (Easter Egg quay 90°) và Bờ Đông

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

Áp dụng đúng chuẩn Comic Zine Giai đoạn 1 cho toàn bộ mặt Sông Hàn, Cầu Sông Hàn (bản Toon + dây văng hồng/vàng + Easter Egg bấm 5 lần quay nhịp giữa 90°) và trục Bờ Đông (`PHẠM VĂN ĐỒNG` – `NGÔ QUYỀN` – `SƠN TRÀ`).

## Đã làm

- **Trang trí mặt Sông Hàn không tốn shader** – `frontend/public/landmarks/han-river-waves.svg`, `frontend/src/components/map/comicTheme.ts`:
  - Tạo pattern SVG nhẹ (`1,3 KB`, `256×256`) nét sóng gợn mực đen rất thưa kèm vài nét sáng mảnh phủ lên layer nước `#3FC5E8` qua `fill-pattern` (`comic-wave-print`).
  - Thêm source `han-river-highlights` và layer `comic-han-highlights` vẽ các vệt highlight uốn lượn màu hồng `#FF2E7E` và trắng `#FFFFFF` sát hai mép bờ Sông Hàn (tọa độ trích từ vector tile OpenFreeMap z14).
  - Thêm kiểu chữ nét cọ đậm (`brushLettering`) cho nhãn `SÔNG HÀN` chạy dọc toàn trục lòng sông (`comic-han-label`, `minzoom: 12.8`) và nhãn `CẦU SÔNG HÀN` dọc lòng sông ngay sát cầu (`comic-han-bridge-label`, `minzoom: 13.5`); ẩn nhãn DOM tĩnh trùng tên trên `cau-song-han` khi 3D đã nạp ở chế độ Comic.
- **Cầu Sông Hàn bản Toon + Easter Egg quay cầu 90°** – `frontend/src/components/map/comic-3d.ts`, `frontend/src/components/map/landmark-3d-layer.ts`, `frontend/src/components/map/MapView.tsx`, `frontend/src/app/comic.css`, `frontend/messages/vi.json`, `frontend/messages/en.json`:
  - Thêm `styleHanBridgeComic` tạo dải màu nhấn vàng `#FFE033` (dây văng trong `Sun_gold`) và hồng `#FF2E7E` (dây văng ngoài `Amber`) trên `Dây_văng` trước khi chạy `applyComicStyle`.
  - Thêm `setupHanBridgeSwing` tách pivot `HanBridgeSwingPivot` đúng tâm trụ xoay (`(-8.349, -0.507)` sau `fitRiverCrossing`) và xoay mượt `Nhịp_quay` góc 90° bằng Tween/Lerp độc lập tần số quét (chỉ gọi `triggerRepaint()` khi đang chuyển động, 0% CPU khi đứng yên).
  - Thêm `isHanBridgeHit` và `createTapCombo(5, 1500)` trong `MapView.tsx` (kèm chặn `dblclick` zoom khi bấm liên tiếp trên thân cầu): bấm liên tục 5 lần vào Cầu Sông Hàn sẽ xoay nhịp giữa 90°, bật bong bóng truyện tranh `"QUAY SỚM DỮ VẬY NÍ?"` (`map.hanBridgeSwingBubble`) rồi tự đóng lại sau 4 giây.
- **Đồng bộ Bờ Đông (Phạm Văn Đồng – Ngô Quyền – Sơn Trà)** – `frontend/src/components/map/comicTheme.ts`, `frontend/src/components/map/comic-pilot.ts`, `frontend/src/components/map/MapView.tsx`:
  - Gắn nhãn đường phong cách Comic vàng `#FFE033` halo đen `2.5px` cho trục `PHẠM VĂN ĐỒNG` và `NGÔ QUYỀN` (`comic-streets`, `minzoom: 14.0`, khớp cả biến thể có/không tiền tố `Đường` và tên tiếng Anh).
  - Thêm stencil mặt đất `SƠN TRÀ` kèm mũi tên vẽ tay (`icon-pitch-alignment: 'map'`) ở mảng đất trống đông bắc nút giao Phạm Văn Đồng – Ngô Quyền.
  - Mở rộng `inComicZone` gồm cả Bờ Đông (`inEastBank`) để quán thật ở Sơn Trà dùng sticker 2.5D + Focus Pop Gen Z; bổ sung 1 Symbol Layer nhẹ `east-bank-dish-stickers` rải cụm sticker 2.5D Hải sản, Bánh xèo, Chè dọc Phạm Văn Đồng – Ngô Quyền – Trần Hưng Đạo (tự nhường chỗ cho quán thật trong bán kính 110 m, không bịa dữ liệu quán).
  - Rải thêm 12 Micro-Doodle vỉa hè dọc Trần Hưng Đạo – Phạm Văn Đồng – Ngô Quyền dùng chung đúng 1 Sprite Atlas (`thuan-phuoc-doodles.svg`) và 1 Symbol Layer (`pilot-doodles`) từ Giai đoạn 1.
  - Thêm preset xem nhanh `?preview=han-river` cho cụm Cầu Sông Hàn – Bờ Đông.
- Bổ sung unit test trên `cau-song-han.glb` thật (dây văng `#FFE033`/`#FF2E7E`, pivot + Tween/Lerp 90°→0°, combo 5 lần bấm, hit-test cầu) và Bờ Đông (`SƠN TRÀ`, sticker Hải sản/Bánh xèo/Chè, doodles dùng chung atlas) – `frontend/test/comic-map.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ 12/12 pass |
| MapLibre `validateStyleMin` (30 layer Comic + Sông Hàn + Bờ Đông) | ✅ 0 lỗi style-spec |
| `npm run lint` (`backend` + `frontend` `tsc --noEmit`) | ✅ pass |
| `node scripts/check-clean.mjs` | ✅ 333 file, không thấy rác |
| `git diff --check` | ✅ pass |
| `GET http://localhost:3000/vi` | ✅ HTTP 200 |
| Kiểm tra trực quan trên Chrome & bấm thử Easter Egg 5 lần trên điện thoại thật | ⚠️ Chưa kiểm tra trực quan trong phiên này (Chrome DevTools remote port chưa mở) |

## Chưa xong / vấn đề

- Cần mở trình duyệt xem trực tiếp tỷ lệ vệt highlight bờ sông, chữ cọ `SÔNG HÀN` / `CẦU SÔNG HÀN`, và bấm nhanh 5 lần trên Cầu Sông Hàn (desktop + cảm ứng mobile) để duyệt góc nhìn bong bóng `"QUAY SỚM DỮ VẬY NÍ?"` ở nhiều mức zoom/góc nghiêng.

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi?preview=han-river` để kiểm tra mặt Sông Hàn, Cầu Sông Hàn (bấm liên tục 5 lần vào cầu để thử xoay 90° + tự đóng sau 4 giây) và trục `PHẠM VĂN ĐỒNG` – `NGÔ QUYỀN` – `SƠN TRÀ`.
- Tinh chỉnh thêm tọa độ cụm sticker / micro-doodle Bờ Đông nếu cần sau khi xem thực tế trên màn hình điện thoại.
