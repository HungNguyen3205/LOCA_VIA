# Giữ kết nối Collector đến khi backend trả trạng thái

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Sửa thông báo lỗi chung khi lượt trích xuất Gemini chạm thời gian chờ.

## Đã làm

- Lượt 14:28 lưu `AI_TIMEOUT` sau 30,07 giây và có thể gửi lại. Log Next.js ghi `ECONNRESET` cho đường dẫn tạo lượt trích xuất. Proxy cũ dừng sau 30 giây.
- Đặt `experimental.proxyTimeout` thành 60 giây trong `frontend/next.config.ts`. Lượt đã lưu sẽ trả mã nguyên nhân để Collector hiện trạng thái và nút gửi lại khi còn lượt thử.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| PostgreSQL chỉ đọc, đối chiếu log Next.js | Xác nhận mã `AI_TIMEOUT` và `ECONNRESET` cho lượt đã chạy. |
| `curl.exe` vào trang Collector và `/api/health` qua cổng 3000 | Collector HTTP 200, backend và PostgreSQL báo OK. Next.js xác nhận đã nạp 60000 ms. |
| `node -` kiểm tra proxy Next.js với phản hồi cục bộ sau 30,5 giây | Mặc định trả HTTP 500 với `ECONNRESET`. Cấu hình mới trả HTTP 200, chuyển đúng `AI_TIMEOUT` và `retryable: true`. Lượt kiểm tra đầu cần chỉnh điều kiện để nhận đúng HTTP 500 do Next.js trả. |
| `git diff --check` | Thành công. |

## Việc tiếp theo

Chủ dự án có thể mở lượt 14:28 trong lịch sử trích xuất rồi gửi lại yêu cầu. Chưa gọi lại Gemini.
