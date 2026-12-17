# Phân tích video TikTok từ link

- **Ngày** 2026-12-05
- **Người / AI** Codex
- **Nhánh** main

## Mục tiêu

Đọc chính video từ URL công khai đã nhập. Người dùng không cần có tệp MP4 hoặc tự điền tiêu đề.

## Đã làm

- Backend mở link đã chuẩn hóa bằng phiên Chrome hoặc Edge riêng, không đọc phiên đăng nhập của người dùng. Chỉ dùng dữ liệu phát MP4 khớp Video ID và các URL phát của bài. Áp dụng giới hạn và bộ kiểm tra video hiện có trước khi đưa đến Gemini.
- Worker ưu tiên video từ link, kết hợp tiêu đề nếu người dùng có nhập. Khi trình phát không cung cấp video dùng được, worker thử mô tả công khai hoặc oEmbed. Tên và địa chỉ có căn cứ vẫn qua hồ sơ **Chờ duyệt**.
- Thẻ TikTok chờ bổ sung có nút **Phân tích từ link** với xác nhận gửi sang Gemini. Cấu hình tùy chọn `TIKTOK_BROWSER_PATH` được ghi trong `.env.example`.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend test` với PostgreSQL thử nghiệm | 27/27 đạt, gồm nhập URL không tiêu đề, phân tích video giả lập và đưa địa chỉ có dẫn chứng vào kiểm duyệt |
| `npm --prefix frontend run lint` | Đạt |
| `git diff --check` | Đạt |
| Lấy video thật từ URL TikTok đã gửi | Browser đọc được MP4 2.451.332 byte của đúng Video ID 7681662079786454293 |
| Chrome trên lượt đã lưu | Nút **Phân tích từ link** hiện. Hủy xác nhận không gửi yêu cầu. |

Bộ duyệt quyền tự động chặn thao tác phân tích lại video thật qua Gemini khi chưa có xác nhận cụ thể cho lần gửi này. Luồng mô phỏng và bước lấy video thật đã được kiểm tra độc lập.
