# Bỏ trường nhập căn cứ quyền trong Collector

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Thay đổi

- Bỏ ô **Căn cứ cấp quyền** ở Smart Collector, nhập thủ công và biểu mẫu sửa quyền nguồn.
- Smart Collector dựa vào ô xác nhận xử lý đã có. Biểu mẫu khác dùng các lựa chọn quyền riêng. Client ghi xác nhận của quản trị viên trong payload khi một quyền được cấp. Nếu nguồn đã có nội dung căn cứ, client tiếp tục gửi giá trị đó.
- Cập nhật thông báo tiếng Việt, tiếng Anh và hướng dẫn sử dụng Collector.

## Kiểm tra

- TypeScript frontend và `git diff --check` đạt.
- Kiểm tra trong Chrome với phiên ADMIN. Xác nhận đã bỏ hai ô nhập trên màn hình thu thập, nút phân tích cần ô xác nhận, và cả hai request mang dữ liệu quyền đúng. Trình duyệt chặn request thử trước khi tới API.
