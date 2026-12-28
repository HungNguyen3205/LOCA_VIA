# Tích hợp mô hình 3D Cầu Trần Thị Lý (GLB) lên bản đồ MapLibre

- **Ngày:** 2026-12-16
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Đưa file mô hình 3D `tran-thi-ly-bridge.glb` (~195 KB, 2.676 tam giác, glTF 2.0) trực tiếp lên giao diện bản đồ MapLibre v5 bằng Custom WebGL Layer + Three.js, đúng toạ độ và hướng cầu bắc qua sông Hàn, vẫn giữ icon SVG 2D làm fallback.

## Đã làm

- Thêm tài sản 3D nhẹ (199.344 bytes) theo đúng quy ước tên cột mốc – `frontend/public/landmarks/cau-tran-thi-ly.glb`
- Thêm `three` và `@types/three` cho `@locavia/frontend` – `frontend/package.json`, `pnpm-lock.yaml`
- Tạo Custom WebGL Layer dùng chung WebGL context của MapLibre v5 (`defaultProjectionData.mainMatrix`, lazy-load `three` + `GLTFLoader`, không gọi `triggerRepaint()` liên tục trong vòng lặp render, tự đồng bộ viewport khi đổi kích thước và dọn tài nguyên khi unmount) – `frontend/src/components/map/landmark-3d-layer.ts`
- Mở rộng kiểu `Landmark` thêm cấu hình `model3d` tuỳ chọn (hỗ trợ tỷ lệ riêng theo trục `metersPerUnit` / `heightScale` / `widthScale` và `lowerDeck` để hạ khoảng sáng gầm cầu sát mặt nước); căn Cầu Trần Thị Lý nối liền hai bờ sông Hàn (`16.05018, 108.22932`, góc `188.1°` đặt nhịp dây văng dài hướng về bờ Tây Hầm chui Cầu Trần Thị Lý và tháp nghiêng phía bờ Đông, dài ~571 m, rộng ~35.4 m, gầm cầu ~9–13 m, tháp ~138 m) – `frontend/src/components/map/landmarks.ts`
- Gắn lớp 3D vào `MapView`, bật `canvasContextAttributes: { antialias: true }`, ẩn sprite 2D bằng `setAttribute('data-has-3d', 'true')` sau khi tải xong GLB (khắc phục lỗi `dataset.has3d` sinh `data-has3d` không khớp CSS) nhưng vẫn giữ nhãn tên đặt gọn dưới cầu và SVG dự phòng khi lỗi – `frontend/src/components/map/MapView.tsx`, `frontend/src/app/globals.css`
- Thêm chế độ xoay 360° trên bản đồ: nút `360°` góc phải dưới (tự nâng góc nghiêng 3D lên 52° và nâng `maxPitch` lên 68°), kéo trực tiếp chuột trái / 1 ngón để xoay 360° & nghiêng (vẫn giữ pinch-zoom 2 ngón), thanh điều khiển nổi gồm tự xoay 360° (Phát/Dừng), xoay nhanh ±45°, la bàn hiển thị góc & đặt lại hướng Bắc, phím `Esc` thoát nhanh, la bàn nổi ngoài chế độ 360° khi góc xoay lệch – `frontend/src/components/map/MapView.tsx`, `frontend/src/components/map/MapScreen.tsx`, `frontend/src/app/globals.css`, `frontend/messages/vi.json`, `frontend/messages/en.json`
- Thêm mô hình 3D Cầu Rồng chuẩn tỷ lệ 1:1 mét (`288,8 KB` thô / `81,2 KB` gzip, `7.504` tam giác, `17` mesh, `0` texture, dài `700 m`, rộng `38 m`, căn giữa lòng sông `16.06115, 108.22707` nối Nguyễn Văn Linh ↔ Võ Văn Kiệt, góc `181.9°` quay đầu rồng về phía đường Nguyễn Văn Linh theo yêu cầu) và bật lọc khung nhìn `map.getBounds()` kèm đệm `0.01°` trong lớp 3D để không vẽ các công trình ngoài màn hình trên điện thoại – `frontend/public/landmarks/cau-rong.glb`, `frontend/src/components/map/landmarks.ts`, `frontend/src/components/map/landmark-3d-layer.ts`
- Thêm mô hình 3D Cầu sông Hàn chuẩn tỷ lệ 1:1 mét (`289,4 KB` thô / `62,7 KB` gzip, `6.376` tam giác, `21` mesh, `0` texture, dài `510 m`, rộng `24 m`, cao `60 m`, căn đúng tâm nhịp quay OSM `16.07215, 108.22683` nối cân hai bờ Bạch Đằng ↔ Trần Hưng Đạo, góc `+7.8°`) – `frontend/public/landmarks/cau-song-han.glb`, `frontend/src/components/map/landmarks.ts`
- Tạo watcher tự động đồng bộ từ `C:\3D-Asset-Studio\storage\exports` (`npm run landmarks:watch` / `npm run landmarks:sync`): tự chọn bản mới nhất (`-v2 > -v1`), kiểm tra header `glTF` & giới hạn `≤ 1 MB` (bỏ qua file `*-chi-tiet.glb`), copy vào `frontend/public/landmarks/`, sinh `landmarks-synced.json` kèm hash chống cache và nạp lại lớp 3D live trong `MapView` (đã tự kéo `cau-rong-locavia-v2/cau-rong.glb` 240,1 KB) – `scripts/watch-3d-exports.mjs`, `package.json`, `frontend/src/components/map/landmarks-synced.json`, `frontend/src/components/map/landmarks.ts`, `frontend/src/components/map/MapView.tsx`
- Căn lại toàn bộ 4 cây cầu kết thúc **đúng mép đường ven sông** (không còn đè lên đường Bạch Đằng, Trần Hưng Đạo, Như Nguyệt, Lê Văn Duyệt): Cầu sông Hàn `423 m` (`0.83`), Cầu Rồng `595 m` (`0.85`), Cầu Trần Thị Lý `518 m` (`2.16`), Cầu Thuận Phước `891 m` tại tâm `16.09534, 108.22096` với góc thẳng OSM `+27.75°` (`0.48`) – `frontend/src/components/map/landmarks.ts`, `docs/landmarks-3d-spec.md`
- Thay Chùa Linh Ứng sang bản chi tiết `chua-linh-ung-chi-tiet.glb` (`11,09 MB`, `536.624` tam giác), ánh xạ `chua-linh-ung → linh-ung` tránh trùng 2 cột mốc và cập nhật `PREFERRED_EXPORTS` trong watcher – `frontend/public/landmarks/chua-linh-ung-chi-tiet.glb`, `frontend/src/components/map/landmarks.ts`, `scripts/watch-3d-exports.mjs`
- Thêm nút đóng (`X`) cho thông báo lỗi máy chủ trên bản đồ và bật cờ local `NEXT_PUBLIC_HIDE_SERVER_ERROR=true` trong `frontend/.env.local` (đã `.gitignore`) để không che bản đồ khi dev 3D không có PostgreSQL – `frontend/src/components/map/MapScreen.tsx`, `frontend/messages/{vi,en}.json`, `frontend/.env.local`
- Tạo tài liệu đặc tả kỹ thuật chuẩn cho việc dựng các mô hình 3D `.glb` Đà Nẵng (hệ trục, bảng toạ độ/kích thước OSM, tỷ lệ cầu, ánh sáng, vật liệu, hiệu năng và lệnh kiểm tra) – `docs/landmarks-3d-spec.md`
- Cập nhật ghi chú tài sản & kiến trúc bản đồ – `frontend/public/landmarks/README.md`, `.agents/PROJECT.md`

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` | ✅ Pass (`backend` + `frontend` `tsc --noEmit` đều không lỗi) |
| Kiểm tra ma trận biến đổi Mercator bằng Node (`three` + `maplibre-gl`) | ✅ Hai đầu cầu nối kín hai bờ sông Hàn (`westEnd 108.22668, 16.04982` → `eastEnd 108.23196, 16.05054`, dài ~571 m, rộng ~35.4 m, mặt đường cao ~13 m trên mặt nước, đỉnh tháp ~138 m) |
| HTTP dev server (`GET /vi`, `cau-tran-thi-ly.glb`, `cau-rong.glb`, `cau-song-han.glb`) | ✅ Đều trả `200`, đủ `199344` bytes (Cầu Trần Thị Lý), `245848` bytes (Cầu Rồng v2) và `296320` bytes (Cầu sông Hàn) |
| `node scripts/check-clean.mjs` | ❌ Báo 1 cảnh báo duy nhất: `frontend/public/landmarks/chua-linh-ung-chi-tiet.glb` > 1 MB (`11,09 MB` – đúng theo yêu cầu dùng bản chi tiết; cần nén/giảm lưới < 1 MB hoặc ignore trước khi commit) |
| Chụp màn hình kiểm tra trực quan qua Chrome DevTools | ⚠️ Chưa thực hiện tự động được vì Chrome trên máy chưa bật `chrome://inspect/#remote-debugging` (thiếu `DevToolsActivePort`). Cần người dùng mở lại `http://localhost:3000/vi` xem trực quan |
| `npm run build` | ⚠️ Chưa chạy để tránh ghi đè `.next/` khi `npm run dev` đang chạy trên máy |

