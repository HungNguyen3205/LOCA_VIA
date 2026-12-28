# Phân loại Món chính vs Đồ ăn kèm / Gọi thêm trong thực đơn (`menu_items.item_type`)

- **Ngày:** 2026-12-20
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** hung / chưa commit

## Mục tiêu

Tách riêng **Món chính (`main`)** và **Đồ ăn kèm / Gọi thêm (`side`)** trong bảng `menu_items` để AI không lấy đồ ăn kèm (vd `Ram 5k`, `Bánh tráng 5k`) làm món chính khi gợi ý/lọc ngân sách, khoảng giá tự tính không bị tụt xuống giá đồ ăn kèm, và thực đơn hiển thị rõ ràng hơn cho người dùng.

## Đã làm

- **Database:** Thêm migration `backend/db/migrations/014_menu_item_type.sql` bổ sung cột `item_type TEXT NOT NULL DEFAULT 'main' CHECK (item_type IN ('main', 'side'))` vào `menu_items` và đã chạy `npm run db:migrate` trên DB local.
- **Shared & Backend:**
  - Thêm `MenuItemType` (`'main' | 'side'`) vào `shared/src/contracts/places.ts` và build lại `@locavia/shared`.
  - Cập nhật `backend/src/modules/assistant/assistant-catalog.service.ts`: chỉ đưa món `item_type = 'main'` vào `items` (danh sách AI dùng để gợi ý & lọc ngân sách), tách `item_type = 'side'` sang `side_items` — **không cần train lại AI**.
  - Cập nhật `backend/src/modules/places/places.dto.ts`, `places.service.ts` và `place-file-parser.ts`: nhận/lưu/trả `itemType`, tự nhận diện `(ăn kèm)` / `(gọi thêm)` hoặc từ khóa ăn kèm phổ biến khi nạp file CSV, và ưu tiên tính `priceMinVnd` / `priceMaxVnd` / `signatureDish` theo món chính.
- **Frontend:**
  - Thêm nút bật/tắt **Ăn kèm** trên từng dòng thực đơn ở cả 4 nơi: `input/page.tsx`, `ImportPlacesPanel.tsx`, `review/page.tsx`, `FoodPlaceDetailDrawer.tsx`.
  - Tách riêng mục **Gọi thêm / Ăn kèm** bên dưới món chính ở thẻ xem nhanh bản đồ (`PlaceQuickView.tsx`) và trang chi tiết quán (`PlaceDetailScreen.tsx`).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:migrate` (DB local) | ✅ `014_menu_item_type.sql … ok` |
| `npm --prefix shared run build` | ✅ Đạt |
| `npm --prefix backend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |

## Chưa xong / vấn đề

- Các quán đã nhập trước đây có đồ ăn kèm (vd `Ram`, `Bánh tráng` ở *Quán Mì Quảng Bà Bích*) đang có mặc định `main` — Admin có thể mở **Thư viện quán ăn → Xem → Sửa** và bấm bật **Ăn kèm** cho các món đó.
- Khi đẩy lên DB chung (Supabase), cần chạy migration `014_menu_item_type.sql` theo quy trình trưởng nhóm.
