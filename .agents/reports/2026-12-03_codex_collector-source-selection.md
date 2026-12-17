# Thu thập AI theo loại nguồn

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Thay đổi

- Gắn hai luồng vào ô **Loại nguồn** trong Smart Collector. Chọn TikTok mở form link video. Chọn Website hoặc RSS mở cài đặt và hàng đợi Auto Discovery.
- Nút **Dán văn bản hoặc bản chép lời** cho phép dùng đầu vào văn bản với các nguồn có luồng tự động. Facebook và Nhập thủ công mở form văn bản trực tiếp.
- Dùng cùng trang Collector cho cả ba luồng. Các link AI TikTok và AI Auto Discovery trước đây chuyển hướng đến loại nguồn tương ứng. Hướng dẫn sử dụng đã cập nhật.

## Kiểm tra

- TypeScript frontend và `git diff --check` đều đạt.
- Các link cũ chuyển hướng đúng và đường dẫn Collector mở được ở cả tiếng Việt và tiếng Anh.
- Chrome headless trong hồ sơ thử nghiệm riêng đã xác minh form TikTok, chế độ dán bản chép lời, Auto Discovery cho Website và RSS, form Facebook và link TikTok cũ trong phiên ADMIN.
