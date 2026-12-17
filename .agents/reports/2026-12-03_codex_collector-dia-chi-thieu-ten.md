# Lưu địa chỉ quán khi bài Facebook thiếu tên

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Khôi phục thông tin đúng cho lượt 14:54 nhận `AI_UNGROUNDED_OUTPUT`. Nguồn ghi số nhà, đường và giờ mở cửa nhưng không ghi tên quán.

## Đã làm

- `extraction.validation.ts` đọc một dòng địa chỉ được đánh dấu rõ trong bài Facebook và giờ ở dòng kế tiếp. Tên có thể để trống đối với ứng viên được lấy trực tiếp từ nguồn. AI vẫn đi qua kiểm tra dẫn chứng hiện có.
- `extraction.service.ts` có thể khôi phục lượt lỗi bằng chứng hoặc lượt rỗng đã lưu khi vẫn khớp đầu vào. Giao diện Collector có thông báo bổ sung tên đã xác minh. Quy tắc chuyển duyệt tiếp tục yêu cầu tên quán.
- Khôi phục lượt 14:54 trực tiếp qua service cục bộ. Bản nháp ghi 127 Tiểu La, Đà Nẵng và 06:00–10:00 với hai dẫn chứng. Tên để trống.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --env-file-if-exists=.env -` với lượt thực trong PostgreSQL | Lưu một bản nháp vào cùng lượt, giữ nguyên một lần gửi. Gọi Gemini 0 lần. Chạy lại không tạo thêm bản nháp. |
| Kiểm tra `FoodExtractionService.submit` với bản nháp thiếu tên | Từ chối với `AI_CANDIDATE_INELIGIBLE`. |
| Kiểm tra định dạng địa chỉ cục bộ bằng `node -` | Đọc đúng dòng ghim, nhãn địa chỉ và mẫu tên kèm địa chỉ đã hỗ trợ trước đây. Nguồn nhiều địa chỉ vẫn cần AI đối chiếu. |
| `node --test --test-name-pattern=… backend/test/extraction.test.cjs` | 5 kiểm tra chọn lọc đạt. |
| `curl.exe` vào Collector và health | Collector HTTP 200, backend và PostgreSQL báo OK. |

## Việc tiếp theo

Bổ sung tên quán đã đối chiếu trong bản nháp khi có nguồn xác nhận.
