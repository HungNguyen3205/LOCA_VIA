# AI TikTok và AI Auto Discovery

Hai luồng nằm trong **Quản trị → Data Studio → Thu thập dữ liệu → Thu thập bằng AI → Thu thập nguồn mới**. Chọn **TikTok** ở ô **Loại nguồn** để nhập link video hoặc bài ảnh. Chọn **Website** hoặc **RSS** để tự tìm bài. Với **Website** hoặc **RSS**, nút **Dán văn bản hoặc bản chép lời** chuyển sang xử lý nội dung đã có. Cả hai dùng quyền ADMIN, kho nguồn Collector, hàng đợi PostgreSQL, bản nháp có dẫn chứng và hồ sơ kiểm duyệt hiện có. Mỗi bài hoặc video có thể tạo nhiều ứng viên quán. Trạng thái lỗi lấy nguồn hoặc gọi AI tách riêng khỏi quyết định từ chối của admin.

## Cài đặt

1. Áp dụng migration bằng `npm run db:migrate` trên đúng PostgreSQL/PostGIS dùng bởi backend. Migration `010_food_intake.sql` mở rộng hàng đợi hiện có, thêm cấu hình/lịch sử lượt chạy và chỉ mục Video ID. Bản nháp và hồ sơ kiểm duyệt dùng các bảng có sẵn.
2. Đặt biến cấu hình cần thiết trong `.env`. Khởi động lại bằng `npm run dev` để tiến trình đọc môi trường mới.
3. Đăng nhập ADMIN rồi mở trình chọn **Loại nguồn** trong mục **Thu thập dữ liệu**. Lịch tự động cần `AUTO_DISCOVERY_ENABLED=true` ở backend và lựa chọn **Chạy theo lịch** trong giao diện. Nút chạy ngay có thể dùng với lịch tắt.

### TikTok và Gemini Free Tier

- `GEMINI_API_KEY` lấy từ project có Free Tier cho model đã chọn. Kiểm tra model và quota ở Google AI Studio trước khi đặt `GEMINI_FREE_TIER_CONFIRMED=true`. Cờ này là xác nhận của người vận hành. App không đọc trạng thái gói thanh toán của project. Giữ khóa ở backend, dùng project Free Tier riêng với các tác vụ mới.
- Đặt `GEMINI_MODEL` bằng mã Flash-Lite hiện có Free Tier cho project. Kiểm tra độ tương thích văn bản, video và JSON Schema của chính model. Biến `EXTRACTION_AI_*` tiếp tục thuộc Smart Collector.
- `AI_MAX_BATCH_SIZE` giới hạn cứng ở 20. Giao diện đề xuất 10 video mỗi lượt. `AI_MAX_CONCURRENT_JOBS` mặc định 2, có thể đặt 1. Đặt `GEMINI_REQUEST_SPACING_MS` theo quota của project nếu cần giãn yêu cầu. Khi nhận quota ngày, worker chờ mốc ngày mới theo giờ Thái Bình Dương và giữ hàng đợi.
- Khi nhận link TikTok, app mở trang video công khai trong Chrome hoặc Edge với phiên tạm không đăng nhập. Dữ liệu phát phù hợp được giữ trong RAM và dùng cho Gemini đọc chữ và lời thoại. App kiểm tra Video ID và chỉ lấy dữ liệu phát khớp bài đã gửi. Đặt `TIKTOK_BROWSER_PATH` nếu trình duyệt nằm ngoài vị trí mặc định. Khi video không phát được, app thử đọc mô tả công khai và oEmbed.
- Nhập một URL TikTok mỗi dòng. Có thể trộn link dạng `/video/…` và `/photo/…` trong cùng lượt. Nhấn Enter ở ô link hoặc dán nhiều URL để thêm dòng. Ô **Tiêu đề** là tùy chọn, có thể dán tiêu đề hay chữ ngắn có sẵn từ nguồn cùng dòng. Bấm **Bắt đầu phân tích** rồi xác nhận gửi tới Gemini. AI đọc video cùng tiêu đề bạn nhập khi trình phát công khai cung cấp video. Địa chỉ cũng có thể đến từ mô tả hoặc tiêu đề có bằng chứng. App bỏ video trùng Video ID và đưa kết quả ra theo từng video. Nếu còn thiếu hoặc metadata không có, tải MP4 thường có quyền xử lý, tối đa 8 MiB/60 giây. App gửi MP4 và tiêu đề đã nhập trong cùng yêu cầu đọc video. File đi inline tới Gemini, chỉ ở RAM của request. Phiên âm và chữ đọc được là nguồn dẫn chứng cần xác minh.
- Với bài ảnh, app lấy từng ảnh công khai theo thứ tự. Gemini chép tên, món và địa chỉ đọc được trên từng ảnh, giữ số ảnh trong bằng chứng. Kết quả có căn cứ chuyển sang Kiểm duyệt dữ liệu. Nếu TikTok yêu cầu xác minh hoặc phiên đọc thiếu ảnh, app báo trạng thái chờ. Trên máy phát triển có Chrome hoặc Edge, dùng **Xác minh trên TikTok** để mở một cửa sổ riêng từ chính link đã lưu. Người dùng thực hiện xác minh trong cửa sổ đó. App chờ tối đa 3 phút và tiếp tục phân tích khi đã đọc được đủ ảnh.
- Nếu video bị đánh dấu trùng, chọn **Mở lượt gốc**. Với video còn chờ bổ sung, nút **Phân tích từ link** chạy lại trên link đã lưu sau xác nhận.
- Nếu TikTok chỉ trả mã nhúng và thiếu tiêu đề, dán tiêu đề hoặc mô tả vào thẻ video của lượt đang mở rồi xác nhận phân tích. Có thể chọn MP4 ở cùng thẻ để dùng hình ảnh và lời thoại trong video.
- Khi tác vụ TikTok có kết quả sẵn sàng, các quán tự xuất hiện trong **Kiểm duyệt dữ liệu** để đối chiếu, bổ sung và duyệt hoặc từ chối. Với video còn thiếu dữ liệu đầu vào, có thể bổ sung MP4 trước khi dùng kết quả. Bấm **Hoàn tất và bắt đầu lượt mới** khi đã xử lý các hồ sơ cần kiểm duyệt. Video ID và lịch sử vẫn truy cập được.

