# Local Food Data Studio · Task 05–08

- **Ngày** 2026-12-01
- **Người / AI** Codex
- **Nhánh** main, chưa có commit mới cho đợt này
- **Trạng thái** IMPLEMENTED — AWAITING HUMAN TESTING

## Mục tiêu

Tiếp tục các module Task 01–04 trên LOCA_VIA. Đưa hồ sơ quán từ nguồn hợp lệ qua xác minh, duyệt nội bộ và xuất bản, sau đó hỗ trợ lịch thu thập, xác minh lại và gợi ý có bằng chứng.

## Đã triển khai

- Task 04 — Có đầu vào ảnh menu từ nguồn được phép với model tương thích, không lưu tệp ảnh, giữ xuất xứ ảnh và bước đối chiếu. `backend/src/modules/extraction/`, `SmartCollector.tsx`, migration `009`.
- Task 05 — Hồ sơ gắn theo `place_submissions`, so khớp tên/địa chỉ/tọa độ, tách chi nhánh, quyết định từng trường có nguồn, gắn hồ sơ vào quán khớp mạnh, lưu nhật ký. Workspace Review và Duplicates dùng chung luồng. Migration `005`.
- Task 06 — Có điều kiện xuất bản, xem trước MapLibre, xuất bản/gỡ có quyết định, cổng Places/feedback/check-in và bộ lọc bổ sung. Dữ liệu demo được giữ trong DB và bị loại ở Places công khai. Migration `006`.
- Task 07 — Chiến dịch, lịch website/RSS, nhóm từ khóa, quyền nguồn, hàng đợi có ngân sách và retry, AI theo lô xác nhận theo lượt, quét quá hạn và hàng đợi xác minh lại. Lịch tắt mặc định. Migration `007`.
- Task 08 — Gợi ý bản đồ theo điểm địa phương có bằng chứng, tìm theo món/khu vực/giá và lọc gần qua API. Dashboard độ phủ, dữ liệu thiếu/quá hạn, nguồn và cơ hội bổ sung. Migration `008`.
- Các service mới trong `backend/src/modules/food-studio/`, hợp đồng trong `shared/src/contracts/` và giao diện trong `frontend/src/app/[locale]/admin/data-studio/`. [Bàn giao kỹ thuật, cấu hình, API và checklist](../../docs/local-food-studio-roadmap.md)

## Kiểm tra

| Phạm vi | Trạng thái |
|---|---|
| Đọc mã nguồn, hợp đồng, migration, route và Git diff | Đã rà soát cho việc triển khai |
| Chạy thử hệ thống, lint, type-check, build, API, database và nhà cung cấp | Chờ chủ dự án nghiệm thu theo yêu cầu |

## Tiếp theo

- Chuẩn bị endpoint/model runtime, cho phép hostname/nguồn và nghiệm thu trên DB phát triển hiện có. API Facebook/TikTok tự động cần quyền nền tảng. Hiện dùng Collector thủ công.
- Kiểm tra tình huống cùng quán và khác chi nhánh. Hợp nhất hai quán chuẩn và chuyển các quan hệ/lịch sử chờ quy tắc dữ liệu của nhóm. Chế độ kiểm tra thay đổi website/RSS giữ bằng chứng gốc và tạo đầu việc thủ công.
- Nghiệm thu bộ lọc và đối chiếu số liệu Dashboard với quán thực. Quy mô lớn hơn giới hạn danh sách hiện có cần phân trang và đánh giá hiệu năng.

## Hỗ trợ chạy Smart Collector cục bộ

- Backend đang chạy tốt trước khi thêm khóa API nhưng tiến trình khởi chạy đã đọc môi trường cũ. Khởi động lại đúng phiên phát triển với cấu hình hiện tại và cùng database ở cổng 55483.
- Khi chạy lại đã phát hiện lỗi kiểu mảng Buffer trong `extraction-image.ts` và một đoạn khởi tạo hồ sơ tham chiếu biến ngoài phạm vi trong `food-verification.service.ts`. Đã sửa hai chỗ này.
- Áp dụng migration 005–009 thành công trên database phát triển hiện có. Bộ theo dõi của Nest báo 0 lỗi và backend khởi động lại. Health nội bộ trả PostgreSQL OK, trang `/vi` trả HTTP 200.
- Node đã đọc cấu hình Gemini mới từ `.env`. Lượt trích xuất thực tế vẫn do chủ dự án chạy. Không gửi bài viết hoặc yêu cầu nào đến Gemini trong lần xử lý này.

## 2026-12-03 · Tương thích Gemini trong Smart Collector

- Lượt người dùng chạy ghi `AI_PROVIDER_ERROR` và provider đánh dấu lỗi không thử lại. Log cũ chỉ giữ mã tổng quát.
- Bỏ trường `store` của OpenAI trên endpoint tương thích chính thức của Gemini. Đổi phiên bản request trong fingerprint để có thể phân tích lại cùng nguồn. Hiển thị riêng HTTP 400, 401, 403 và 404, không lưu nội dung phản hồi lỗi từ nhà cung cấp.
- Nest nạp mã mới với 0 lỗi. Health nội bộ báo PostgreSQL OK. Trang Collector trả HTTP 200. Chưa gửi yêu cầu phát sinh trích xuất tới Gemini.

## 2026-12-03 · Chẩn đoán hạn mức Gemini

- Lịch sử local xác nhận Gemini 4 Neon trả HTTP 429. Lượt cũ chỉ lưu mã chung `AI_RATE_LIMITED`.
- Provider giờ đọc phản hồi 429 có giới hạn và lưu một mã phân loại. Collector có thông báo vi/en cho hạn mức bằng 0, chi tiêu, ngày, token và yêu cầu theo phút. Nội dung phản hồi của Google không được log hoặc lưu.
- Nest nạp mã mới với 0 lỗi. Backend health báo PostgreSQL OK và trang Collector trả HTTP 200. Chủ dự án thực hiện lượt Gemini tiếp theo.
- Lượt Neon được xem lại sau bản sửa vẫn có một lần gửi. UI hiện số lần và thời gian gửi gần nhất, với nút **Gửi lại yêu cầu AI** trong kết quả lỗi có thể gửi lại.
- Khi Gemini báo quota bằng 0, lượt thủ công có thể gửi lại đúng nguồn sau khi khôi phục hạn mức. Luồng tự động giữ giới hạn thử lại cũ và không gửi lại lỗi quota bằng 0. Backend đã nạp mã mới, PostgreSQL OK và Collector trả HTTP 200.
- Gemini 3.1 Flash-Lite trả danh sách quán rỗng cho một nguồn Facebook đã có văn bản, chưa khai báo gợi ý khu vực. Làm rõ quy tắc dùng gợi ý khu vực trong prompt v2 và bổ sung hướng dẫn ở thẻ kết quả rỗng. Địa chỉ và khu vực vẫn cần dẫn chứng riêng. Backend đã tải prompt mới, PostgreSQL OK và Collector trả HTTP 200. Chưa chạy lại Gemini.
