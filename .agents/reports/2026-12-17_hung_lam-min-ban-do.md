# Làm đẹp bản đồ: bỏ khối nhà, bảng màu mới, bản đồ tối

- **Ngày:** 2026-12-17
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Người dùng thấy bản đồ "xấu, chuối": khối nhà 3D và nhà phố tự sinh rải khắp nơi, mép răng cưa, nhìn rối. Yêu cầu bỏ các khối này rồi làm hết các hướng làm đẹp đã đề xuất.

## Đã làm

- Bỏ nhà phố tự sinh và khối 3D. `buildings.ts` từ 366 dòng còn khoảng 30: chỉ vẽ nền nhà thật OSM dạng mảng phẳng có viền mảnh, hiện dần từ zoom 15 – `frontend/src/components/map/buildings.ts`
- Style nền riêng Locavia – `map-style.ts`:
  - Bảng màu **sáng**: nền ngà `#f8f3e8`, đường trắng có viền ấm, công viên và nước dịu.
  - Bảng màu **tối**: xanh đen ấm `#1d222c`, chữ sáng.
  - `applyLocaviaTheme(map, theme)` gọi lại được để đổi sáng ↔ tối mà không tải lại bản đồ.
  - Chữ có viền mềm cùng màu nền (`text-halo`); tên đường lớn và thành phố đậm hơn, tên sông hồ màu xanh.
  - Ẩn tên đường mòn; tên kiệt/hẻm chỉ hiện từ zoom 16,5 (trước là 15, rất rối).
- Nút **bản đồ sáng/tối** (mặt trăng/mặt trời) trong cột nút bên phải. Mặc định theo chế độ tối của máy; nhớ lựa chọn trong `localStorage` (`locavia:map-theme`). Chuỗi `map.themeDark` / `map.themeLight` vi/en – `MapScreen.tsx`, `MapView.tsx`, `messages/*.json`
- Marker quán gọn hơn – `globals.css`:
  - Bong bóng 56 → 48 px, viền 3 px.
  - Bóng mềm nhuốm màu món (`color-mix`) thay bóng xám.
  - Marker cụm nhỏ lại, có quầng màu nhạt.
- Khử răng cưa canvas (`canvasContextAttributes: { antialias: true }`).
- Không đổi sang MapTiler/Stadia: cần đăng ký key và có hạn mức. Code vẫn hỗ trợ sẵn qua `NEXT_PUBLIC_MAPTILER_KEY` + `NEXT_PUBLIC_MAPTILER_STYLE` khi nhóm muốn.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint --prefix frontend` | ✅ |
| `node scripts/check-clean.mjs` | ✅ |
| Playwright chụp sáng/tối × nhìn thẳng z16.2 / nghiêng z15.4 / toàn thành phố z13.6 | ✅ không lỗi trang, không còn khối nhà |

## Chưa xong / vấn đề

- Ở bản đồ tối, thanh tìm kiếm và thanh điều hướng (kính mờ màu kem) nhìn hơi xám. Giao diện app hiện chỉ có bản sáng.

## Việc tiếp theo cho người sau

- Nếu làm dark mode cho cả app thì cho thanh tìm kiếm/điều hướng đổi theo `data-theme` của bản đồ.
