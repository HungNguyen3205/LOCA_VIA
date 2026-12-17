# Tự chuyển kết quả AI sang Kiểm duyệt dữ liệu

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Mục tiêu

Bỏ bước chọn và lưu ứng viên trong Smart Collector. Quản trị viên đối chiếu, xác minh và quyết định tại Kiểm duyệt dữ liệu.

## Đã làm

- `FoodExtractionService` lưu ứng viên và hồ sơ **Chờ duyệt** trong cùng giao dịch với lượt phân tích Smart Collector. Nguồn thiếu tên hoặc trường cần xác minh vẫn tạo được hồ sơ. Tên gợi ý từ món ăn chỉ là nhãn tạm.
- TikTok ở trạng thái sẵn sàng và Website/RSS Auto Discovery dùng cùng cơ chế tạo hồ sơ. TikTok còn cần video vẫn có thể bổ sung dữ liệu đầu vào.
- Trang Kiểm duyệt đưa kết quả cũ còn đủ quyền vào danh sách. Một ứng viên chỉ có một hồ sơ kể cả khi nhiều yêu cầu chạy cùng lúc. Các quyết định duyệt và xuất bản vẫn yêu cầu thao tác của quản trị viên và các xác minh hiện có.
- Smart Collector hiển thị trạng thái và nút **Mở Kiểm duyệt dữ liệu**. Khi chỉ có một hồ sơ đã tạo, nút mở thẳng hồ sơ. Trang kiểm duyệt hiển thị bản AI và bằng chứng nội bộ của nguồn còn quyền lưu và AI, đồng thời yêu cầu quyền tham chiếu khi dùng nguồn để xác minh.

## Kiểm tra

| Lệnh hoặc cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend test` với PostgreSQL thử nghiệm | 27/27 đạt |
| `npm --prefix frontend run lint` | Đạt |
| `git diff --check` | Đạt |
| Chrome trên app cục bộ | Lượt đã lưu lúc 18:19 mở một hồ sơ **Chờ duyệt** với địa chỉ từ nguồn. Không có POST phân tích lại. |

Lần chạy Chrome đầu tiên bấm khi nút còn bị lớp khởi động che. Kịch bản đã đợi nút nhận được thao tác chuột và chạy lại thành công.
