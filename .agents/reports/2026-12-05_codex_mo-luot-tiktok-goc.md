# Mở lượt TikTok gốc từ video bị trùng

- **Ngày** 2026-12-05
- **Người / AI** Codex
- **Nhánh** main

## Vấn đề

Giao diện mặc định mở lượt mới nhất. Video 7681662079786454293 xuất hiện trong lượt mới với trạng thái trùng, còn ô tải MP4 nằm ở lượt gốc lúc 14:37 giờ Việt Nam.

## Đã làm

- API lượt TikTok trả về công việc gốc từ bảng chỉ mục Video ID. Thẻ trùng có nút **Mở lượt gốc**, chọn lượt liên quan và cuộn đến thẻ cần xử lý.
- Collector hỗ trợ đường dẫn mở thẳng một lượt TikTok đã lưu với tham số `run`. Video tiếp tục dùng công việc đã lưu.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend test` | 27/27 đạt, gồm video trùng có lượt gốc chờ bổ sung và video đã duyệt |
| `npm --prefix frontend run lint` | Đạt |
| `git diff --check` | Đạt |
| Chrome trên app cục bộ | Bấm nút ở thẻ trùng và dùng link trực tiếp đều mở đúng ô MP4. Không gửi yêu cầu phân tích hoặc tải tệp. |
