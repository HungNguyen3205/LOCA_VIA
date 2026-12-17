# Làm mới giao diện khu quản trị (Locavia Studio)

- **Ngày:** 2026-12-17
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit)

## Mục tiêu

Làm khu admin đẹp và sáng tạo hơn. Trước đây: thanh bên trắng trơn, tổng quan có nhiều ô "Chưa hỗ trợ", trang kiểm duyệt cảm nhận nằm ngoài khung và còn thanh điều hướng của người dùng, nhiều trang chỉ có chữ TODO.

## Đã làm

- **Khung chung cho toàn bộ `/admin`** (`components/admin/AdminShell.tsx`, thay `StudioShell`; gắn ở `admin/layout.tsx`):
  - Thanh bên tông "cà phê đêm" có hoạ tiết sông Hàn và cầu vòm mờ.
  - Menu chia 2 nhóm: Dữ liệu quán ăn / Cộng đồng. Mục đang chọn có vạch cam–vàng. Trang chưa làm có nhãn "Sắp có".
  - Thẻ tài khoản admin ở đáy; thu gọn được trên máy tính, trượt ra trên điện thoại.
  - Đầu trang kính mờ: đường dẫn (nhóm › trang), ngày hôm nay, nút "Mở bản đồ".
  - Nền ngà lưới chấm.
- **Tổng quan** (`admin/data-studio/page.tsx`), mọi số đều tính từ dữ liệu thật:
  - Banner chào theo giờ trong ngày + số mục chờ duyệt, món ăn trôi nhẹ (tắt khi bật giảm chuyển động).
  - 5 thẻ số liệu. "Đã xác minh" và "Cần bổ sung" trước đây ghi "Chưa hỗ trợ", nay tính từ `verifiedAt`, giá và giờ mở cửa.
  - Biểu đồ "Bản đồ món ăn": thanh ngang một màu, tối đa 7 món + "Khác", rê chuột xem %.
  - "Độ đầy đủ dữ liệu": tỉ lệ có giá / giờ / ảnh thật / xác minh / đánh giá.
  - "Theo khu vực" và 4 thẻ thao tác nhanh.
- **Thành phần dùng chung** (`StudioPrimitives.tsx`):
  - Tiêu đề trang có nhãn nhóm.
  - Thẻ số liệu có ô icon màu, nổi lên khi rê chuột.
  - Trạng thái trống / đang tải đẹp hơn.
- **Kiểm duyệt cảm nhận** dùng tiêu đề, trạng thái trống và lỗi chung; danh sách 2 cột trên màn rộng.
- **Trang chưa làm** (Tour Guide, Người dùng, Báo cáo) dùng màn "Sắp có" (`ComingSoon.tsx`) thay chữ TODO.
- **Chuyển hướng** trong `next.config.ts` (307):
  - `/admin` → tổng quan
  - `/admin/places`, `/admin/imports`, `/admin/submissions` → trang tương ứng trong Data Studio
  - Đã xoá 4 trang trống tương ứng.
- **Thư viện quán:** giá hiển thị dạng "80k" (`formatPrice`); nút "Chi tiết" gọn một dòng.
- **Cổng admin:** màn chờ và màn "chỉ quản trị viên" dạng thẻ.
- Thanh điều hướng của người dùng ẩn trên toàn bộ `/admin`.
- Chuỗi vi/en mới trong `messages/*.json` (`dataStudio.*`, `admin.*`).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npx tsc --noEmit` (frontend) | ✅ |
| Playwright đăng nhập admin, 1440×900 + 390×844: tổng quan, thư viện quán, nhập dữ liệu, kiểm duyệt, cảm nhận, Tour Guide | ✅ không lỗi trang |
| `curl` các đường dẫn cũ | ✅ 307 về đúng trang |

## Chưa xong / vấn đề

- Các trang con của Data Studio vẫn viết cứng tiếng Việt (như trước).
- Tour Guide / Người dùng / Báo cáo chưa có chức năng, chỉ có màn "Sắp có".

## Việc tiếp theo cho người sau

- Làm trang duyệt Tour Guide và quản lý người dùng (cần API backend).
