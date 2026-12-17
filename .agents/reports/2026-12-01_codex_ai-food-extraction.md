# Task 04 – AI Smart Collector

- Ngày 2026-12-01
- Người thực hiện Codex
- Nhánh `main`, nền `110128c`, thay đổi chưa commit

## Mục tiêu

Chuyển nội dung nguồn đã được cấp quyền thành ứng viên quán ở Đà Nẵng có thể đối chiếu từng trường, chỉnh sửa và gửi vào hàng chờ kiểm duyệt của Data Studio.

## Tiếp nhận

- Task 01 có hợp đồng dữ liệu, chuẩn hóa, độ đầy đủ, cảnh báo và phát hiện trùng trong lô qua `ImportsService.dryRun`. Xác nhận import vào dữ liệu chính thức còn dở.
- Task 02 có giao diện Data Studio và Review Center. Task 04 kết nối `SubmissionsService` với `place_submissions` để hiển thị ứng viên `PENDING`.
- Task 03 đã gộp vào Alpha của `main`. Collector dùng quyền lưu, quyền AI, thời hạn nguồn và xác thực JWT ADMIN. Các quyền đã xác minh qua đường HTTP. Trợ lý hội thoại hiện vẫn là khung.

## Đã làm

- `backend/src/modules/extraction/` triển khai provider Chat Completions tương thích OpenAI, prompt riêng `locavia-food-extraction-1` và schema `1`, chuẩn bị và kiểm tra dữ liệu, khử trùng job theo fingerprint, retry, biên tập và chọn ứng viên gửi duyệt.
- `backend/db/migrations/004_food_extraction.sql` thêm `ai_extraction_jobs` và `ai_extraction_candidates` trong PostgreSQL LOCA_VIA. Kết quả AI kiểm tra được giữ cùng bản sửa riêng. Trigger dọn kết quả và rút nội dung sao chép khỏi hàng chờ khi quyền hoặc hạn lưu không còn hiệu lực.
- `backend/src/modules/collector/`, `places/`, `submissions/` chia sẻ quyền và điểm local, tìm trùng tên/địa chỉ và lưu hàng chờ. Hàng chờ dùng `place_submissions` và ghi `moderation_logs`. Mô hình công khai tiếp tục là `food_places`.
- `shared/src/contracts/extraction.ts` và `shared/src/index.ts` thêm hợp đồng job, bản nháp, menu, giá VND, bằng chứng và ứng viên. `FoodExtractionInput` tiếp tục lấy từ Collector.
- `frontend/src/components/data-studio/{SmartCollector,ExtractionResults}.tsx`, route Collector/Review Center hiện có, API client và bản dịch vi/en tạo luồng dán hoặc chọn nguồn, xem bằng chứng, xem mâu thuẫn và trùng lặp, sửa và lưu nhiều ứng viên.
- `backend/test/extraction*.test.cjs` và `backend/test/fixtures/extraction.cjs` bổ sung fixture hư cấu cùng test HTTP và PostgreSQL. `.env.example` có cấu hình không chứa bí mật. [Luồng và cấu hình Task 04](../../docs/ai-food-extraction.md)

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm.cmd --prefix backend test` trước khi sửa | 7 PASS, 1 SKIP vì chưa đặt URL DB test. |
| `npm.cmd run db:migrate` | PASS. Chạy 001–004 trên database kiểm thử và áp dụng riêng 004 trên bản phát triển. |
| `npm.cmd --prefix backend test` với `COLLECTOR_TEST_DATABASE_URL` | 16/16 PASS. Dùng HTTP fixture tương thích Chat Completions, NestJS thật và PostgreSQL. |
| `npm.cmd run test:api` | 19/19 PASS với tiến trình và database Alpha kiểm thử riêng. |
| `npm.cmd run lint` | PASS TypeScript backend và frontend. |
| `npm.cmd run build` | PASS Shared, NestJS và Next.js. Dùng output build riêng, hoàn nguyên hai thay đổi cấu hình do Next tự sinh. |
| Playwright trên iPhone 13 và Galaxy S9+ | PASS hiển thị vi/en, đổi mode, provider chưa cấu hình, kiểm tra quyền và dữ liệu rỗng, loading, bằng chứng, sửa trường, lưu hàng chờ và không tràn ngang. API quản trị được kết nối fixture trong smoke UI. |
| HTTP thực trên `localhost:3000` | PASS đăng nhập ADMIN, HTTP Collector, trạng thái provider chưa cấu hình, route bản đồ và Places có dữ liệu. |
| `git diff --check` | PASS. |

Lần đầu smoke trình duyệt dùng bộ chọn khớp cả tên quán lẫn trích dẫn. Đã sửa bộ chọn và kiểm tra lại. Chrome có một lần ngắt kết nối khi mở bản đồ. Lần cuối xác minh route bản đồ và Places bằng HTTP từ runner.

## Tiêu chí nghiệm thu

| Nhóm | Tiêu chí | Kết quả |
|---|---|---|
| Kiến trúc | Giữ repo LOCA_VIA và ứng dụng hiện có | PASS |
| Kiến trúc | Dùng Data Foundation và Social Data Collector | PASS |
| Kiến trúc | Dùng PostgreSQL/PostGIS hiện có và giữ `food_places` làm mô hình công khai | PASS |
| AI | Provider có giao diện, hợp đồng cấu trúc và prompt có phiên bản | PASS bằng fixture HTTP |
| AI | Dán văn bản có quyền và chạy qua provider đã cấu hình | PASS bằng fixture HTTP |
| AI | Tách nhiều quán, món và giá | PASS |
| AI | Giữ dữ liệu thiếu, kiểm tra bằng chứng và cấu trúc | PASS |
| AI | Điểm local từ bằng chứng, loại tín hiệu lượt xem đơn thuần | PASS |
| AI | Phát hiện trùng trong lô và tìm khớp tên, địa chỉ ở Places | PASS |
| UI | Smart Collector trong route cũ, giữ nhập thủ công | PASS |
| UI | vi/en, tông cam–kem và giao diện mobile | PASS qua smoke trên hai cấu hình |
| UI | Có loading, lỗi, xem kết quả, sửa và lưu chọn lọc | PASS qua smoke và test API |
| Quyền | Kiểm tra quyền, chưa xác thực 401 và USER 403 | PASS |
| Quyền | Bí mật chỉ ở server, prompt không có khóa hay công cụ | PASS |
| Quyền | Nội dung chứa chỉ thị đi qua vùng dữ liệu và kiểm tra dẫn chứng | PASS theo fixture |
| Quyền | Giới hạn kích thước, thời gian, retry và số việc đang chạy | PASS theo test và kiểm tra cấu hình |
| Quyền | Lưu nhiều lần chỉ tạo một đề xuất, không ghi `food_places` | PASS |
| Hồi quy | Bản đồ, Places API và luồng Alpha | PASS |
| Bàn giao | Tài liệu, kết quả test và build | PASS |
| Điều kiện | AI provider live | BLOCKED do bản phát triển chưa cấu hình thông tin dịch vụ được phép |
| Điều kiện | Ảnh menu | BLOCKED do provider triển khai hỗ trợ văn bản |
| Điều kiện | Website được cấp quyền trên miền thực | PARTIAL. Có luồng Collector và fixture metadata website. Chưa gọi nguồn thật |

## Việc tiếp theo

Task 05 có thể dùng bản ghi `PENDING`, bản sửa và bằng chứng trường để đối chiếu thực thể. So tên và địa chỉ trong Task 04 chỉ là cảnh báo cơ bản. Nghiệp vụ xác minh, ghép chi nhánh và nhập dữ liệu công khai thuộc Task 05.
