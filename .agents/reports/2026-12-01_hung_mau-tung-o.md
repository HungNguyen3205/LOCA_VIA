# Thêm màu cho từng ô

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Giao diện sinh động hơn: mỗi ô/chip/marker có màu riêng thay vì cùng màu trắng/cam.

## Đã làm

- `components/map/dish-icons.ts`: mỗi món có `color` (đậm) + `soft` (pastel); hàm `dishVars()` gắn biến CSS `--dish`, `--dish-soft`.
- Chip lọc (`MapTopBar.tsx`): chưa chọn → nền pastel + chữ màu món; đang chọn → nền đậm + chữ trắng; "Tất cả" dùng nền chuyển màu cam → hồng → tím.
- Marker (`MapView.tsx`, `globals.css`): nền bong bóng pastel, chân ghim màu đậm, viền màu món khi chọn; bong bóng cụm chuyển màu cam → hồng.
- Thẻ quán (`PlaceSheet.tsx`): ô ảnh + nhãn tên món theo màu món; ô Giá (vàng, 💰), ô Đánh giá (hồng, 💬).
- Bottom nav: mỗi mục một màu (icon luôn có màu, nền "viên thuốc" cùng màu khi chọn).
- Token mới trong `globals.css`: `sun-soft`, `berry(-soft)`, `grape(-soft)`, `sky(-soft)`, `leaf-deep`. Cập nhật `.agents/PROJECT.md`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` | ✅ |
| `npm run check:clean` | ✅ |
| `next build` (frontend) | ✅ |
| Chụp màn hình giả lập iPhone 13: bản đồ, thẻ quán, chip đang chọn (Mì Quảng, Bún chả cá) | ✅ chữ trắng đọc rõ trên nền đậm |

## Chưa xong / vấn đề

- Màu chọn theo cảm quan + kiểm tra tương phản; nhóm thiết kế có thể chỉnh lại trong `dish-icons.ts` / `globals.css`.

## Việc tiếp theo cho người sau

- Khi thêm món mới vào `DISHES`, chọn cặp `color`/`soft` theo quy ước trong `.agents/PROJECT.md`.
