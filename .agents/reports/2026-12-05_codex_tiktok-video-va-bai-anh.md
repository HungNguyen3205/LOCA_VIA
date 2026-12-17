# Đọc video và bài ảnh TikTok từ link

- **Ngày** 2026-12-05
- **Người / AI** Codex
- **Nhánh** main

## Mục tiêu

Một ô link TikTok nhận cả video và bài nhiều ảnh. Gemini đọc lần lượt các ảnh và đề xuất địa chỉ có bằng chứng.

## Đã làm

- Chuẩn hóa và đối chiếu trùng ID với cả link `/video/` và `/photo/`. Hỗ trợ cả hai loại trong một lượt, kể cả link rút gọn chuyển tới bài ảnh.
- Backend lấy đủ ảnh công khai khớp ID bài, theo thứ tự xuất hiện. Gemini nhận ảnh có số thứ tự. App kiểm tra số mục trả về, giữ nhãn ảnh trong đoạn chữ và chuyển kết quả có bằng chứng sang **Kiểm duyệt dữ liệu**.
- Bài ảnh có trạng thái chờ riêng khi TikTok yêu cầu xác minh hoặc không trả đủ ảnh. Ảnh thật chưa được gửi sang Gemini nếu app chưa đọc được album.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend test` với PostgreSQL thử nghiệm | 28/28 đạt. Lô hỗn hợp và bằng chứng địa chỉ từ ảnh 2 đạt. Bài yêu cầu xác minh không gọi Gemini. |
| `npm --prefix frontend run lint` | Đạt sau khi sửa dấu nháy trong bản dịch hộp thoại |
| `git diff --check` | Đạt |
| Chrome với link ảnh bạn gửi | Form nhận URL và yêu cầu xác nhận. POST được chặn trong kiểm thử. |
| Bộ lấy dữ liệu chạy với video thật | Đọc được MP4 của video 7681662079786454293 |
| Bộ lấy dữ liệu chạy với bài ảnh thật | TikTok yêu cầu xác minh cho bài 7701650579310988550. Chưa có ảnh hoặc địa chỉ được xác nhận từ bài này. |
