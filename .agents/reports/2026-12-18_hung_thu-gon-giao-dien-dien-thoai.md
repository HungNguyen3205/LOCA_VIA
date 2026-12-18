# Thu gọn giao diện bản đồ trên điện thoại – bản đồ rộng hơn

- **Ngày:** 2026-12-18
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – sau `c254b64`)

## Mục tiêu

Người dùng test trên điện thoại thật: thanh tìm kiếm, bảng kéo, nút và thanh điều hướng quá to, che bản đồ.

Thu gọn các lớp này **chỉ trên điện thoại (< 768px)**. Tablet và máy tính không đổi.

## Đã làm

| Thành phần | Trước | Sau | File |
|---|---|---|---|
| Khung tìm kiếm | đệm 8px, ô 44px, nút lọc 44px | đệm 6px, ô 40px, nút lọc 40px | `MapScreen.tsx`, `SearchControls.tsx` (`max-md:`) |
| Chip lọc nhanh / chip trong bảng lọc | cao 36px | cao 32px | `SearchControls.tsx` |
| Bảng kéo, nấc thu gọn | 112px (tay nắm + tiêu đề + nửa thẻ quán bị cắt) | 52px (tay nắm + dòng "N kết quả", đo thật 50px) | `MobileSheet.tsx` (`PEEK_HEIGHT`) |
| Tay nắm bảng kéo | 24px | 20px | `MobileSheet.tsx` |
| Thanh điều hướng nổi | cao 64px | cao 56px; `NAV_SPACE` 84 → 74 | `BottomNav.tsx`, `MobileSheet.tsx` |
| Dock điều khiển | rộng 48px, nút 40px | rộng 44px, nút 36px | `MapDock.tsx` |
| Nút Bản đồ / Danh sách | cao 36px | cao 32px; khoảng chừa camera 58 → 50 | `ViewToggle.tsx`, `MapScreen.tsx` |

- Thẻ quán đang chọn (nấc thu gọn 140–200px) giữ nguyên, để còn thấy tên + Chỉ đường + Check-in.
- Các nút vẫn ≥ 32px. Mục trong menu công cụ vẫn 44px.

### Vùng bản đồ thông thoáng

Vùng thông thoáng tính từ đáy thanh tìm kiếm tới nút Bản đồ/Danh sách. Đo bằng Playwright; số liệu "trước" tính từ kích thước cũ.

| Màn hình | Trước | Sau |
|---|---|---|
| 390×844 | ~476px (56%) | **566px (67%)** |
| 360×740 | ~372px (50%) | **462px (62%)** |
| 320×640 | ~272px (43%) | **362px (57%)** |

## Kiểm tra (đã chạy thật)

- `tsc --noEmit` (frontend) OK.
- Ảnh chụp 390 / 360 / 320 (không đưa vào git): `C:\Users\Surface\AppData\Local\Temp\claude\s\978782243190\scratchpad\s6\mobile-*.png`.
- Hồi quy: xem mục "Kết quả hồi quy" bên dưới.

## Ghi nhận khi kiểm tra

- **Dev server tự dừng 2 lần** khi đang chạy kiểm tra: frontend thoát với code `4294967295`, không có thông báo lỗi.
  - `scripts/dev-full.mjs` dừng con bằng `child.kill()`. Trên Windows lệnh này không tắt tiến trình cháu của `nest --watch`, nên backend cũ còn giữ cổng 4000 và lần chạy sau báo `EADDRINUSE`.
  - Đã tắt tay tiến trình mồ côi đó (của dev stack do AI khởi động). **Chưa sửa script** – đề xuất dùng `taskkill /T` hoặc `tree-kill` khi dừng trên Windows.
- **Biểu tượng "N" của Next dev** nằm ở góc trên-trái, che nút "Về bản đồ" trên trang chi tiết. Chỉ có ở chế độ dev; bản build không có. Các bài kiểm tra đã ẩn nó.

## Kết quả hồi quy

Chạy bằng Playwright trên dev server (cổng 3100), sau khi đã bỏ hết code gỡ lỗi tạm:

| Bộ kiểm tra | Kết quả |
|---|---|
| step1 (390, lỗi JS) | không có lỗi |
| step2 (bảng kéo, điện thoại) | 87 PASS / 0 FAIL |
| step3 (bộ lọc, bản đồ ↔ danh sách) | 46 PASS / 0 FAIL |
| s3extra (320 EN + tối) | 3 PASS / 0 FAIL |
| step4 (bảng trái 768 / 1024 / 1280 / 1440) | 99 / 0 ở 2 trong 3 lần; lần 1 dừng vì danh sách chưa tải xong khi server vừa khởi động lại |
| step5 (sáng / tối) | 177 PASS / 0 FAIL |
| final (320 / 390 / 768 / 1280) | 64 PASS / 0 FAIL |

- Trước đó step4 có 1 lần báo lỗi ở 768: vị trí cuộn khi "Trở lại danh sách" là 120 → 0.
  - Ghi vết cho thấy danh sách đã về 0 **trước khi** bấm chọn quán: danh sách tải lại sau khi xoá bộ lọc, mà bài kiểm tra lại cuộn quá sớm.
  - Đây là lỗi thời điểm trong bài kiểm tra, không phải lỗi giao diện. Đã sửa bài kiểm tra cho chờ danh sách ổn định rồi mới cuộn.
  - Code ứng dụng không đổi phần này.
- Chưa build production cho thay đổi này. Chưa thử trên điện thoại thật, chỉ dùng trình giả lập Playwright.
