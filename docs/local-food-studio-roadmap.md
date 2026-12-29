# Bàn giao Local Food Data Studio

**Trạng thái tổng thể — IMPLEMENTED — AWAITING HUMAN TESTING**

Ngày 2026-12-01 · Nhánh `main` · Các thay đổi đang ở workspace. Tài liệu này bao gồm phần còn thiếu của Task 04 và Task 05–08. Phạm vi rà soát là mã nguồn, hợp đồng, migration và Git diff. Chủ dự án sẽ chạy nghiệm thu.

## Tiến độ và phạm vi

| Hạng mục | Trạng thái | Phạm vi |
|---|---|---|
| Nền Task 01–03 | IMPLEMENTED — UNTESTED trong đợt này | Dùng hợp đồng chuẩn hóa của Import Dry-run, phiên đăng nhập JWT/ADMIN, kho nguồn Collector, từ khóa, quyền và API hiện có. |
| Task 04 · Phụ thuộc đầu vào | IMPLEMENTED — UNTESTED | Nhập thủ công, văn bản, caption, transcript và website/RSS được phép tiếp tục dùng luồng sẵn có. Ảnh menu từ nguồn đã lưu hỗ trợ PNG/JPEG chuẩn cơ sở, tối đa 4 MB, khi model/runtime được bật ảnh và JSON mode. Kết quả ảnh được đánh dấu để đối chiếu bản gốc. Tệp ảnh và bản chép toàn ảnh không lưu trong cơ sở dữ liệu. Trường trích xuất có dẫn chứng và ứng viên đi vào hàng chờ riêng. |
| Task 04 · Kết nối ảnh thực tế | BLOCKED | Cần endpoint, model, tài khoản runtime được phép xử lý ảnh và nguồn có quyền lưu trữ, AI, tham chiếu. Ảnh không có thông tin nhận diện quán rõ ràng có thể không tạo ứng viên menu. |
| Task 05 · Đối chiếu và xác minh | IMPLEMENTED — UNTESTED | So sánh tên/tên khác, địa chỉ đã chuẩn hóa và khoảng cách PostGIS. Phân biệt khác số nhà, gần/xa và chi nhánh. Hiển thị các nguồn, thời gian, dẫn chứng, thiếu thông tin, mâu thuẫn và quyết định cấp trường. Cho phép nhiều nền tảng và khảo sát nhập thủ công cùng tham chiếu một quán. Duyệt nội bộ là hành động riêng. |
| Task 05 · Hợp nhất | PARTIAL | Có thao tác ADMIN gắn hồ sơ đã xác minh vào quán khớp mạnh và ghi nhật ký. Giữ menu, ảnh, check-in, phản hồi, tham chiếu và lịch sử ở bản ghi gốc. Hợp nhất hai quán chuẩn và chuyển khóa ngoại/lịch sử chờ quy tắc dữ liệu của nhóm. |
| Task 06 · Điều kiện xuất bản | IMPLEMENTED — UNTESTED | ADMIN duyệt nội bộ, xác minh tên, địa chỉ, tọa độ quán, đối chiếu nguồn và xử lý quán khớp mạnh trước khi xuất bản. Xuất bản/gỡ là quyết định riêng. Khi nguồn của trường đã xuất bản hết hạn hoặc bị thu quyền, truy vấn công khai loại quán liên quan. Việc khôi phục quyền cần một quyết định xuất bản mới. |
| Task 06 · Tích hợp bản đồ | IMPLEMENTED — UNTESTED | Workspace dùng lại MapLibre và marker. Places API dùng `food_places`, `menu_items` và PostGIS. Bản đồ giữ thiết kế hiện có, thêm lọc khu vực và đặc trưng, tiếp tục lọc món và giá. Quán Alpha đã duyệt phải có ngày xác minh, địa chỉ, tọa độ và URL nguồn. Demo bị loại ở tất cả chế độ của Places API. |
| Task 07 · Chiến dịch, lịch, hàng đợi | IMPLEMENTED — UNTESTED | Chọn khu vực đã duyệt, nhóm từ khóa, nguồn có quyền. Có thể đặt lịch website/RSS theo từng chiến dịch; theo dõi thời điểm, lỗi, thử lại và hủy khi còn chờ. Hàng đợi tái dùng công việc Collector và Smart Collector. Bộ lập lịch tắt mặc định. AI theo lô yêu cầu ADMIN chọn nguồn và xác nhận lượt chạy có thể phát sinh phí. |
| Task 07 · Quyền và phạm vi tự động | PARTIAL | Tự động dùng danh sách URL/RSS đã duyệt. Từ khóa và khu vực dùng để tổ chức phạm vi khám phá. Truy tìm URL tự động từ công cụ tìm kiếm còn mở. Khi phát hiện nội dung website/RSS đổi, hệ thống giữ nguồn cũ làm bằng chứng và lập yêu cầu xác minh lại cho trường liên quan. |
| Task 07 · Facebook/TikTok tự động | BLOCKED | Dùng nhập thủ công qua Collector. API tự động chờ ứng dụng, quyền và nguồn/tài khoản được nền tảng cho phép. |
| Task 07 · Quá hạn | IMPLEMENTED — UNTESTED | Có quét tuổi giá, giờ, địa chỉ và tình trạng hoạt động; ghi yêu cầu và quyết định. Với hồ sơ Data Studio, đánh dấu đã xác minh lại yêu cầu bằng chứng mới hơn yêu cầu. Quán Alpha chưa có quy trình cập nhật từng trường qua Studio nên có thể đóng yêu cầu kèm ghi chú. |
| Task 08 · Điểm, gợi ý, phân tích | IMPLEMENTED — UNTESTED | Dùng bản ghi đủ điều kiện xuất bản và trường có quyền công khai. Điểm dùng lại trọng số Collector và cần ít nhất hai chiều có trọng số cùng một dấu hiệu bản địa. Gợi ý theo món, khu vực, giá hoặc bán kính; nêu loại bằng chứng và không dùng độ nổi tiếng để xếp hạng. Dashboard hiển thị độ phủ, dữ liệu thiếu/quá hạn, nguồn, phân bố điểm và khoảng trống. Quán Alpha thiếu bằng chứng có cấu trúc vẫn là chưa đủ để xếp hạng. |

