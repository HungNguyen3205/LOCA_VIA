# Khôi phục quán từ bài Facebook khi Gemini trả danh sách rỗng

- **Ngày:** 2026-12-03
- **Người / AI:** Codex
- **Nhánh:** main

## Mục tiêu

Tìm nguyên nhân lượt Flash-Lite nhận diện 0 quán dù đã có gợi ý Đà Nẵng và bài lưu ghi đầy đủ tên, địa chỉ.

## Đã làm

- Prompt v3 nhận diện quán trước khi xếp ưu tiên địa phương. Một quán chỉ xuất hiện làm mốc đường không được xem là quán được giới thiệu. Phiên bản mới cho phép chạy lại nguồn từng nhận kết quả rỗng.
- Khi Gemini trả danh sách rỗng, dùng dòng địa chỉ có cấu trúc của bài Facebook và gợi ý Đà Nẵng để tạo ứng viên cần người duyệt. Giữ dẫn chứng nguồn cho tên, địa chỉ và giờ nếu ghi ngay sau địa chỉ. Thẻ kết quả cho biết dữ liệu được lấy trực tiếp từ bài.
- Sửa prompt, kiểm tra bằng chứng và phản hồi trong `backend/src/modules/extraction/`. Thêm nhãn kết quả ở `frontend/src/components/data-studio/ExtractionResults.tsx` và mô tả quy tắc ở `docs/ai-food-extraction.md`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node -` với truy vấn PostgreSQL chỉ đọc và phản hồi Gemini rỗng | Một ứng viên Gà rán Ò Ó O, 538 đường 2 tháng 9, 15h00 - 22h00. Có 3 dẫn chứng cần duyệt. Giá và khu vực không có trong nguồn để trống. |
| `node node_modules/typescript/bin/tsc -p tsconfig.json` trong `shared` | Gói dùng chung đã cập nhật. Watcher Nest báo 0 lỗi. |
| `curl.exe` vào trang Collector và `/api/health` tại máy | Collector trả HTTP 200. Backend và PostgreSQL báo OK. |

## Việc tiếp theo

Chủ dự án chạy lại nguồn đã lưu trong Collector. Lượt Gemini trực tiếp chưa được chạy lại.
