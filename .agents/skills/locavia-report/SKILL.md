---
name: locavia-report
description: Báo cáo bắt buộc sau mỗi việc làm thay đổi repo Locavia, và đọc báo cáo của người khác sau git pull. Dùng khi kết thúc một việc (code, tài liệu, cấu hình), trước khi commit, hoặc ngay sau khi chạy `git pull`.
---

# Locavia report

## Sau `git pull` / đầu phiên

1. `git log --oneline -15`
2. Đọc `.agents/STATUS.md`.
3. Đọc các báo cáo mới: `git log --name-only --since="3 days ago" --pretty=format: -- .agents/reports/ | sort -u`
4. Tóm tắt cho người dùng trong 3–5 dòng: ai vừa làm gì, việc nào đang có người làm, việc tiếp theo hợp lý. Rồi mới bắt đầu.

## Khi nhận việc

Thêm 1 dòng vào bảng "Đang làm" trong `.agents/STATUS.md` (việc, người/AI, ngày). Nếu người dùng cho phép, commit + push sớm để người khác không làm trùng.

## Khi xong việc

1. Chạy kiểm tra thật (`npm run lint`, chạy app, gọi API…) – xem skill `verification-before-completion`. Ghi lại lệnh và kết quả.
2. Tạo `.agents/reports/YYYY-MM-DD_<nguoi>_<chu-de>.md` từ `.agents/reports/_TEMPLATE.md`.
   - `<nguoi>`: tên thành viên đang dùng AI (hỏi nếu chưa biết), viết thường không dấu.
   - `<chu-de>`: kebab-case, ví dụ `places-search`, `checkin-postgis`.
   - Ngắn gọn: chỉ những gì người sau cần biết. Không dán lại toàn bộ code.
3. Cập nhật `.agents/STATUS.md`: xoá dòng ở "Đang làm", thêm vào "Đã xong" (1 dòng), sửa "Việc tiếp theo", cập nhật "Quyết định còn mở" nếu có, sửa ngày "Cập nhật lần cuối".
4. Kiến trúc, lệnh, quy ước thay đổi → cập nhật `.agents/PROJECT.md` (và `README.md` nếu là lệnh cho người).
5. Báo cáo + STATUS commit **cùng commit** với code.
6. Báo cáo trong chat cho người dùng: đã làm gì, file chính, kết quả kiểm tra, việc còn dở.

## Trung thực

- Test fail → ghi ❌ kèm dòng lỗi chính. Không kiểm tra được → ghi rõ "chưa kiểm tra" và lý do.
- Không ghi "đã xong" cho việc mới làm một nửa.
- Việc chỉ đọc/trả lời câu hỏi, không đổi repo → không tạo file báo cáo.
