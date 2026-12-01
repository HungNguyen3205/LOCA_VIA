# STATUS – tiến độ dự án

> Đọc lại file này **sau mỗi `git pull`**. Cập nhật khi nhận việc và khi xong việc (cùng commit với code).
> Cập nhật lần cuối: 2026-12-01

## Giai đoạn hiện tại

**Bước 1 – Prototype bản đồ** (xem [docs/roadmap.md](../docs/roadmap.md)): 5–10 quán, icon món ăn, bottom sheet; thử trên điện thoại.

## Đang làm

> Nhận việc: thêm 1 dòng trước khi bắt đầu, commit + push sớm để người khác thấy.

| Việc | Người / AI | Bắt đầu | Ghi chú |
|---|---|---|---|
| _(trống)_ | | | |

## Việc tiếp theo (ưu tiên từ trên xuống)

1. Mỗi thành viên cài PostgreSQL 16 + PostGIS trên máy, chạy `npm run db:create` và `npm run db:schema`.
   Pool `pg` đang phục vụ Collector. Nối Places, Imports và các module cần dữ liệu theo lộ trình của nhóm.
2. `places`: đọc `food_places` APPROVED, `search()` lọc giá/món/khu vực; import 5–10 quán thật vào `data/seed/`.
3. Frontend:
   - **Ảnh (nhóm thiết kế):** icon món (`public/icons/dishes/`), cột mốc (`public/landmarks/`), icon cửa hàng (`public/icons/places/`), hình minh họa (`public/illustrations/`) – mỗi thư mục có README danh sách file. Kiểm tra lại toạ độ cột mốc trong `landmarks.ts`.
   - Trước khi ra mắt: thay máy chủ Valhalla công khai bằng máy chủ tự cài / dịch vụ có hợp đồng (`VALHALLA_URL`), thêm giới hạn tần suất cho `POST /api/routing/route` (dẫn đường có tự tính lại đường → gọi nhiều hơn), ghi vào chính sách quyền riêng tư rằng vị trí được gửi tới dịch vụ chỉ đường.
   - Thử dẫn đường trên điện thoại thật ngoài đường (GPS thật, giọng nói tiếng Việt trên iPhone/Android, Wake Lock).
   - Làm đẹp tiếp: viết feedback, Hỏi AI (hiện mới là khung trống).
   - Backend: `POST /api/checkins` (màn check-in đã gọi sẵn, hiện báo "đang hoàn thiện").
   - (Tuỳ chọn) Thiết kế style riêng trên MapTiler Customize rồi điền `NEXT_PUBLIC_MAPTILER_*`.
4. `auth`: đăng ký/đăng nhập email + JWT; nối `RolesGuard` với user trong token.
5. `checkins`: kiểm tra 50 m bằng `ST_DWithin`, từ chối khi `accuracy` lớn.

6. Data Studio Task 04: dùng hợp đồng đầu vào có quyền AI để chuẩn bị trích xuất ứng viên. Xác nhận miền nguồn và kết nối admin JWT trước khi chạy production.

## Đã xong

- 2026-12-01 – Collector Task 03 cục bộ, kho nguồn PostgreSQL, quyền sử dụng và đầu vào cho Task 04. Kiểm thử nguồn website thật chờ quyền và miền được xác nhận. [Báo cáo](reports/2026-12-01_codex_social-collector.md).

- 2026-11-30 – Khung monorepo, schema nháp, `npm run dev`.
- 2026-12-01 – Chuyển sang cấu trúc `frontend/` + `backend/` (modular monolith, 1 database).
- 2026-12-01 – Thư mục `.agents/`, nguyên tắc cho AI, skill từ GitHub qua `skills-lock.json`.
- 2026-12-01 – Bỏ Docker: database cài trên máy (`npm run db:create`), ảnh/video dev lưu `backend/uploads/`.
- 2026-12-01 – Giao diện màn hình bản đồ: Tailwind + design token, nền bản đồ tô màu isometric, marker món ăn + gom cụm, tìm kiếm không dấu, chip lọc món, thẻ quán vuốt lên, thanh điều hướng mới.
- 2026-12-01 – Giao diện kính mờ + splash bản đồ mini có xe máy + màn check-in (đang kiểm tra / thành công / lỗi), chỗ cho hình 3D đất sét.
- 2026-12-01 – Màu riêng cho từng món (chip, marker, thẻ quán) và từng mục bottom nav / ô thông tin.
- 2026-12-01 – Đợt 1 bản đồ theo ảnh mẫu: bỏ khối 3D tự động, cột mốc isometric cố định, phóng gần đổi icon cửa hàng, nút "Vị trí của tôi", khoảng cách + phút trong thẻ quán, trang chi tiết quán.
- 2026-12-01 – Dẫn đường từng bước ngay trong web (thay cho việc nhảy sang Google Maps): bám vị trí, mũi tên rẽ, giọng nói tiếng Việt, tự tính lại đường khi đi lệch, giữ màn hình sáng, tới nơi gợi ý check-in.
- 2026-12-01 – Đợt 2 + 3: màn xem lộ trình (xe máy / ô tô / đi bộ, đường đi, km + phút, các bước tiếng Việt) qua backend `routing` (Valhalla); "Bắt đầu đi" mở Google Maps.

## Quyết định còn mở (từ MVP Proposal §12)

| Mã | Vấn đề | Trạng thái |
|---|---|---|
| OQ-01 | Map provider | MapLibre + OpenFreeMap (miễn phí) khi dev; MapTiler khi có style riêng. Không cần Google Maps API (chỉ dùng link chỉ đường) |
| OQ-02 | Stack chính thức, hosting, ngân sách | Stack đề xuất: Next.js + NestJS + PostgreSQL/PostGIS |
| OQ-03 | Schema CSV/Excel, nguồn 20–50 quán | Chưa chốt |
| OQ-04 | Sai số GPS, chống giả mạo vị trí | Chưa chốt |
| OQ-08 | Nhà cung cấp/model AI, quota | Chưa chốt |
