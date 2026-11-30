# Giao diện màn hình bản đồ

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Dựng nền tảng giao diện (thư viện, design token, font) và làm đẹp màn hình chính map-first theo phong cách isometric của nhóm. Không dùng Google Maps API.

## Đã làm

- Cài Tailwind CSS v4, class-variance-authority, clsx, tailwind-merge, lucide-react, vaul, motion, @types/geojson – `frontend/package.json`.
- Design token (màu, bo góc, đổ bóng, hiệu ứng) + style marker – `frontend/src/app/globals.css`, `postcss.config.mjs`.
- Font Be Vietnam Pro – `src/app/[locale]/layout.tsx`.
- `components/ui/button.tsx` (kiểu shadcn/ui), `lib/utils.ts` (`cn`, `formatVnd`).
- Bản đồ:
  - `MapScreen.tsx`: điều phối; tìm kiếm không dấu; dữ liệu demo khi backend trống.
  - `MapView.tsx`: marker DOM icon món ăn, gom cụm, bấm cụm để phóng to, tự canh khung theo kết quả lọc.
  - `map-style.ts`: OpenFreeMap tô lại màu kem/xanh, nhà 3D nhạt; dùng MapTiler nếu có key + style.
  - `MapTopBar.tsx`: thanh tìm kiếm + chip lọc 8 món.
  - `PlaceSheet.tsx`: thẻ quán vuốt lên (vaul) gồm giá, đánh giá, Check-in, Chỉ đường (link Google Maps), Chi tiết.
  - `dish-icons.ts`: danh mục món; thiếu PNG thì hiện emoji.
- `BottomNav.tsx`: thanh điều hướng nổi, icon lucide, nền "viên thuốc" trượt theo trang.
- `lib/demo-places.ts`: 10 quán **demo** (tên/địa chỉ giả, gắn nhãn Demo), chỉ dùng khi dev.
- Xoá `PlaceBottomSheet.tsx` cũ. Cập nhật `messages/vi.json`, `en.json`, `.env.example`, `public/icons/dishes/README.md`, `.agents/PROJECT.md` (mục Giao diện).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` | ✅ |
| `npm run check:clean` | ✅ |
| `next build` (frontend) | ✅ |
| Chụp màn hình 390×844 bằng Playwright: bản đồ, bấm marker mở thẻ quán, lọc "Cà phê" | ✅ (đã sửa 2 lỗi: bản đồ cao 0px, marker dồn về góc 0,0) |

## Chưa xong / vấn đề

- Chưa có file icon PNG – đang hiện emoji dự phòng (console báo 404 cho các PNG, bình thường).
- Nút "Vị trí của tôi" mới có giao diện, chưa có chức năng.
- Các trang khác (chi tiết quán, check-in, Hỏi AI, admin…) vẫn là khung trống.
- Chưa thử trên điện thoại thật.

## Việc tiếp theo cho người sau

- Tạo bộ icon PNG theo `frontend/public/icons/dishes/README.md`.
- Làm nút vị trí + trang chi tiết quán theo cùng design token.
