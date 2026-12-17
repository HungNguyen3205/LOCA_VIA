# Tiêu đề theo từng link TikTok

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Thay đổi

- Gộp thao tác TikTok vào một form trong Smart Collector. Link và tiêu đề tùy chọn nằm cùng dòng. Enter, nút Thêm dòng và dán nhiều link đều mở thêm các dòng trong giới hạn lượt.
- Thay ô nhập căn cứ trong form TikTok bằng ô xác nhận quyền lưu và gửi Gemini. Website/RSS tiếp tục có lựa chọn dán văn bản.
- API nhận thêm tiêu đề theo từng dòng URL. Tiêu đề lưu trong dữ liệu tác vụ và truyền vào nguồn AI, giữ caption TikTok làm nội dung và dùng tiêu đề khi thiếu caption. Kiểu lưu JSON của hàng đợi hiện tại đủ cho thay đổi này.

## Kiểm tra

- TypeScript frontend và `git diff --check` đều đạt.
- Backend đạt 27/27 test với PostgreSQL thử nghiệm. Kiểm tra tiêu đề sau khi bỏ dòng trống, URL trùng, URL lỗi và khi đưa đầu vào đến provider giả lập.
- Chrome kiểm tra Enter, dán nhiều link, ghép đúng tiêu đề, xác nhận quyền và bố cục màn hình nhỏ trên app đang chạy. Request gửi thử được chặn tại trình duyệt.
