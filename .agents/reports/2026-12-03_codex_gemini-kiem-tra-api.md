# Sửa JSON Schema theo giới hạn của Gemini 3.1 Flash-Lite

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Kiểm tra kết nối thật của Collector và sửa lỗi schema sau khi đã bổ sung đầu ra có cấu trúc.

## Đã làm

- Gửi mẫu văn bản ngắn về một quán giả qua đúng lớp provider đang dùng. Google trả HTTP 400 `INVALID_ARGUMENT`, báo bộ ràng buộc schema có quá nhiều trạng thái.
- Thay schema giới hạn mảng lồng nhau bằng schema khai báo rõ trường dữ liệu. Tên có cấu trúc vẫn bắt buộc. Số phần tử và dẫn chứng do trình kiểm tra hiện có ở backend xử lý.
- Đã kiểm tra lại với API thật và trình kiểm tra Collector. Bài đã lưu không được gửi trong các lượt kiểm tra.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Chạy provider với mẫu quán giả | Trước sửa: HTTP 400 với thông báo quá nhiều trạng thái. Lần rút gọn đầu: HTTP 200 nhưng không có dữ kiện quán. Bản cuối: HTTP 200, kết thúc `stop` và đúng 1 ứng viên có 3 dẫn chứng tên, địa chỉ, giờ mở cửa. Gemini ghi 696 token đầu vào, 271 token đầu ra ở lần thành công. |
| `node --test backend/test/extraction.test.cjs backend/test/extraction.integration.test.cjs` | 9 đạt, 1 bỏ qua vì chưa đặt URL PostgreSQL dành cho bộ kiểm thử tích hợp. |
| `curl.exe` vào Collector và health | Collector HTTP 200, backend và PostgreSQL OK. |
| `git diff --check` | Thành công. |
