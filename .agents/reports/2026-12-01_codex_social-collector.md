# Task 03 – Collector nguồn ẩm thực địa phương

- **Ngày:** 2026-12-01
- **Người / AI:** Codex
- **Nhánh:** `hung`, từ `main` tại `c31cc0f`

## Mục tiêu

Tiếp tục Data Studio hiện có để thu thập nguồn ẩm thực địa phương tại Đà Nẵng. Nguồn, công việc và từ khóa nằm trong PostgreSQL của LOCA_VIA. `food_places` tiếp tục là mô hình quán cho bản đồ công khai.

## Kiểm toán Task 01 và Task 02

| Task | Thành phần | Trạng thái thực tế |
|---|---|---|
| 01 | Hợp đồng dữ liệu chuẩn | Triển khai một phần. Có schema `food_places`, DTO ứng viên, issue và hợp đồng dry-run. |
| 01 | Template CSV/JSON | Triển khai một phần. Có endpoint tải CSV. JSON mảng hoặc đối tượng có `restaurants` dùng được với dry-run. Chưa có template JSON tương ứng trong ứng dụng chính. |
| 01 | Chuẩn hóa, xác thực, điểm đầy đủ | Đã triển khai. Smoke test HTTP xác nhận dry-run trả ứng viên, điểm đầy đủ và cảnh báo tọa độ. |
| 01 | Trùng quán | Triển khai một phần. Có so khớp tên chuẩn hóa trong lô. Chưa đối chiếu trùng với DB. |
| 01 | Dry-run | Đã triển khai và kiểm tra luồng JSON. |
| 01 | Import xác nhận | Bị chặn theo thiết kế cũ. Handler chưa ghi `food_places` hoặc `import_jobs`. |
| 01 | Báo cáo import | Triển khai một phần. Kết quả dry-run tồn tại. Lịch sử phiên import đã ghi DB chưa có. |
| 01 | Hợp đồng AI extraction | Chưa thấy hợp đồng nguồn dùng được trong ứng dụng chính trước Task 03. Task 03 thêm đầu vào; đầu ra trích xuất thuộc Task 04. |
| 02 | Admin Data Studio | Đã triển khai và kiểm tra điều hướng, tải route tổng quan. |
| 02 | Tổng quan | Triển khai một phần. Có gọi Places/Imports/Submissions/Moderation; dữ liệu DB của các module đó đang ở dạng khung. |
| 02 | Collector | Form khóa lưu ở đầu phiên. Đã thay phần placeholder bằng luồng Task 03 trong route cũ. |
| 02 | Nhập dữ liệu | Triển khai một phần. Wizard và dry-run hoạt động; bước ghi DB vẫn khóa. |
| 02 | Thư viện quán | Triển khai một phần. Có UI và client gọi API Places. Service danh sách trả mảng rỗng. |
| 02 | Chi tiết quán | Triển khai một phần. Có drawer và route chi tiết. Chưa kiểm tra với quán được lưu trong PostgreSQL. |
| 02 | Trung tâm duyệt | Triển khai một phần. UI và GET có sẵn; chưa có hàng đợi DB và thao tác duyệt thực tế. |
| 02 | Không gian trùng lặp | Placeholder dành cho đối chiếu DB. Dẫn sang kiểm tra trong lô của dry-run. |
| 02 | Lịch sử import | Triển khai một phần. Trang gọi endpoint, service trả danh sách trống. |

Đọc báo cáo Antigravity hiện có và kiểm tra đối chiếu với mã. Giữ các thay đổi có sẵn của nhóm, bao gồm thư mục `DA-NANG-DATA-STUDIO/` đang untracked.

## Đã làm

