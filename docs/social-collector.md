# Thu thập nguồn ẩm thực địa phương Đà Nẵng

Collector nằm trong Data Studio hiện có tại `/vi/admin/data-studio/collector` và `/en/admin/data-studio/collector`. Mở từ `/vi/admin/data-studio` → **Thu thập dữ liệu**. Người dùng quản trị xác nhận quyền nguồn, lưu văn bản và quan sát có thể kiểm chứng, rồi đưa nguồn vào kho để rà soát. Bảng `food_places` tiếp tục là dữ liệu quán dùng cho bản đồ công khai.

## Khởi động trong môi trường phát triển

1. Dùng PostgreSQL phát triển của LOCA_VIA. Áp dụng migration cộng thêm bằng tài khoản có quyền tạo bảng trong cơ sở dữ liệu đó. Thay tên user, cơ sở dữ liệu và cổng theo cấu hình cục bộ.

   ```powershell
   psql.exe -X -W -h localhost -p 5432 -U locavia -d locavia -v ON_ERROR_STOP=1 -f backend/db/migrations/001_social_collector.sql
   ```

2. Tạo khóa riêng cho phiên phát triển và chạy monorepo. Đặt `COLLECTOR_ALLOWED_HOSTS` bằng danh sách hostname chính xác, phân cách bằng dấu phẩy, sau khi xác nhận quyền thu thập của từng nguồn. Nếu danh sách trống, website và RSS chỉ dùng chế độ nhập thủ công.

   ```powershell
   $env:COLLECTOR_DEV_ADMIN_TOKEN = node -e "process.stdout.write(require('node:crypto').randomBytes(32).toString('base64url'))"
   $env:COLLECTOR_ALLOWED_HOSTS = ''
   npm.cmd run dev
   ```

3. Mở `http://localhost:3000/vi/admin/data-studio/collector` và nhập khóa phiên phát triển. Trình duyệt giữ khóa trong bộ nhớ của trang. Dùng `DATABASE_URL` hoặc cấu hình PostgreSQL hiện có để kết nối backend. Token phát triển chỉ cấp vai trò admin cho API Collector trong `NODE_ENV=development`. Khi triển khai production, auth của dự án phải gắn người dùng đã xác thực với vai trò `ADMIN` vào request.

## Quy trình

- **Facebook và TikTok.** Chọn nền tảng, nhập URL và phần nội dung có quyền sử dụng. Chỉ giữ dữ kiện về quán và trích đoạn cần thiết cho việc đối chiếu. Có thể bổ sung tham chiếu trang Facebook, caption, bản chép lời, món ăn, quán, giá VND, ngày đăng và ghi chú. Nhập căn cứ cấp quyền rồi bấm **Lưu nguồn**. **Chỉ lưu đường dẫn** dùng khi muốn bổ sung nội dung sau.
- **Website hoặc RSS.** Nhập URL HTTPS của miền cho phép. Chọn truy xuất tự động, quyền tham chiếu, quyền lưu và căn cứ cấp quyền. Bấm **Xem trước**, **Xác nhận lưu lô**, rồi bấm **Chạy** trong hàng đợi. Chỉ URL được chỉ định và đích chuyển hướng hợp lệ được truy xuất. RSS đọc tối đa 12 mục từ feed và giữ trích đoạn dưới một nguồn.
- **Nhiều URL.** Chọn **Nhập hàng loạt**, mỗi dòng một URL, tối đa 30. Xem phân loại và URL trùng trước khi xác nhận. Lô được xếp hàng chờ thao tác **Chạy**. Có thể sử dụng **Bổ sung nội dung** từ công việc cần xử lý thủ công.
- **Khám phá.** Lọc nhóm từ khóa, món và địa danh. Có thể sửa, tạo hoặc ẩn từ khóa. Liên kết tìm kiếm được mở thủ công trên trình duyệt. Chọn **Gắn vào nguồn mới** để theo dõi số nguồn và thời điểm thu thập gần nhất theo từ khóa.
- **Kho nguồn và AI.** Lọc theo nền tảng, trạng thái, mức độ phù hợp địa phương, loại quyền, mức sẵn sàng AI và từ khóa. Dùng **Chi tiết nguồn** để rà soát nội dung, đánh giá bằng chứng hoặc sửa quyền. **Xem dữ liệu đầu vào cho AI** chỉ xuất JSON đọc được tại chỗ khi có quyền lưu, quyền xử lý AI, thời hạn còn hiệu lực và nội dung có thể sử dụng.

