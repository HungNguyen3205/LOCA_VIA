# Dùng tên món làm tên tạm trong Collector

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Giải thích lỗi đầu ra của lượt 15:31 và giúp người dùng nhận ra bản nháp chưa có tên bằng món được nhắc trong bài.

## Đã làm

- Cập nhật prompt: Gemini trích món chính có dẫn chứng vào trường món khi tên quán chưa được xác định. Tên chưa biết dùng giá trị JSON `null`.
- Bộ kiểm tra giữ địa chỉ có bằng chứng khi tên trả về thiếu bằng chứng. Với mẫu thử, Gemini từng trả chuỗi `"null"` dưới dạng một tên quán. Không thể xác nhận lỗi cụ thể của phản hồi 15:31 từ mã lịch sử vì phản hồi thô không được lưu.
- Tạo tên hiển thị tạm từ món có căn cứ hoặc cụm ghi món rõ trong một bản nháp trích trực tiếp từ nguồn. Lượt 15:31 hiển thị Bún lòng dồi trộn (tên tạm) tại 349 Hải Phòng. Tên xác minh vẫn cần được bổ sung trước khi chuyển duyệt.
- Thẻ kết quả có nút Làm mới. Lịch sử hiển thị thời điểm gửi gần nhất.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Đọc `FoodExtractionService.detail` của lượt 15:31 từ PostgreSQL cục bộ | `completed`, một ứng viên, địa chỉ đúng, tên tạm Bún lòng dồi trộn, tên xác minh trống, giữ nguyên hai lần gửi. |
| `node --test backend/test/extraction.test.cjs backend/test/extraction.integration.test.cjs` | 11 đạt, 1 bỏ qua vì chưa đặt URL PostgreSQL kiểm thử. Có mẫu cháo, bún và phản hồi AI ghi nhầm chuỗi `"null"`. |
| Gọi Gemini với một mẫu cháo giả | Hai phản hồi ban đầu HTTP 200, lần đọc chẩn đoán xác nhận tên sai dạng chuỗi `"null"`. Logic mới xử lý đúng bản sao dạng này trong kiểm tra cục bộ. Lần xác nhận cuối hết thời gian chờ chẩn đoán. Bài người dùng chưa được gửi lại. |
| Biên dịch gói dùng chung, kiểm tra JSON VI/EN, health và Collector | Gói dùng chung cập nhật, JSON hợp lệ, backend và PostgreSQL OK, Collector HTTP 200. |