- `backend/src/modules/collector/` – API admin, xác thực payload, chuẩn hóa URL, lưu nhập thủ công, xem trước/xác nhận lô 30 URL, hàng đợi chạy theo yêu cầu, website/RSS, quản lý kho nguồn, quyền, bằng chứng, từ khóa và dữ liệu AI.
- `backend/src/database/`, `backend/src/app.module.ts`, `backend/package.json`, `pnpm-lock.yaml` – Pool `pg` dùng cấu hình hiện có, đăng ký module, thêm parser HTML/XML và robots.txt, kết nối tập kiểm thử.
- `backend/db/migrations/001_social_collector.sql` – Bốn bảng cộng thêm cho nguồn, công việc, từ khóa và liên kết nguồn-từ khóa. Chỉ mục duy nhất, giao dịch và advisory lock xử lý gửi trùng đồng thời. Migration khởi tạo 29 từ khóa và chạy lại được.
- `frontend/src/app/[locale]/admin/data-studio/collector/page.tsx`, `frontend/src/components/data-studio/Collector{Capture,Fields,Workspace}.tsx`, `frontend/src/lib/api/collector.ts`, `frontend/src/lib/api/client.ts`, `frontend/messages/{vi,en}.json` – Màn thu thập, quản lý quyền, hàng đợi, khám phá, lọc kho, chi tiết, đánh giá và xem JSON cho AI. Định dạng ngày theo `Asia/Ho_Chi_Minh`.
- `shared/src/contracts/collector.ts`, `shared/src/index.ts` – Kiểu quyền, dữ liệu nguồn, công việc, từ khóa, đánh giá local và `FoodExtractionInput`.
- `backend/test/collector*.test.cjs` – Kiểm thử Node tích hợp NestJS/HTTP/PostgreSQL và kiểm thử đơn vị chính sách lưu/truy xuất.
- `.env.example`, `README.md`, `docs/architecture.md`, `docs/social-collector.md` – Cấu hình, luồng thao tác, API, thang điểm và điều kiện chạy kiểm thử. [Hướng dẫn Collector](../../docs/social-collector.md)

### Quyết định triển khai

