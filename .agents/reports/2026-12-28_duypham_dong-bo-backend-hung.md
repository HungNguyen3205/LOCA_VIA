# Đồng bộ backend từ hung, giữ nguyên giao diện Comic

- **Ngày** 2026-12-28
- **Người / AI** duypham / Codex
- **Nhánh** `feature/duy` tại `0254e8f`, lấy chọn lọc từ `origin/hung` tại `20abd2d`.

## Mục tiêu

Nhận các thay đổi phía máy chủ mà vẫn giữ giao diện, mô hình, tọa độ và điều khiển bản đồ của Duy.

## Đã làm

- Cập nhật `backend/`, 13 migration SQL, các hợp đồng và tìm kiếm trong `shared/src/`, dữ liệu quán và thực đơn, `ml/inference/`, cấu hình mẫu, lệnh phát triển và tài liệu.
- Giữ nguyên toàn bộ `frontend/`, tệp khóa phụ thuộc, công cụ đồng bộ GLB và `.env`. Bỏ phần ghi mốc kiến trúc của `seed.mjs`, giữ API địa danh độc lập với bản đồ Comic.
- Các bộ lọc dùng chung có thể khớp thêm món trong thực đơn khi API trả `menuNames`. 19 quán chờ duyệt chưa có ngày xác minh.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` | TypeScript backend và frontend đạt |
| `npm --prefix backend test` | Build shared và backend đạt, 31 bài đạt, 3 bài tích hợp bỏ qua vì thiếu DB kiểm thử |
| `python -B -m unittest discover -s ml/inference -p test_nearby_search.py` | 9 bài đạt |
| So sánh dữ liệu dự phòng và bộ lọc với HEAD | 8 thẻ giống hệt, 2.304 tổ hợp truy vấn, món và giá cho kết quả trùng khớp |
| HTTP NestJS cục bộ với DB giả lập | 8 yêu cầu cho danh sách, chi tiết, đánh giá, icon, kiểm tra đầu vào và đăng nhập cho kết quả mong đợi |
| Chạy hai nhánh của seed với pg giả lập | Thêm và cập nhật 27 quán, 110 món, không ghi bảng landmarks |
| `git diff --check`, `git status --short -- frontend`, `node scripts/check-clean.mjs` | Đạt, frontend không đổi |

## Chưa xong / vấn đề

- PostgreSQL cục bộ từ chối kết nối. Chưa chạy migration, seed hoặc kiểm thử API trên DB thật. Chưa chạy suy luận với adapter AI.
- Đồng bộ theo tệp, chưa merge nhánh. Các xung đột giao diện vẫn cần xử lý nếu merge toàn bộ sau này.
- `npm run skills` gặp tùy chọn `-y` không được hỗ trợ. Đã khôi phục 10 skill bằng `skills install --frozen-lockfile -a claude-code codex`, giữ nguyên tệp khóa.

## Việc tiếp theo cho người sau

Trên DB phát triển riêng có PostGIS, chạy `npm run db:migrate`, kiểm tra dữ liệu quán và chạy `npm run test:api` với backend dùng đúng DB đó. Hai migration 013 có tên đầy đủ khác nhau, trình chạy theo dõi theo tên tệp.
