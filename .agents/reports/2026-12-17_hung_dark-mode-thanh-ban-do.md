# Dark mode cho thanh tìm kiếm, nút bản đồ và thanh điều hướng

- **Ngày:** 2026-12-17
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit)

## Mục tiêu

Khi bật bản đồ tối, thanh tìm kiếm, chip lọc, nút bên phải và thanh điều hướng dưới vẫn màu kem nên nhìn xám đục. Yêu cầu cho các thanh này đổi sang tối theo.

## Đã làm

- `MapScreen.tsx` gắn `data-map-theme="light|dark"` lên `<html>` khi đang ở màn bản đồ và gỡ khi rời màn. Các trang khác không bị ảnh hưởng.
- Gắn class `map-chrome` cho các khối:
  - thanh tìm kiếm và chip (`MapTopBar.tsx`)
  - cột nút bên phải (`MapScreen.tsx`)
  - thanh điều hướng (`BottomNav.tsx`)
- `globals.css`: khi tối, ghi đè token màu ngay trong `.map-chrome`. Các class sẵn có (`bg-card`, `text-ink`, `text-muted`, `bg-*-soft`…) tự đổi theo, không phải sửa từng component.
  - Nền kính tối `rgb(29 34 44 / .72–.82)`, viền trắng 8%.
  - Chữ sáng; màu nhấn (sky, grape, berry, leaf) sáng hơn cho đủ tương phản.
  - Nền mục đang chọn ở thanh điều hướng là màu trong suốt.
  - `color-scheme: dark` cho ô chọn "Khu vực".
  - Hộp ghi nguồn bản đồ chuyển tông tối.
- Chip món ăn giữ màu pastel riêng của từng món (nổi trên nền tối).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint --prefix frontend` | ✅ |
| Playwright chụp tối và sáng (nhìn thẳng, nghiêng, toàn thành phố) | ✅ tối đổi đúng, sáng giữ nguyên, không lỗi trang |

## Chưa xong / vấn đề

- Thẻ quán (PlaceSheet), thông báo lỗi và khung chat AI mở trên bản đồ vẫn màu sáng.

## Việc tiếp theo cho người sau

- Muốn tối thêm cho thẻ quán thì chỉ cần thêm class `map-chrome` vào khối gốc của nó.
