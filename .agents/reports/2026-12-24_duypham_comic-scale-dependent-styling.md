# Tối ưu Scale-Dependent Styling cho bản đồ Comic Zine (chống bệt đen khi zoom xa)

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

Khắc phục hiện tượng "bệt đen" (ink collapse) trên bản đồ Comic Zine ở `zoom < 14.5` bằng cách phân cấp `minzoom`, nội suy độ mờ (`opacity`), độ rộng (`line-width`), màu lòng đường theo zoom và độ dày viền bờ sông cho nhà dân 2D, đường giao thông và mặt nước.

## Đã làm

- Thêm bộ cấu hình Scale-Dependent Styling dùng chung (`COMIC_RESIDENTIAL_STYLE`, `COMIC_ROAD_TIERS`, `comicRoadWidth`, `addComicRoads`) và cập nhật `applyComicTheme` – `frontend/src/components/map/comicTheme.ts`
  - **Nhà dân 2D (< 24 m):** tách `minzoom` và fade-in cho `fill` (`14.2`, opacity `0 → 1` tới `15.0`), `outline` (`14.5`, width `0.4 → 1.1px` tới `16.5`, opacity `0 → 1` tới `15.2`), `shadow` (`14.8`, opacity `0 → 1` tới `15.6`, `fill-translate` `[1,1] → [3,3]`).
  - **Đường giao thông 3 cấp (ẩn toàn bộ layer đường gốc OpenFreeMap ở chế độ Comic để tránh hẻm/path lọt ra dưới `14.5`):**
    - Đường hẻm & nội bộ (`minor`, `residential`, `service`, `street`, `living_street`, `unclassified`, `track`, `path`): `minzoom: 14.5` cho cả lòng đường lẫn casing đen, fade-in opacity `14.5 → 15.2`.
    - Đường cấp trung (`secondary`, `tertiary`): `minzoom: 12.8`, lòng đường mảnh `1.0–1.25px` ở zoom `12.8–13`, casing đen chỉ bật từ `minzoom: 13.8`.
    - Đường trục chính (`motorway`, `trunk`, `primary`): hiện mọi zoom, zoom `11–13` lòng đường `1.5–3px` + casing mỏng hơn (`+1px` tổng hai bên); màu sáng `#FFFDF5` ở `zoom <= 13.5`, nội suy mượt sang `#2B2D33` từ `14.0 → 14.8`.
    - Tắt toàn bộ lớp vạch kẻ đứt (`line-dasharray` của tim đường & đường sắt) dưới `zoom 14.5`.
  - **Zoom xa (`zoom < 14.5`):** giữ nền sáng `#FFF6E0`, công viên `#8CE64C`, sông/biển `#3FC5E8` kèm nét sóng `comic-wave-print` (`minzoom: 10`), viền bờ sông `comic-bank` mỏng `0.8px` khi zoom xa và tăng lên `1.5px` từ `zoom >= 14.5`.
- Nối `addUrbanRoads` ở chế độ Comic sang `addComicRoads` (giữ nguyên chế độ Classic `?theme=classic`) – `frontend/src/components/map/map-style.ts`
- Áp dụng `COMIC_RESIDENTIAL_STYLE` cho cả nhà dân vector (`residential-*`) và nhà bổ sung Thuận Phước (`thuan-phuoc-residential-*`), hạ ngưỡng nạp `loadNeighborhood` về `14.2` – `frontend/src/components/map/urban-buildings.ts`
- Bổ sung kiểm thử tự động xác minh toàn bộ ngưỡng `minzoom`, opacity, width, color và translate – `frontend/test/comic-map.test.mjs`

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ Pass 9/9 (gồm test mới `Comic scale-dependent styling prevents ink collapse below zoom 14.5`) |
| Kiểm tra bằng `@maplibre/maplibre-gl-style-spec` (`validateStyleMin`) | ✅ 0 lỗi cú pháp biểu thức MapLibre v5 (`fill-translate`, `line-width`, `line-opacity`, `line-color`) |
| `npm run lint` | ✅ Pass (`backend` + `frontend` `tsc --noEmit`) |
| `node scripts/check-clean.mjs` & `git diff --check` | ✅ Pass (không phát sinh rác hay lỗi khoảng trắng) |
| Kiểm tra trực quan trên trình duyệt | ⚠️ Chưa tự chụp ảnh trên Chrome (cần người dùng F5 `http://localhost:3000/vi` xem trực tiếp ở zoom 11–16) |

## Chưa xong / vấn đề

- Cần người dùng mở lại bản đồ ở mức zoom xa (`11–14`) và cận cảnh (`14.5–17`) để xác nhận độ tương phản của đường trục chính (`#FFFDF5` hay muốn chuyển sang `#FFE97D`) và độ mượt khi phóng to.

## Việc tiếp theo cho người sau

- Kiểm tra trực quan cả desktop và điện thoại thật khi kéo zoom mượt từ `12 → 16`; tinh chỉnh màu đường cấp trung / trục chính nếu muốn nổi hơn trên nền `#FFF6E0`.
