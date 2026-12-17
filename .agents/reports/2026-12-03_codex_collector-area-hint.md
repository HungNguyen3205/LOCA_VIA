# Ô địa chỉ hoặc khu vực trong Smart Collector

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Thay đổi

- Thêm ô **Địa chỉ hoặc khu vực gợi ý** phía trên ô Nội dung khi thu thập nguồn mới bằng AI.
- Điền sẵn Đà Nẵng, cho phép nhập khu vực khác hoặc xóa. Giá trị đi qua trường `area` của yêu cầu trích xuất để cung cấp ngữ cảnh cho AI.
- Cập nhật hai ngôn ngữ và hướng dẫn sử dụng.

## Kiểm tra

- TypeScript frontend và `git diff --check` đạt.
- Chrome trong phiên ADMIN xác minh mặc định Đà Nẵng và request phân tích mang đúng giá trị đã sửa thành Hải Châu, Đà Nẵng. Các yêu cầu kiểm thử được chặn ở trình duyệt.
