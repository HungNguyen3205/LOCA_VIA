# Tiếp tục đọc bài ảnh sau xác minh truy cập TikTok

- **Ngày** 2026-12-05
- **Người / AI** Codex
- **Nhánh** main

## Vấn đề

Bài ảnh 7701650579310988550 đang ở trạng thái `TIKTOK_ACCESS_VERIFICATION_REQUIRED` trong lượt cục bộ đã lưu. Gemini chưa nhận ảnh.

## Đã làm

- Trang TikTok hiện nút **Xác minh trên TikTok** cho bài ảnh bị chặn khi máy phát triển cục bộ có trình duyệt phù hợp.
- Sau xác nhận, worker mở đúng link trong Chrome hoặc Edge qua phiên riêng. Người dùng thực hiện thao tác xác minh trên cửa sổ TikTok. Worker chờ tối đa ba phút, tiếp tục khi đọc được đủ ảnh và đưa kết quả có bằng chứng sang Kiểm duyệt dữ liệu.
- Một yêu cầu xác minh chỉ mở một cửa sổ. Chế độ mở cửa sổ được gỡ khỏi tác vụ trước khi trình duyệt chạy, nên các lượt tự thử lại sau đó dùng chế độ nền.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend test` với PostgreSQL thử nghiệm | 28/28 đạt. Giả lập xác minh thành công đưa bài ảnh sang Chờ duyệt. |
| `npm --prefix frontend run lint` và `git diff --check` | Đạt |
| Chrome trên lượt bài ảnh thật | Nút xác minh xuất hiện. Hủy không tạo yêu cầu. Xác nhận gửi đúng một yêu cầu đã được chặn trong kiểm thử. |

Chưa thực hiện xác minh TikTok hoặc gửi ảnh thật sang Gemini trong lần phát triển này.
