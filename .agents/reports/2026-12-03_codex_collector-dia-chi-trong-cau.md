# Khôi phục địa chỉ trong câu khi bài chưa ghi tên quán

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Xử lý lượt 15:31 nhận `AI_INVALID_OUTPUT` ở lần gửi thứ hai. Nguồn Facebook ghi một địa chỉ trong câu mô tả và thiếu tên quán.

## Đã làm

- `extraction.validation.ts` và prompt chấp nhận quán có số nhà, tên đường và dẫn chứng dù trường tên chưa có. Bộ đọc nguồn có thể lấy địa chỉ từ một câu mô tả vị trí rõ ràng. Bản nháp thiếu tên vẫn cần xác minh để chuyển duyệt.
- Schema Gemini dùng trường tên có thể nhận `null`. `extraction.service.ts` giữ được bản nháp từ nguồn khi Gemini hết thời gian chờ, trả định dạng lỗi hoặc dẫn chứng không khớp.
- Khôi phục lượt 15:31 thành một bản nháp với địa chỉ 349 Hải Phòng và một dẫn chứng. Tên, khu vực và giờ mở cửa để trống. Lượt vẫn ghi 2 lần gửi.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Chạy service với PostgreSQL cục bộ | Cùng ID lượt 15:31, một bản nháp, chưa thể chuyển duyệt, không gọi Gemini. |
| `node --test backend/test/extraction.test.cjs backend/test/extraction.integration.test.cjs` | 10 kiểm tra đạt, 1 bỏ qua vì chưa đặt URL PostgreSQL dành riêng cho kiểm thử. |
| Mô phỏng nhà cung cấp hết thời gian trong service | Bản nháp có dẫn chứng vẫn được giữ. |
| Kiểm tra Gemini bằng mẫu giả | Hai yêu cầu hết thời gian chờ. Sau khi khai báo tên có thể nhận `null`, Gemini trả HTTP 200 nhưng phần dẫn chứng của mẫu vẫn bị bộ kiểm tra từ chối với `AI_UNGROUNDED_OUTPUT`. Bài 15:31 không được gửi ra ngoài. |
| `curl.exe`, đọc JSON VI/EN và `git diff --check` | Collector HTTP 200, backend và PostgreSQL OK. JSON VI/EN hợp lệ và diff không có lỗi khoảng trắng. |
