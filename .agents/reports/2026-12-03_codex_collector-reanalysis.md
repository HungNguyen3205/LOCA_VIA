# Phân tích lại nguồn văn bản trên Smart Collector

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Mục tiêu

Cho phép người dùng gửi lại một nguồn văn bản đã hết số lần thử từ thẻ kết quả. Nút kiểm tra trạng thái đọc kết quả của lượt đã chọn.

## Đã làm

- Đổi nhãn nút thành **Kiểm tra trạng thái** và thêm **Phân tích lại** cho lượt văn bản đủ điều kiện. Smart Collector hỏi xác nhận trước khi gửi.
- Backend kiểm tra quyền nguồn và tạo lượt riêng theo đầu vào và lượt gốc. Hai yêu cầu đồng thời cho cùng đầu vào dùng chung lượt mới. Lượt mới có thể dùng lại cơ chế thử lại hiện có.
- Cập nhật thông tin trả về của công việc, bản dịch và tài liệu `docs/ai-food-extraction.md`.

## Kiểm tra

| Lệnh hoặc cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend test` với PostgreSQL thử nghiệm | 27/27 đạt |
| `npm --prefix frontend run lint` | Đạt |
| `git diff --check` | Đạt |
| Chrome với phiên ADMIN trên localhost | Mở được lượt lỗi 18:01. Kiểm tra trạng thái gửi GET. Hủy xác nhận giữ nguyên kết quả. Đồng ý tạo đúng một POST đã chặn ở Chrome. |

## Chưa xác nhận

- Kiểm thử dùng phản hồi giả lập cho lần gửi mới. Lượt lỗi 18:01 vẫn có trong lịch sử.
