# Bỏ giao diện nhập tệp CSV và JSON

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Mục tiêu

Bỏ mục **Nhập dữ liệu** khỏi Data Studio.

## Đã làm

- Bỏ mục trong thanh bên, nút nhập tệp ở Tổng quan, Thư viện quán ăn và Lịch sử nhập, cùng ô thống kê dẫn tới bước kiểm tra tệp cũ.
- Đường dẫn `/admin/data-studio/imports` chuyển sang **Thu thập dữ liệu** theo ngôn ngữ đang dùng.
- Giữ trang Lịch sử nhập để tra cứu và giữ dịch vụ chuẩn hóa dữ liệu mà luồng trích xuất AI đang gọi.

## Kiểm tra

| Lệnh hoặc cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix frontend run lint` | Đạt |
| `git diff --check` | Đạt |
| Chrome với phiên ADMIN cục bộ | Đường dẫn cũ mở Collector ở cả tiếng Việt và tiếng Anh. Kiểm tra thanh bên, Tổng quan, Thư viện quán ăn, Lịch sử nhập và Kiểm duyệt đều đạt. |

Lần kiểm tra Chrome đầu tiên dừng tại trang Kiểm duyệt vì kịch bản dùng tên mục menu để tìm tiêu đề trang. Đã dùng đúng tiêu đề và chạy lại toàn bộ kịch bản thành công.