Tham khảo [TikTok oEmbed](https://developers.tiktok.com/docs/en/embed-videos), [Gemini video](https://ai.google.dev/gemini-api/docs/video-understanding) và [hạn mức Gemini](https://ai.google.dev/gemini-api/docs/rate-limits).

### Auto Discovery, Ollama và SearXNG

- Cài Ollama trên máy chạy backend. Dùng `ollama pull <mã-model-local>` để tải model phù hợp RAM/GPU, sau đó đặt `OLLAMA_MODEL` hoặc chọn model Ollama trong giao diện. Chạy Ollama trên loopback và đặt `OLLAMA_BASE_URL` tương ứng. Chọn model local. Model cloud bị chặn theo nhận diện tên model.
- SearXNG là tùy chọn. Cài theo tài liệu chính thức trên máy nội bộ, thêm `json` vào `search.formats` trong cấu hình, rồi đặt `SEARXNG_BASE_URL` đến instance riêng. Có thể bỏ qua SearXNG để chỉ dùng RSS và sitemap. Dùng nút **Kiểm tra kết nối** để kiểm tra cả hai.
- Thêm tên miền chính xác, căn cứ quyền xử lý, và các URL RSS/sitemap đã biết nếu có. Có thể dùng trang chủ để phát hiện RSS/Atom và sitemap khai báo trên `robots.txt`. Tên miền phụ là một cấu hình nguồn riêng. Danh sách này độc lập với `COLLECTOR_ALLOWED_HOSTS` của Collector.
- Dùng **Ollama local** mặc định. **Gemini Free Tier** cần xác nhận Free Tier và bật quyền gửi Gemini riêng từng nguồn. **Auto** ưu tiên Gemini nếu đã cho phép, còn hạn mức và có cấu hình, rồi dùng Ollama khi Gemini thiếu cấu hình, gặp hạn mức, lỗi kết nối hoặc timeout.
- Chọn món, khu vực, giới hạn bài và concurrency. Mỗi lượt luân phiên truy vấn, ưu tiên món/khu vực ít có dữ liệu, tổng hợp URL từ tìm kiếm hoặc nguồn đã duyệt, lọc theo robots, loại nội dung không liên quan và đưa kết quả vào Kiểm duyệt dữ liệu. Nút dừng dừng công việc đang chờ và lịch. Tác vụ đã gửi ra ngoài có thể hoàn tất yêu cầu đang chạy. Khi dịch vụ AI không khả dụng sau các lượt thử, sửa cấu hình, **Tiếp tục** và dùng **Thử lại** trên bài lỗi.
- Một nguồn có thể bị hoãn sau HTTP 403/429. Địa chỉ loopback/IP riêng, URL có thông tin xác thực, redirect ra ngoài tên miền đã duyệt và nguồn `noai` bị chặn theo chính sách Collector. URL và nội dung chuẩn hóa được dùng để tránh gọi lại AI. Lịch có thể tiếp tục sau khi backend khởi động lại từ trạng thái trong PostgreSQL.

Tham khảo [cài đặt SearXNG](https://docs.searxng.org/admin/installation.html), [SearXNG JSON API](https://docs.searxng.org/dev/search_api.html) và [structured outputs của Ollama](https://docs.ollama.com/capabilities/structured-outputs).

## Kiểm duyệt, đối chiếu và công bố

Nút **Mở hồ sơ kiểm duyệt** vào đúng hồ sơ chung. Dùng bằng chứng để xác minh tên, địa chỉ và vị trí do admin đối chiếu. Với quán đã có, màn hình cho so khớp tên/địa chỉ/tọa độ, gắn nguồn bổ sung hoặc đánh dấu chi nhánh khác. Trạng thái duyệt ở hồ sơ là kết quả nội bộ. Bước xuất hiện trên bản đồ dùng mục **Xuất bản** hiện hữu và cần quyền xuất bản nguồn cùng các trường của bản đồ.

Số liệu trong thẻ là thời gian quan sát của máy chủ cho lần xử lý gần nhất, không tính thời gian chờ hàng đợi. Lịch sử có mã lỗi, số lần thử, URL và số ứng viên. Mục tiêu 2–5 giây cho metadata và 15–45 giây cho video cần benchmark với model và nguồn thật.

## Kiểm thử

`npm --prefix backend test` chạy unit test và kiểm tra auth. Chuẩn bị DB riêng tên `locavia_collector_test`, áp dụng migration lên đó và đặt `COLLECTOR_TEST_DATABASE_URL` để chạy các ca tích hợp PostgreSQL. Fixture dành riêng cho kiểm thử mô phỏng Gemini/TikTok và chạy HTTP nội bộ cho Ollama/SearXNG. Chạy `npm --prefix backend run lint`, `npm --prefix frontend run lint` và `npm --prefix frontend run build` cho kiểm tra TypeScript và bản build production.