## Chạy trên PostgreSQL/PostGIS hiện có

Dùng Node.js từ 22.12, ở thư mục gốc LOCA_VIA. Bảo toàn `.env` hiện tại và xác nhận thông tin kết nối trỏ đúng cơ sở dữ liệu phát triển của LOCA_VIA. Nếu cần cài phụ thuộc, dùng `npx -y pnpm@9.15.0 install --frozen-lockfile`. Chạy hai lệnh dưới đây theo thứ tự.

```powershell
npm.cmd run db:migrate
npm.cmd run dev
```

Đăng nhập bằng tài khoản ADMIN tại `http://localhost:3000/vi/login`. Nếu DB phát triển đã có schema mà chưa có tài khoản ADMIN, dùng quy trình `npm.cmd run db:admin -- <email> <mật-khẩu>` của repo. Trang bắt đầu là `http://localhost:3000/vi/admin/data-studio`, bản đồ công khai là `http://localhost:3000/vi` và backend mặc định ở cổng 4000. Các route quản trị cũng có locale `en`.

### Biến cấu hình

| Biến | Mục đích |
|---|---|
| `DATABASE_URL` hoặc `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Kết nối PostgreSQL/PostGIS phát triển hiện có. |
| `JWT_SECRET`, `BACKEND_URL` | Chữ ký xác thực phía server và đích proxy nội bộ của frontend. |
| `COLLECTOR_ALLOWED_HOSTS` | Danh sách hostname HTTPS chính xác đã được duyệt, cách nhau bằng dấu phẩy. Collector tiếp tục kiểm tra robots, đích mạng và chuyển hướng. |
| `EXTRACTION_AI_BASE_URL`, `EXTRACTION_AI_MODEL`, `EXTRACTION_AI_API_KEY` | Endpoint Chat Completions tương thích OpenAI, model và khóa runtime của nhóm. Máy chủ ngoài loopback yêu cầu HTTPS và khóa. |
| `EXTRACTION_AI_IMAGE_ENABLED` | Mặc định `false`. Chỉ bật nếu endpoint và model hỗ trợ cả ảnh lẫn JSON mode và được phép xử lý ảnh. |
| `EXTRACTION_AI_TIMEOUT_MS`, `EXTRACTION_AI_MAX_INPUT_CHARS`, `EXTRACTION_AI_MAX_OUTPUT_TOKENS`, `EXTRACTION_AI_MAX_CANDIDATES`, `EXTRACTION_AI_MAX_CONCURRENT` | Các giới hạn nội dung và thực thi Smart Collector. |
| `FOOD_STUDIO_SCHEDULER_ENABLED` | Mặc định `false`. Bật tiến trình lịch website/RSS và quét quá hạn. Chiến dịch mới vẫn tắt lịch. |
| `FOOD_STUDIO_APPROVED_AREAS` | Danh sách tên phạm vi được phép, cách nhau bằng dấu phẩy, mặc định Đà Nẵng. Dùng tên khu vực do nhóm xác nhận. |
| `FOOD_STUDIO_WEB_DAILY_JOBS`, `FOOD_STUDIO_WEB_JOBS_PER_MINUTE`, `FOOD_STUDIO_AI_DAILY_JOBS`, `FOOD_STUDIO_WORKER_CONCURRENCY` | Mặc định 20 lượt web/ngày, 2 lượt web/phút, 6 lượt AI/ngày và 1 luồng. Ngày tính theo giờ Việt Nam. Đây là ngân sách lượt xử lý hàng đợi. Một lượt web có thể thực hiện thêm kiểm tra robots hoặc chuyển hướng. Lượt trích xuất Smart Collector lẻ vẫn có giới hạn riêng. |
| `FOOD_STUDIO_STALE_DAYS` | JSON tùy chọn cho `price`, `hours`, `address`, `businessStatus`, mặc định lần lượt 45, 30, 180, 45 ngày. |
| `COLLECTOR_RELEVANCE_WEIGHTS`, `FOOD_STUDIO_RECOMMEND_MIN_SCORE` | JSON trọng số nguyên không âm tổng 100 và ngưỡng điểm gợi ý mặc định 35. |

## Route, API và tệp

| Giao diện | API |
|---|---|
| `/vi/admin/data-studio/collector` | `POST /api/admin/data-studio/extraction/jobs/image`, `POST /api/admin/data-studio/extraction/jobs/:id/retry-image`. Multipart trường `image`, `confirmed=true`, và `sourceId` khi mở job mới. Có thể gửi thêm `area`. |
| `/vi/admin/data-studio/review`, `/vi/admin/data-studio/duplicates` | `GET/POST /api/admin/data-studio/verification`, `GET /:id`, `POST /:id/sources`, `POST /:id/fields`, `POST /:id/place-match`, `POST /:id/decision` dưới cùng prefix. |
| `/vi/admin/data-studio/publication` | `GET /api/admin/data-studio/publication`, `GET /:id`, `POST /:id/publish`, `POST /:id/withdraw` dưới cùng prefix. |
| `/vi/admin/data-studio/automation` | `GET /api/admin/data-studio/automation`, `POST /campaigns`, `/campaigns/:id`, `/campaigns/:id/schedule`, `/campaigns/:id/queue`, `/extraction`, `/run`, `/jobs/:id/cancel`, `/rechecks/scan` và `/rechecks/:id` dưới cùng prefix. |
| `/vi/admin/data-studio/intelligence` | `GET /api/admin/data-studio/intelligence`. |
| `/vi`, `/vi/places/:id` | `GET /api/places` và `GET /api/places/:id`. Truy vấn nhận `district`, `characteristic`, `sort=local` và `radiusKm` (0,1–50, đi cùng `lat` và `lng`), bên cạnh tìm kiếm, món, dải giá có sẵn và cận tùy chọn `minPriceVnd`/`maxPriceVnd`. |

- `backend/src/modules/food-studio/` chứa xác minh, so khớp, xuất bản, chiến dịch, xác minh lại và phân tích.
- `backend/src/modules/{collector,extraction,places,feedback}/` nối quyền nguồn, hàng đợi, ảnh menu và điều kiện công khai. `backend/src/app.module.ts` đăng ký module.
- `shared/src/contracts/{food-verification,food-publication,food-automation,food-intelligence,extraction,places}.ts` chứa hợp đồng. `shared/src/search.ts` dùng chung bộ lọc.
- `frontend/src/app/[locale]/admin/data-studio/` và `frontend/src/components/data-studio/` nối workspace, sidebar và Collector. `frontend/src/components/map/` giữ MapLibre, marker và thẻ quán. Bản dịch trong `frontend/messages/{vi,en}.json`.
- `005_food_verification.sql` thêm hồ sơ, nguồn, quyết định từng trường, đối chiếu và chi tiết log. `006_food_publication.sql` thêm trạng thái xuất bản, cổng quán công khai và phiên bản menu do Studio tạo. `007_food_automation.sql` thêm chiến dịch, hàng đợi, hoạt động và xác minh lại. `008_food_intelligence.sql` thêm cách chiếu bằng chứng công khai và hàm tính điểm. `009_food_extraction_image.sql` bổ sung loại đầu vào của job và xử lý thu hồi quyền ảnh. Các migration bổ sung cho cùng database và giữ bảng chuẩn `food_places`.

## Checklist nghiệm thu thủ công cho chủ dự án

- [ ] Áp migration theo thứ tự trên DB phát triển. Kiểm tra API công khai và UI quản trị với khách, người dùng thường và ADMIN.
- [ ] Tạo nguồn thủ công hợp lệ và nguồn bị giới hạn. Gửi một ứng viên từ Smart Collector, giữ các trường chưa rõ ở trạng thái chưa xác minh. Khi có model được phép, thử ảnh menu PNG/JPEG, ảnh sai định dạng, ảnh thiếu tên quán, thu hồi quyền và thử lại với đúng ảnh.
- [ ] Đối chiếu hai nguồn về cùng một quán và một nguồn về chi nhánh khác. Xem nguyên văn, mâu thuẫn giá/địa chỉ, quyết định từng trường và lịch sử. Gắn hồ sơ vào quán khớp mạnh và đối chiếu menu/ảnh trước, sau.
- [ ] Thử xuất bản khi còn thiếu tọa độ, thiếu quyền nguồn hoặc chưa duyệt. Sau khi xác minh và duyệt, xác nhận bản đồ/chi tiết hiển thị đúng. Gỡ hoặc thu hồi quyền nguồn rồi kiểm tra API công khai, tìm kiếm, check-in và feedback.
- [ ] Tạo chiến dịch với URL website/RSS đã được duyệt. Kiểm tra chặn khu vực ngoài phạm vi, nguồn Facebook/TikTok thủ công, lệnh hủy, gửi lại lô, ngân sách và nhật ký thử lại. Dùng dữ liệu phát triển khi tự bật lịch.
- [ ] Xếp lô AI với nguồn đã được cấp quyền. Xác nhận từng lượt chạy và kiểm tra trạng thái khi hết ngân sách. Các ứng viên còn nằm trong hàng chờ hoặc workspace AI đến khi ADMIN thao tác.
- [ ] Quét quá hạn, mở yêu cầu, xác minh lại bằng chứng mới và ghi quyết định. Mở dashboard vào thời điểm có/không có dữ liệu. Đối chiếu số liệu với danh sách quán xuất bản và kiểm tra gợi ý theo món, giá, khu vực và lý do hiển thị.
- [ ] Kiểm tra vi/en và thao tác trên điện thoại sau khi dữ liệu đã được chuẩn bị.

## Phần ngoài phạm vi nghiệm thu này

`imports/confirm` giữ trạng thái cũ. Hợp nhất hai bản ghi quán chuẩn cần quy trình xử lý các quan hệ và lịch sử của nhóm. Các API tự động Facebook/TikTok và tính tương thích thật của model ảnh chờ quyền/cấu hình. Đối chiếu địa lý của các chiến dịch dựa trên phạm vi và URL do nhóm khai báo. Độ phủ, độ trễ khi dữ liệu tăng và kết quả migration cần chủ dự án kiểm tra.
