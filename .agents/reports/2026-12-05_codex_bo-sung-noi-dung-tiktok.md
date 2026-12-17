# Bổ sung nội dung khi TikTok chỉ trả mã nhúng

- **Ngày** 2026-12-05
- **Người / AI** Codex
- **Nhánh** main

## Xác minh lỗi

TikTok oEmbed trả HTTP 200 cho video ID 7681662079786454293. Phản hồi có mã nhúng và thiếu tiêu đề, mô tả, tên tác giả. Lượt thật dừng ở `TIKTOK_METADATA_UNAVAILABLE` với ô tiêu đề trống, trước bước gọi Gemini.

## Đã làm

- Thẻ video chờ bổ sung có ô **Bổ sung tiêu đề hoặc mô tả**. Sau xác nhận, thao tác phân tích dùng lại công việc trong lượt đang mở.
- Backend xử lý phần chữ như nội dung của nguồn đã lưu và gọi cùng luồng trích xuất có kiểm tra bằng chứng. Văn bản được gỡ khỏi payload hàng đợi sau khi đã lưu vào nguồn Collector. Quán có kết quả đi sang **Kiểm duyệt dữ liệu** để xác minh.
- Giữ tùy chọn tải MP4 và cập nhật `docs/food-intake.md`.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend test` với PostgreSQL riêng | 27/27 đạt, gồm luồng an toàn khi gửi đồng thời, trích tên và địa chỉ từ phần chữ và chuyển kiểm duyệt |
| `npm --prefix frontend run lint` | Đạt |
| `git diff --check` | Đạt |
| Chrome trên video đã lưu | Ô bổ sung hiển thị. Hủy xác nhận không gửi. Xác nhận tạo một yêu cầu giả lập cho đúng công việc |

Video thật vẫn chờ người dùng bổ sung nội dung và xác nhận.
