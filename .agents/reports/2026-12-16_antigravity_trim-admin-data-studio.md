# Rút gọn trang Admin Data Studio còn 4 mục chính

- **Ngày:** 2026-12-16
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Xóa các chức năng thừa tại trang Admin Data Studio, chỉ giữ lại đúng 4 mục: **Tổng quan**, **Thư viện quán ăn**, **Dữ liệu ẩm thực**, và **Lịch sử nhập**.

## Đã làm

- Rút gọn danh sách `STUDIO_NAV` chỉ còn 4 mục (`overview`, `places`, `intelligence`, `history`) – `frontend/src/components/data-studio/StudioShell.tsx`.
- Dọn các nút/liên kết trỏ tới trang đã gỡ trong 3 trang giữ lại – `frontend/src/app/[locale]/admin/data-studio/page.tsx`, `frontend/src/app/[locale]/admin/data-studio/places/page.tsx`, `frontend/src/app/[locale]/admin/data-studio/intelligence/page.tsx`.
- Gỡ redirect cũ tới `/admin/data-studio/collector` – `frontend/next.config.ts`.
- Xóa 6 thư mục trang admin không dùng: `collector/`, `review/`, `duplicates/`, `publication/`, `automation/`, `imports/` dưới `frontend/src/app/[locale]/admin/data-studio/`.
- Giữ nguyên các module backend (`places`, `food-studio`, `imports`…) để 4 trang giữ lại và bản đồ tiếp tục hoạt động bình thường.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |

## Chưa xong / vấn đề

- Các component nội bộ cũ trong `frontend/src/components/data-studio/` (như `CollectorWorkspace`, `FoodReviewWorkspace`, `IntakeWorkspace`) hiện không còn được mount ở route nào; có thể dọn sạch sau nếu chắc chắn không dùng lại.
- `next.config.ts` đã thay đổi nên nếu cần áp dụng việc bỏ redirect cũ, chỉ cần tải lại / khởi động lại Next.js dev server khi tiện.

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi/admin/data-studio` và kiểm tra 4 mục **Tổng quan**, **Thư viện quán ăn**, **Dữ liệu ẩm thực**, **Lịch sử nhập**.
