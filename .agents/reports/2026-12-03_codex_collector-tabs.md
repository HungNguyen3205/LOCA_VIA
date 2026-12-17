# Gộp điều hướng thu thập dữ liệu

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Thay đổi

- Mục **Thu thập dữ liệu** chứa các tab **Collector**, **AI TikTok** và **AI Auto Discovery**.
- Layout và hai trang mới nằm dưới `frontend/src/app/[locale]/admin/data-studio/collector/`. Điều hướng Data Studio và thông điệp tiếng Việt, tiếng Anh đã cập nhật.
- Redirect 307 trong `frontend/next.config.ts` chuyển các đường dẫn trực tiếp trước đây đến tab tương ứng và giữ locale.
- [Hướng dẫn sử dụng](../../docs/food-intake.md) đã có đường dẫn điều hướng mới.

## Kiểm tra

- `npm --prefix frontend run lint` và `git diff --check` đều đạt.
- Kiểm tra qua dev server đang chạy. Ba tab trả HTTP 200 ở cả hai locale. Bốn link cũ trả 307 đúng đích. Health qua frontend trả 200.
