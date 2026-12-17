# Khôi phục trích xuất khi bằng chứng AI không khớp bài Facebook

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Khôi phục kết quả từ một bài Facebook đã ghi rõ tên, địa chỉ và giờ mở cửa sau khi lần gửi thứ hai nhận `AI_UNGROUNDED_OUTPUT`.

## Đã làm

- `extraction.validation.ts` giữ kiểm tra dẫn chứng của AI. Khi phát hiện lỗi không khớp và bài đã có dòng địa chỉ đủ điều kiện, bỏ phản hồi AI và kiểm tra ứng viên được tạo riêng từ đoạn nguồn.
- `extraction.service.ts` có thể khôi phục lượt thất bại đã lưu khi phân tích lại cùng đầu vào. Ghi ứng viên và trạng thái trong cùng giao dịch, dùng lại ID và số lần gửi, giữ quyền nguồn và bước duyệt.
- Đã khôi phục bản nháp Gà rán Ò Ó O trên Collector cục bộ. Có ba dẫn chứng cho tên, địa chỉ và giờ. Bản nháp chưa được chuyển duyệt.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --env-file-if-exists=.env -` với bài đã lưu và phản hồi thử có giờ sai | Khôi phục đúng giờ trong nguồn. Phản hồi hợp lệ giữ kết quả AI. Bài thiếu gợi ý khu vực vẫn báo lỗi bằng chứng. |
| Gọi service trích xuất cục bộ với lời gọi Gemini bị chặn | Cùng ID, số lần gửi giữ ở 2, đúng một ứng viên và có thể chuyển duyệt. Chạy lại trả đúng một ứng viên đã lưu. Số lượt gọi Gemini bằng 0. |
| `curl.exe` vào Collector và health | HTTP 200, backend và PostgreSQL OK. |
| `git diff --check` | Thành công. |
