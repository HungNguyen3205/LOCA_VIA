# Rút gọn form nhập nội dung trong Smart Collector

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Thay đổi

- Form nhập nguồn mới gộp văn bản và bản chép lời vào một ô **Nội dung**. Đường dẫn vẫn là trường tùy chọn.
- Bỏ ô riêng dành cho ghi chú, từ khóa khám phá, khu vực gợi ý và ô tích quyền xử lý trong Smart Collector. Phân tích nguồn mới dùng Đà Nẵng làm phạm vi và xác nhận trước khi lưu nguồn, gửi AI.
- Nội dung cũ vẫn hiển thị trong hồ sơ nguồn. Cập nhật thông điệp ở hai ngôn ngữ và tài liệu thao tác.

## Kiểm tra

- TypeScript frontend và `git diff --check` đạt.
- Chrome với phiên ADMIN xác nhận form Facebook còn một ô nội dung, các trường phụ đã bỏ. Hủy hộp thoại giữ nội dung và không gửi. Xác nhận gửi nội dung và phạm vi Đà Nẵng với request được chặn trong trình duyệt.
