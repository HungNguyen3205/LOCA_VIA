# Bước 1: thẻ quán trên điện thoại thu gọn được (3 nấc), camera theo bảng

- **Ngày:** 2026-12-18
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – xếp chồng lên thay đổi chưa commit của [bố cục khám phá responsive](2026-12-17_hung_bo-cuc-kham-pha-responsive.md))

## Mục tiêu

Bước 1 trong 6 bước cải thiện giao diện: thẻ quán trên điện thoại có 3 nấc (thu gọn / xem nhanh / mở rộng), tách tóm tắt với chi tiết, camera bản đồ khớp với nấc của bảng. Desktop giữ nguyên.

Ghi chú: `PlaceSheet.tsx` (vaul) đã được thay ở lần trước bằng `MobileSheet.tsx` + `PlaceQuickView.tsx`. Bước này sửa tiếp trên hai file đó, không tạo lại `PlaceSheet`.

## Đã làm

- **`MobileSheet.tsx`:**
  - Thêm chế độ `place` (thẻ một quán) bên cạnh `list`.
  - Nấc thẻ quán tính theo **chiều cao khả dụng** (màn hình trừ thanh điều hướng đáy và safe-area):
    - **thu gọn:** bằng phần tóm tắt **đo thật**, giới hạn 140–200px
    - **xem nhanh:** 50%
    - **mở rộng:** 84%
  - Báo chiều cao các nấc lên trên (`onHeights`).
  - Báo "đã dừng" (`onSettle`) chỉ khi hiệu ứng xong, không báo trong lúc kéo.
  - Vuốt xuống quá nấc thu gọn → đóng thẻ, danh sách về nấc thu gọn.
  - Tay nắm có nhãn truy cập theo nấc kế tiếp ("Mở rộng / Thu gọn thẻ quán").
  - Tôn trọng giảm chuyển động.
- **`PlaceQuickView.tsx`:**
  - Tách bản điện thoại thành hai phần. Bản desktop giữ nguyên, chỉ gom code dùng chung (ảnh, tải thực đơn).
  - `PlaceSheetSummary`, nằm ở đầu bảng (kéo được, luôn thấy):
    - tên quán (tối đa 2 dòng), món · giá (nếu có)
    - **Chỉ đường** (nút chính) + Check-in, nút đóng
    - Mở thẻ → focus vào tên quán.
  - `PlaceSheetDetails`, cuộn bên dưới:
    - ảnh / hình minh họa có nhãn; tên đầy đủ nếu tóm tắt bị cắt
    - món đặc trưng, địa chỉ, giá / giờ hôm nay / đánh giá / khoảng cách
    - đặc trưng địa phương, "Xem chi tiết quán"
    - **thực đơn**: dài thì hiện 6 món + nút "Xem cả thực đơn (n món)"
  - Thiếu dữ liệu vẫn ghi "Chưa có thông tin" / "Chưa có đánh giá".
- **`MapScreen.tsx`:**
  - Chạm marker → thẻ **thu gọn**. Chọn từ danh sách hoặc từ AI → **xem nhanh**. Đang xem quán khác thì giữ nấc (mở rộng hạ về xem nhanh).
  - Đóng thẻ → trả focus về marker / thẻ danh sách đã mở.
  - Phần bản đồ bị che lấy từ chiều cao **đo thật** của nấc hiện tại, không còn dùng số cố định.
  - Dock nằm ngay trên bảng ở nấc thu gọn và ẩn khi bảng mở cao hơn.
- **`MapView.tsx`:**
  - Thêm `controls.reveal(id)` và prop `revealOnSelect`. Điện thoại: chỉ chỉnh camera khi bảng đã dừng (`onSettle`), không chỉnh khi đang kéo.
  - Vị trí đặt quán tính theo chiều cao **thật** của marker (phóng gần có icon cửa hàng + bong bóng). Đã thấy rõ thì giữ nguyên camera.
  - Desktop vẫn bay ngay khi chọn như cũ.
- **`MapDock.tsx`:**
  - Thêm prop `style`.
  - Sửa lỗi hydration: `initial` của hiệu ứng phụ thuộc giảm chuyển động nên server và trình duyệt vẽ khác nhau. Lỗi này có từ lần trước.
- **Chuỗi vi/en mới:** `map.closePlace`, `map.expandPlace`, `map.collapsePlace`, `place.menuAll`, `place.menuLess`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npx tsc --noEmit` (frontend) | ✅ |
| `node scripts/check-clean.mjs` | ✅ |
| Playwright 320×640 và 390×844 (cảm ứng): chạm marker → thu gọn → xem nhanh → mở rộng → đóng; quán tên dài, quán thiếu giá/giờ, quán thực đơn dài (12 món); vuốt xuống để đóng | ✅ xem bảng số đo dưới, không tràn ngang, không lỗi trang |
| Desktop 1440×900: chọn quán từ danh sách → xem nhanh ở bảng trái, link Chỉ đường/Check-in/Chi tiết đúng, quay lại danh sách | ✅ không đổi so với trước |
| 390×844 bản tối + tiếng Anh + giảm chuyển động | ✅ không lỗi; lỗi hydration của dock đã hết (5 lần chạy lại: 0 lỗi) |

Số đo thật (phần bảng nhìn thấy, chưa tính 84px đệm cho thanh điều hướng):

| Màn | Thu gọn | Xem nhanh | Mở rộng | Marker thấy ở thu gọn / xem nhanh |
|---|---|---|---|---|
| 320×640 | 140px | 278px (50%) | 467px (84%) | ✅ / ✅ |
| 390×844 | 140px | 380px (50%) | 638px (84%) | ✅ / ✅ |

Nút "Chỉ đường" luôn nằm trên thanh điều hướng ở cả 3 nấc. Link đúng `/[locale]/places/[id]/route`, `/checkin` và `/places/[id]`.

Không chạy migration hay seed, không ghi dữ liệu vào DB chung. Dev server chạy cổng **3100** vì cổng 3000 đang là dự án khác trên máy.

## Chưa xong / vấn đề

- 320×640 ở nấc xem nhanh: bản đồ chỉ còn ~160px nên thẻ tên nổi trên marker có lúc nằm một phần dưới thanh tìm kiếm. Marker vẫn thấy trọn.
- Ở nấc mở rộng, marker bị che (đúng thiết kế: 84% màn hình). Kéo xuống thì camera tự đưa quán vào phần còn thấy.
- Một lần chạy thấy lỗi hydration khác (`aria-controls` do `useId` của dock), chạy lại 5 lần không lặp lại. Có thể do dev server đang biên dịch lại đúng lúc. Theo dõi thêm.
- Console có cảnh báo MapLibre "Expected value to be of type number, but found null" (3 lần mỗi lần tải). Chưa điều tra, không thuộc bước này.
- Chưa thử trên điện thoại thật (vuốt bằng tay, bàn phím, thanh công cụ trình duyệt).

## Việc tiếp theo cho người sau

- Bước 2 (chưa làm, chờ người dùng giao).
- Thử bảng kéo trên iOS Safari / Android Chrome thật.