## Quyền, xếp hạng và truy xuất

- Quyền tham chiếu, lưu, AI và công khai được ghi riêng. Trường quyền đã cấp yêu cầu căn cứ. Thu hồi quyền lưu xóa thân nội dung và bằng chứng. Thu hồi tham chiếu xóa URL và ID bên ngoài khỏi nguồn và công việc liên kết. Nội dung hết hạn được dọn theo thao tác Collector truy cập kho hoặc hàng đợi. Cơ chế lưu trữ và sao lưu PostgreSQL có vòng đời riêng.
- Chấm điểm trên sáu nhóm bằng chứng. Ưu tiên món vùng miền, kinh doanh địa phương hoặc độc lập, văn hóa khu dân cư, gắn kết cộng đồng, khả năng tiếp cận hằng ngày và quá trình hoạt động lâu dài. Cần ít nhất hai nhóm có trọng số dương, trong đó có một tín hiệu địa phương. Chưa đủ thì điểm là `null`. Các ngưỡng mặc định cao ≥65, vừa ≥35, thấp dưới 35. Điểm chưa phản ánh chất lượng món ăn hay mức độ xác minh của quán.
- `COLLECTOR_RELEVANCE_WEIGHTS` nhận đối tượng JSON có sáu trọng số nguyên không âm, tổng 100. Quy tắc mặc định là `regionalCuisine:30`, `localOwnership:20`, `communityRelevance:20`, `foodTradition:15`, `affordability:10`, `longstanding:5`. Bằng chứng là quan sát hoặc trích dẫn để người kiểm duyệt đối chiếu. Lượt tương tác và suy đoán nơi cư trú không tham gia chấm điểm.
- Website/RSS kiểm tra robots.txt và chỉ dẫn lưu nội dung, miền cho phép, DNS/IP và mỗi chuyển hướng. Giới hạn hai công việc truy xuất đồng thời, ba lần chạy mỗi công việc, 18 giây mỗi lần chạy và 768 KiB mỗi phản hồi. Yêu cầu gửi cùng hostname cách nhau tối thiểu một giây trong tiến trình backend. Công việc đang chạy thực thi trong yêu cầu HTTP. Sau gián đoạn, lần đọc/chạy tiếp theo ghi lỗi cho công việc bị treo quá 60 giây.
- Facebook API cần ứng dụng và quyền tạo điều kiện truy cập nội dung Trang cho mục đích đã phê duyệt. TikTok Display API giới hạn vào metadata của người tạo đã cấp quyền. Hai nền tảng hiện khả dụng qua luồng thủ công. [Meta Page Feed](https://developers.facebook.com/docs/graph-api/reference/page/feed/) · [TikTok Display API](https://developers.tiktok.com/docs/en/display-api-overview/)

## API và kiểm thử

Tiền tố `/api/admin/data-studio/collector` dùng chung cho các endpoint sau.

| Phương thức | Đường dẫn | Vai trò |
|---|---|---|
| GET | `/providers` | Khả năng và cấu hình từng nguồn |
| POST | `/preview`, `/confirm`, `/manual` | Xem trước, xác nhận lô, lưu thủ công |
| GET/POST | `/jobs`, `/jobs/:id/run`, `/jobs/:id/cancel` | Hàng đợi và lịch sử công việc |
| GET | `/sources`, `/sources/:id`, `/sources/:id/ai-input` | Kho nguồn, chi tiết và dữ liệu cho Task 04 |
| PATCH | `/sources/:id/rights`, `/sources/:id/relevance` | Cập nhật quyền và đánh giá |
| GET/POST/PATCH | `/keywords`, `/keywords/:id` | Quản lý từ khóa và số lượng nguồn |

```powershell
npm.cmd run lint
npm.cmd run build
npm.cmd --prefix backend test
```

Để chạy tích hợp PostgreSQL, áp dụng migration vào database thử nghiệm cục bộ có tên `locavia_collector_test` rồi đặt `COLLECTOR_TEST_DATABASE_URL` tới database đó. Test ghi dữ liệu tổng hợp có nhãn fixture. Website/RSS dùng phản hồi HTML/XML thử nghiệm. Các kiểm tra tích hợp quyền admin và smoke API công khai có thể chạy khi không đặt biến test database.
