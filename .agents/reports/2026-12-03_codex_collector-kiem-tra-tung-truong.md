# Giữ thông tin có dẫn chứng khi một trường AI không khớp

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Giảm lỗi chặn cả kết quả khi người dùng đổi bài và tránh sửa theo từng mẫu Facebook.

## Đã làm

- Trong `extraction.validation.ts`, giữ các trường được xác nhận khi tên quán và đoạn trích chính khớp nguồn. Trường trả về thiếu dẫn chứng được để trống và đánh dấu xác minh. Giữ món có dẫn chứng khi giá chưa khớp. Bỏ dẫn chứng địa phương hoặc mâu thuẫn chưa đủ căn cứ.
- Giữ kiểm tra tên, đoạn trích chính, cấu trúc đầu ra và trộn dữ kiện giữa các quán.
- `extraction.service.ts` và giao diện Collector cho phép quản trị viên gửi lại một lần khi không đối chiếu được tên hoặc đoạn trích. Luồng tự động giữ quy tắc thử lại cũ.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test backend/test/extraction.test.cjs` | 7 kiểm tra đạt, gồm giữ thông tin đúng khi trường khác sai và chặn tên giả hoặc trộn dữ kiện. |
| Kiểm tra service với lượt lỗi dựng tại máy | Gửi lại thủ công được một lần. Sau hai lần gửi, yêu cầu tiếp bị từ chối. Luồng tự động vẫn giữ quy tắc trước đó. |
| Biên dịch gói dùng chung và theo dõi Nest | Watcher báo kiểu cũ thiếu trường mới trước khi gói dùng chung cập nhật. Sau khi biên dịch lại, Nest báo 0 lỗi và khởi động thành công. |
| `curl.exe` vào trang Collector và health | Health ban đầu trả lỗi trong lúc backend nạp lại. Kiểm tra lại sau khi Nest khởi động thành công cho kết quả backend và PostgreSQL OK. Collector trả HTTP 200. |
| `git diff --check`, đọc JSON VI/EN | Thành công. |

## Việc tiếp theo

Chủ dự án có thể tiếp tục dùng nút Phân tích bằng AI với nguồn mới. Lượt Gemini thực tế chưa được gửi trong lần sửa này.
