# Xử lý lỗi định dạng Gemini trong Collector

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Khôi phục lượt 15:16 nhận mã `AI_INVALID_OUTPUT` và giảm trường hợp phải xử lý thủ công khi Gemini trả sai định dạng.

## Đã làm

- `extraction.provider.ts` gửi JSON Schema lên endpoint tương thích Gemini. Phân biệt JSON không đọc được, phản hồi dở dang và từ chối xử lý. Nội dung thô vẫn không được lưu.
- `extraction.validation.ts` và `extraction.service.ts` dùng địa chỉ có dẫn chứng để khôi phục lượt lỗi đầu ra. Hỗ trợ tên được lặp lại trong bài, khu vực Đà Nẵng được nhận diện ở cuối địa chỉ và giờ viết dạng 16h–23h. Giữ dấu vân tay của lượt cũ để đọc lại cùng bản ghi.
- Collector cho phép gửi lại lỗi định dạng một lần khi không có dữ kiện nguồn đủ để khôi phục.
- Đã khôi phục lượt 15:16 thành một bản nháp Bánh bèo lò củi, 14 Cồn Dầu 6, Cẩm Lệ, 16h–23h. Có đủ ba dẫn chứng và có thể chuyển duyệt.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test backend/test/extraction.test.cjs backend/test/extraction.integration.test.cjs` | 9 đạt, 1 bỏ qua vì chưa đặt URL PostgreSQL dành cho bộ kiểm thử tích hợp. Kiểm tra riêng JSON Schema gửi tới Gemini và mã lỗi phản hồi dở dang. |
| Chạy service cục bộ với PostgreSQL đang sử dụng | Khôi phục cùng ID lượt 15:16, giữ nguyên một lần gửi và tạo một ứng viên. Kiểm tra dấu vân tay của hai lượt đã khôi phục trước đó. Số lượt gọi Gemini bằng 0. |
| `curl.exe` vào Collector và health | Collector HTTP 200, backend và PostgreSQL OK. |
| `git diff --check`, đọc JSON VI/EN | Thành công. |

## Việc tiếp theo

Chủ dự án xem lại lượt 15:16 trong lịch sử. Yêu cầu Gemini với JSON Schema mới chưa được chạy trực tiếp.