## Chưa xong / vấn đề

- `frontend/public/landmarks/chua-linh-ung-chi-tiet.glb` có dung lượng **`11,09 MB`** (`536.624` tam giác), vượt giới hạn `1 MB` của `scripts/check-clean.mjs` và sẽ nặng khi tải/vẽ trên điện thoại — nên giảm lưới/nén (Draco/Meshopt hoặc xuất bản < 500 KB) trước khi commit lên git.
- Cầu Thuận Phước gốc dài `1.856,5 m` đang phải co trục X bằng `metersPerUnit: 0.48` để vừa đúng đoạn sông `891 m` (Như Nguyệt ↔ Lê Văn Duyệt); nếu xuất lại file mới đúng `891 m` theo bảng cập nhật trong `docs/landmarks-3d-spec.md` sẽ đẹp tỷ lệ hơn ở `metersPerUnit: 1`.
- Lưu ý nhóm: trước đây `PROJECT.md` tránh cảnh 3D `three.js` toàn trang để giữ nhẹ; cách hiện tại chỉ lazy-load `three` cho cột mốc GLB chọn lọc, lọc theo khung nhìn (`map.getBounds()`) và có fallback SVG 2D.

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi`, phóng tới khu vực Cầu Trần Thị Lý (phía nam Cầu Rồng) để kiểm tra trực quan góc nhìn, chiều cao, ánh sáng; tinh chỉnh `metersPerUnit` / `rotationDeg` trong `frontend/src/components/map/landmarks.ts` nếu cần.
- Nếu bổ sung thêm cầu/cột mốc 3D khác (vd. Cầu Rồng, Cầu Sông Hàn), đặt file `.glb` nhẹ vào `frontend/public/landmarks/` và khai báo thêm `model3d` trong `LANDMARKS` (không cần viết thêm layer mới).
