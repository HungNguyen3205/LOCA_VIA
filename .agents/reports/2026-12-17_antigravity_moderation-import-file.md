# Thêm chức năng "Nạp tệp chờ duyệt" trong mục Kiểm duyệt (Google Maps CSV / JSON / GeoJSON)

- **Ngày:** 2026-12-17
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** hung / chưa commit

## Mục tiêu

Bổ sung chức năng **Nạp tệp chờ duyệt** ngay trong mục **Kiểm duyệt** (`/admin/data-studio/review`) để Admin tải tệp tổng hợp các quán lấy từ Google Maps (`.csv`, `.json`, `.geojson`), tự động tách dữ liệu, kiểm tra trùng/lỗi xem trước rồi đưa vào danh sách chờ duyệt (`PENDING`) trước khi công khai lên bản đồ.

## Đã làm

- **Backend:**
  - Tạo bộ tách tệp `backend/src/modules/places/place-file-parser.ts`: hỗ trợ CSV (RFC 4180 + UTF-8 BOM, nhận cột tiếng Việt & tiếng Anh, hỗ trợ các dòng thực đơn đi kèm ngay sau dòng quán dạng `Tên món: 35.000 đồng` / `5.000 đồng/cây`), JSON mảng quán và GeoJSON FeatureCollection xuất từ Google Takeout Saved Places; tự trích tọa độ từ chuỗi `"lat, lng"` hoặc link Google Maps (`!3d...!4d...`, `@lat,lng`, `q=lat,lng`); tách thực đơn nhiều món, phân loại 3 nhóm (`Ăn no / Ăn vặt / Đồ uống`) và giữ lại toàn bộ trường đã đọc trong `draft` kể cả khi dòng bị thiếu tọa độ để Admin sửa trực tiếp.
  - Thêm `ConfirmImportPlacesDto`, `PlacesService.adminPreviewImportFile`, `adminConfirmImportFile` (lưu `status='PENDING'`, `source='google_maps_file'`, lưu `menu_items`, `moderation_logs` và ghi lịch sử vào `import_jobs`), `adminUpdate` (cập nhật thông tin quán + `menu_items`, ghi log `'edit'`) và cập nhật `adminSetStatus` tự ghi nhận `verified_at` + nguồn tọa độ khi Admin duyệt quán đủ tên/địa chỉ/tọa độ (khắc phục lỗi `409 FOOD_PLACE_NOT_ELIGIBLE` trên 19 quán catalog chờ duyệt) – `backend/src/modules/places/places.dto.ts`, `backend/src/modules/places/places.service.ts`.
  - Thêm 4 endpoint ADMIN: `POST /api/moderation/places/import-preview`, `POST /api/moderation/places/import-confirm`, `PUT /api/moderation/places/:id` và `DELETE /api/moderation/places/:id` (xóa sạch khóa ngoại liên quan + ghi log `'delete'`) – `backend/src/modules/moderation/moderation.controller.ts`.
  - Bổ sung chống trùng 3 lớp: kiểm tra trùng ngay từ bước xem trước (kể cả dòng chưa có tọa độ), bỏ qua bản trùng khi xác nhận nạp vào `PENDING` (`skippedCount`) và chặn `409 Conflict` khi bấm **Duyệt lên bản đồ** một quán trùng tên + địa chỉ/vị trí (< 80 m) với quán đã `APPROVED`.
- **Frontend:**
  - Tách chức năng **Nạp file** (đổi tên từ *Nạp tệp chờ duyệt*) thành component `frontend/src/components/data-studio/ImportPlacesPanel.tsx` và chuyển sang mục **Nhập dữ liệu** (`/admin/data-studio/input`): tải file `.csv/.json/.geojson`, tải file mẫu, xem trước Hợp lệ / Trùng / Lỗi, sửa/xóa từng dòng kèm tìm tọa độ Google Maps, 12 Phường Đà Nẵng, thực đơn nhiều món, bắt buộc Giờ mở cửa & Giá từ/Giá đến, và nút **Đưa N quán hợp lệ vào Kiểm duyệt**.
  - Trang **Kiểm duyệt** (`/admin/data-studio/review`) gọn nhẹ tập trung vào duyệt / từ chối / ẩn, sửa trực tiếp thông tin + thực đơn (`PUT /api/moderation/places/:id`) và thêm tab **Cần bổ sung** (liên kết thẳng từ thẻ KPI *Cần bổ sung* trên trang Tổng quan, lọc các quán `APPROVED` đang thiếu giá hoặc giờ mở cửa, gắn nhãn `Thiếu giá` / `Thiếu giờ mở cửa` và nút **Bổ sung ngay**).
  - Bổ sung hộp thông báo nổi **Thành công / Thất bại** (`StudioToast`, chính giữa phía trên màn hình, tự đóng sau 4,5 giây) cho cả 3 trang Admin: **Nhập dữ liệu**, **Thêm icon** và **Kiểm duyệt** – `frontend/src/components/data-studio/StudioToast.tsx`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |

## Chưa xong / vấn đề

- Chưa chạy kiểm thử thủ công tải 1 tệp CSV/GeoJSON thật trên trình duyệt (cần khởi động lại `npm run dev` và thử tại `/vi/admin/data-studio/review`).

## Việc tiếp theo cho người sau

- Bật `npm run dev`, vào `/vi/admin/data-studio/review` → bấm **Nạp tệp chờ duyệt** → bấm **Tải tệp mẫu (.csv)** để thử nạp và duyệt quán lên bản đồ.
