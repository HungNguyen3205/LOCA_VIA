# Đọc địa chỉ từ tiêu đề TikTok

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Thay đổi

- Hộp thoại trước khi gửi thay ô tích trong form tạo lô TikTok. Bấm hủy giữ nguyên dữ liệu nhập.
- Gộp tiêu đề đã nhập, nội dung văn bản có sẵn và bản chép lời vào cùng đoạn đầu vào AI. Prompt cho phép lấy địa chỉ ghi ở tiêu đề khi có thể gắn đúng với quán trong video.
- Với video MP4 được tải lên, yêu cầu đọc video gửi cùng tiêu đề. Bản chép lời vẫn phản ánh nội dung nghe hoặc đọc được trong file. Phiên bản prompt TikTok dùng `intake-tiktok-2`.

## Kiểm tra

- TypeScript frontend và `git diff --check` đạt.
- Bộ test backend đạt 27/27 với PostgreSQL thử nghiệm. Test tích hợp xác nhận lấy được địa chỉ chỉ có ở tiêu đề cho cả văn bản TikTok và video tải lên, với Gemini giả lập.
- Kiểm tra Chrome trên bản app đang chạy. Hủy hộp thoại giữ nguyên biểu mẫu và chưa gửi request. Xác nhận gửi request đúng một lần, giữ đúng liên kết giữa link và tiêu đề. Request thử được chặn trong Chrome.