- Giữ Collector trong Data Studio và cùng PostgreSQL. Các bảng cũ dành cho đề xuất quán và import thiếu vòng đời, quyền và định danh riêng của nguồn.
- Dùng token phát triển ngẫu nhiên, giới hạn đúng API Collector, qua `RolesGuard` hiện có. Môi trường production cần auth dự án gắn danh tính admin trước guard. Facebook và TikTok chỉ có capability nhập thủ công trong cấu hình hiện tại. [Meta Page Feed](https://developers.facebook.com/docs/graph-api/reference/page/feed/) · [TikTok Display API](https://developers.tiktok.com/docs/en/display-api-overview/)
- Ưu tiên món vùng miền, quán gia đình, quán bình dân, quán trong hẻm và chợ. Dùng nhóm từ khóa theo địa danh, món, kiểu quán và khung giờ, tái sử dụng khóa món của bản đồ và hỗ trợ tìm kiếm tiếng Việt không dấu. Điểm tách khỏi mức đầy đủ và trạng thái xuất bản. Cần tối thiểu hai nhóm bằng chứng có trọng số và một tín hiệu địa phương, nếu thiếu thì `unknown`.
- Quản trị viên bấm **Chạy** để thực hiện truy xuất trong yêu cầu HTTP. Giới hạn hai công việc đồng thời và ba lần chạy mỗi công việc. Có hủy trước khi bắt đầu. Lần truy cập tiếp theo xử lý công việc bị gián đoạn và nội dung quá hạn.

## Kiểm tra

| Lệnh hoặc cách kiểm tra | Kết quả |
|---|---|
| `psql.exe -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 55483 -U locavia_test -d locavia_collector_test -f backend/db/migrations/001_social_collector.sql` | PASS trên PostgreSQL 18.6 cô lập. Chạy hai lần, khởi tạo 29 từ khóa lần đầu, lần sau thêm 0. |
| `npm.cmd --prefix backend test` với `COLLECTOR_TEST_DATABASE_URL` | PASS 8/8. Gồm 6 bài đơn vị và 2 bài HTTP tích hợp, có PostgreSQL thật và website/RSS fixture. |
| `npm.cmd run lint` | PASS. Backend và frontend chạy `tsc --noEmit`. |
| `npm.cmd run build` | PASS. Shared, NestJS và Next.js. |
| Playwright + Chrome headless | PASS cho hai route vi/en, xác nhận lô, lưu thủ công, xem dữ liệu AI, điều hướng Data Studio và MapLibre khởi tạo trên Public Map. Kiểm tra ảnh và không tràn ngang ở iPhone 13/Galaxy S9+. |
| `git diff --check` | PASS. |
| `npm.cmd run check:clean` | PASS trên worktree `hung`. Working tree `main` ban đầu báo `package-lock.json` đã untracked từ đầu phiên. |

Các lần lệnh root đầu tiên lỗi `EACCES` khi npx truy cập registry trong sandbox. Sau khi được cấp phép, lint/build chạy được. Test tích hợp đầu tiên kỳ vọng nhầm HTTP 201 cho dry-run cũ. Đã sửa theo hợp đồng đang trả 200. Kiểm thử trình duyệt phát hiện nhãn select gộp với các lựa chọn, đã dùng `htmlFor` để sửa. Nest watch trong sandbox lỗi quyền mở lại tiến trình. Smoke cuối dùng backend đã build với cấu hình phát triển.

## Tiêu chí nghiệm thu

| Tiêu chí | Trạng thái | Bằng chứng |
|---|---|---|
| Giữ repository LOCA_VIA | PASS | Làm trong repo và nhánh ban đầu. |
| Kiểm tra phần Antigravity | PASS | Đối chiếu báo cáo, mã và trạng thái Git. |
| Xác minh Task 01/02 | PASS | Bảng kiểm toán và smoke dry-run/điều hướng. |
| Giữ một ứng dụng | PASS | Dùng NestJS/Next.js hiện có. |
| Giữ mô hình `food_places` | PASS | Migration dành riêng cho nguồn và hàng đợi. |
| Nhập thủ công không dùng API nền tảng | PASS | NestJS + PostgreSQL, Playwright. |
| Nhập URL đơn | PASS | Lưu nguồn Facebook/TikTok bằng HTTP. |
| Nhập lô URL | PASS | Preview, xác nhận, giới hạn 30 và kiểm tra qua UI. |
| Chống trùng nguồn | PASS | URL chuẩn, ID ngoài, hash cho nguồn không có ID ngoài và test gửi đồng thời. |
| Kho nguồn lưu thực | PASS | Đọc lại sau khi khởi động lại backend. |
| Trạng thái công việc | PASS | Kiểm tra queued, collected, failed, permission_required, cancelled và bổ sung tay. |
| Workspace từ khóa | PASS | 29 từ khóa, tạo/sửa/ẩn, gắn nguồn và đếm. |
| Local relevance có `unknown` | PASS | Test thiếu bằng chứng và cập nhật đánh giá. |
| Truy xuất website có quyền | PARTIAL | Luồng và fixture HTML/RSS đã pass. Chưa có miền thực do nhóm xác nhận quyền thu thập. |
| Trạng thái Facebook chính xác | PASS | API và UI báo chỉ nhập thủ công. |
| Trạng thái TikTok chính xác | PASS | API và UI báo chỉ nhập thủ công. |
| Theo dõi quyền nguồn | PASS | Tách bốn quyền, kiểm tra ngày hết hạn, thu hồi nội dung/tham chiếu. |
| Chuẩn bị bàn giao AI | PASS | Đầu vào chia sẻ, endpoint đọc có kiểm tra quyền và nội dung. |
| Tiếng Việt và tiếng Anh | PASS | Kiểm tra hai route, nhãn và hiển thị tiếng Việt trên mobile. |
| Public Map hoạt động | PASS | Smoke mở `/vi` và MapLibre khởi tạo. |
| Kiểm tra bảo mật | PASS | 403 production/dev không được cấp quyền, kiểm thử đích mạng, redirect, robots và quyền nguồn bằng fixture. |
| Ghi lại kiểm thử/build | PASS | Bảng kết quả ở trên. |
| Báo cáo bàn giao | PASS | Báo cáo này và cập nhật STATUS. |

## Chưa xong / vấn đề

- Facebook Graph API và TikTok API chờ thông tin ứng dụng, phạm vi quyền đã duyệt và tài khoản/nguồn được cấp phép. Nhóm cần xác nhận hostname được phép truy xuất và bằng chứng quyền nguồn trước đợt thu thập thật.
- Xác thực JWT production, dữ liệu Places, ghi import và Review Center tiếp tục là các hạng mục nền tảng đang mở. Migration chỉ được thử trên DB kiểm thử. Giữ nguyên cấu hình `.env` hiện có.
- Chiến dịch 50 tham chiếu và 5–10 ứng viên thực chưa chạy. Fixture gắn nhãn dùng riêng ở môi trường kiểm thử.
- Dọn hết hạn theo lần truy cập Collector. Tần suất theo hostname được giữ trong tiến trình backend. Nếu triển khai nhiều tiến trình, cần phối hợp rate limit theo hostname ở tầng dùng chung.

## Việc tiếp theo cho người sau

**Task 04 – AI-powered Local Food Extraction.** Đọc `FoodExtractionInput` qua kiểm tra quyền, coi văn bản nguồn là dữ liệu không tin cậy và giữ bằng chứng ở cấp trường. Hỗ trợ nhiều ứng viên từ một nguồn. Sau khi có nhà cung cấp AI runtime được phê duyệt, đưa ứng viên vào hợp đồng xác thực và quy trình duyệt trước khi ghi dữ liệu công khai.
