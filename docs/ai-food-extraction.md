# Task 04 – Thu thập thông minh bằng AI

Mở `/vi/admin/data-studio/collector` bằng tài khoản ADMIN. Giao diện tiếng Anh ở `/en/admin/data-studio/collector`. Collector dùng chung quyền nguồn, PostgreSQL và xác thực JWT của LOCA_VIA. `food_places` vẫn là dữ liệu của bản đồ công khai.

## Cấu hình phát triển

Áp dụng `npm run db:migrate`. Migration `004_food_extraction.sql` thêm bản ghi công việc và ứng viên AI vào PostgreSQL hiện có. Khi cần dừng triển khai, tắt cấu hình AI và dùng lại phiên bản app tương thích. Giữ dữ liệu phiên trích xuất cho đến khi có kế hoạch lưu trữ hoặc migration gỡ bỏ được duyệt.

Điền các biến phía backend trong `.env` hoặc môi trường triển khai rồi khởi động lại API.

| Biến | Giá trị |
|---|---|
| `EXTRACTION_AI_BASE_URL` | Base URL của dịch vụ OpenAI-compatible được phép xử lý dữ liệu nguồn, ví dụ `https://api.openai.com/v1`. Backend nối `/chat/completions`. |
| `EXTRACTION_AI_MODEL` | Tên model của provider hỗ trợ Chat Completions JSON mode. |
| `EXTRACTION_AI_API_KEY` | Khóa API của dự án trên provider. Bắt buộc cho host ngoài loopback. |
| `EXTRACTION_AI_TIMEOUT_MS` | Thời gian chờ mặc định 30.000 ms. |
| `EXTRACTION_AI_MAX_INPUT_CHARS` | Mặc định 24.000 ký tự, tính cả nội dung JSON. Nội dung dài phải chọn trích đoạn nguồn có quyền trước khi phân tích. |
| `EXTRACTION_AI_MAX_OUTPUT_TOKENS` | Tối đa 4.800 token theo mặc định. |
| `EXTRACTION_AI_MAX_CANDIDATES` | Mặc định 6 ứng viên/lượt, tối đa 12 khi cấu hình. |
| `EXTRACTION_AI_MAX_CONCURRENT` | Mặc định 2 lượt đang chạy đồng thời trên PostgreSQL. |
| `EXTRACTION_AI_IMAGE_ENABLED` | Mặc định `false`. Chỉ bật với endpoint và model được phép xử lý cả ảnh và JSON mode. |

Provider hiện dùng Chat Completions JSON mode và kiểm tra cấu trúc ở backend. HTTP chỉ được phép trên loopback cho môi trường phát triển. Nhà cung cấp bên ngoài cần HTTPS. Trạng thái cấu hình hiển thị tài nguyên phát hiện được từ cấu hình server. Tình trạng truy cập model được xác nhận qua yêu cầu thật khi quản trị viên bấm phân tích. [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)

Với Gemini API, dùng base URL `https://generativelanguage.googleapis.com/v1beta/openai`, model và khóa của dự án Google AI Studio. Endpoint Gemini dùng JSON Schema cho cấu trúc chính của lượt trích xuất và bỏ trường `store`. Backend kiểm tra chi tiết dẫn chứng và giới hạn số ứng viên, món, mâu thuẫn. Collector hiển thị riêng lỗi JSON không đọc được, phản hồi dở dang, từ chối xử lý và dữ liệu sai cấu trúc. Có thể thử lại một lượt lỗi định dạng trong **Lịch sử trích xuất** nếu còn lượt thử. [Tài liệu tương thích Gemini](https://aistudio.google.com/docs/openai#structured-output) · [Giới hạn độ phức tạp của Gemini](https://aistudio.google.com/docs/structured-output#simplifying-complex-schemas)

Khi Gemini trả HTTP 429, Collector hiển thị loại hạn mức nếu Google cung cấp chi tiết. Hạn mức API được theo dõi trên đúng dự án tạo khóa. Mở lượt gần nhất trong **Lịch sử trích xuất** và bấm **Gửi lại yêu cầu AI** khi hạn mức cho phép. Dòng **Lần gửi** cho biết số lần gửi và thời điểm gần nhất. [Google AI Studio – Rate limits](https://aistudio.google.com/rate-limit)

Nếu Gemini báo hạn mức model bằng 0, hãy kiểm tra mục **Plan** của dự án tạo khóa và hạn mức của model. Khi Google đã cấp lại hạn mức, ADMIN có thể dùng nút **Hạn mức đã khôi phục, gửi lại** ở chính lượt đã lưu. Lỗi hạn mức bằng 0 không được hàng đợi tự thử lại. [Google AI Studio – API keys](https://aistudio.google.com/api-keys)

## Quy trình

1. Chọn **Thu thập bằng AI**. Chọn nguồn đã lưu có quyền AI hoặc chọn loại nguồn rồi dán bài viết hay bản chép lời vào ô **Nội dung**. Đường dẫn nguồn là tùy chọn. Với nguồn mới, xác nhận hộp thoại khi bấm phân tích.
2. Để dùng website hoặc RSS, bấm **Thu thập website được phép** để mở luồng Collector. Dùng cấu hình allowlist và quyền của Task 03. Sau khi thu thập, bật quyền AI khi được cấp rồi mở nguồn trong Smart Collector. URL Facebook/TikTok hoạt động như tham chiếu. Để phân tích cần văn bản, caption hoặc bản chép lời được phép.
3. Bấm **Phân tích bằng AI**. Nút **Kiểm tra trạng thái** đọc kết quả đã lưu. Nếu nguồn văn bản đã dùng hết lượt thử và gặp lỗi có thể phục hồi, bấm **Phân tích lại** để tạo lượt mới.
4. Tất cả quán được trích xuất thành công vào **Kiểm duyệt dữ liệu** ở trạng thái **Chờ duyệt**. Bấm **Mở Kiểm duyệt dữ liệu** để đối chiếu nguồn, xác minh thông tin và quyết định duyệt hay từ chối. Khi mở danh sách kiểm duyệt, hệ thống cũng đưa các kết quả cũ còn đủ quyền vào danh sách. Mỗi ứng viên có một hồ sơ và phải qua xác minh trước khi duyệt.

Với provider hỗ trợ ảnh đã được cấu hình, chọn nguồn đã lưu còn quyền lưu trữ, AI và tham chiếu rồi đính kèm PNG hoặc JPEG chuẩn cơ sở tối đa 4 MB. Ảnh nằm trong bộ nhớ của lượt xử lý, metadata bị bỏ trước khi gửi. Chữ và giá từ ảnh cần đối chiếu bản gốc. Hãy đính kèm lại đúng ảnh khi thử lại. Chế độ **Nhập thủ công** tiếp tục dùng Collector Task 03.

## Dữ liệu và quyền

- `FoodExtractionInput` được lấy từ Collector bằng ID nguồn. Server kiểm tra quyền lưu, AI và hạn dùng trước yêu cầu. Server kiểm tra lại quyền khi ghi kết quả, sửa và chuyển duyệt. Nguồn bị thu hồi AI hoặc hết hạn qua cơ chế dọn của Collector sẽ xóa bản AI/chỉnh sửa và rút trích dẫn khỏi hàng chờ.
- Backend gửi các đoạn nội dung cần thiết, bản chép lời, dữ kiện có sẵn và metadata được Collector trích xuất. Dữ liệu cấu hình, ID tài khoản, khóa, URL nguồn và nhận định reviewer không nằm trong prompt. Không có công cụ đi kèm yêu cầu model. URL provider do server cấu hình và yêu cầu từ chối chuyển hướng.
- Prompt `locavia-food-extraction-3` và schema `1` được ghi theo từng việc. Độ phù hợp địa phương dùng để xếp ưu tiên duyệt các quán đã nhận diện. Dẫn chứng phải có trong đúng đoạn nguồn và thuộc phần trích của ứng viên. Ô **Địa chỉ hoặc khu vực gợi ý** trong form nhập nội dung mới điền sẵn Đà Nẵng. Có thể sửa trước khi phân tích, hoặc xóa để bỏ gợi ý. Trường địa chỉ và khu vực vẫn cần căn cứ trong nguồn. Giá theo người và khuyến mãi được giữ riêng. Khoảng giá chung không suy ra từ danh sách món. Dữ liệu suy luận hoặc mâu thuẫn cần người xác minh.
- Khi đoạn nguồn cùng tên quán hoặc địa chỉ đầy đủ khớp, Collector giữ các thông tin có dẫn chứng. Trường trả về thiếu bằng chứng, kể cả tên quán, được để trống và đánh dấu cần xác minh. Từng món và giá được đối chiếu riêng. Chỉ dẫn chứng khớp nguồn được dùng để chấm độ phù hợp địa phương hoặc ghi nhận mâu thuẫn. Việc kiểm tra trộn dữ kiện giữa các quán vẫn áp dụng.
- Khi nguồn có số nhà và tên đường gắn với một quán nhưng chưa ghi tên, Collector giữ bản nháp địa chỉ có dẫn chứng. Xác minh tên tại trang Kiểm duyệt dữ liệu. Nếu AI trả danh sách rỗng, sai định dạng, bằng chứng không khớp hoặc hết thời gian chờ cho bài Facebook, Collector có thể lấy dữ kiện trực tiếp từ một dòng địa chỉ rõ ràng hoặc từ một câu chỉ vị trí của quán. Tên quán và khu vực được lưu theo thông tin trong nguồn. Khi phân tích lại cùng nguồn và cấu hình, Collector có thể khôi phục lượt đã lưu mà không gọi lại nhà cung cấp.
- Nếu bài chưa ghi tên quán, Gemini được hướng dẫn lấy món chính có dẫn chứng. Collector hiển thị món đó dưới dạng tên tạm. Với một bản nháp trích trực tiếp từ bài, tên tạm cũng có thể lấy từ cụm ghi món rõ ở phần đầu. Người dùng xác minh tên quán tại trang Kiểm duyệt dữ liệu.
- Fingerprint gồm nội dung, gợi ý khu vực, provider, model, prompt và schema. Cùng nguồn và phiên bản đang chạy được trả lại theo ID đã có. Tối đa hai lần chạy cho lỗi tạm thời. Nếu phần nhận diện quán không khớp nguồn, quản trị viên có thể chủ động gửi lại một lần trong Collector. Backend giới hạn số lần gọi theo quản trị viên, timeout, dung lượng JSON và số ứng viên. UI chỉ hiển thị token nếu provider trả số liệu.
- Data Foundation cung cấp `dryRun` để chuẩn hóa và đánh dấu trùng trong lô. Places bổ sung so tên và địa chỉ với dữ liệu hiện có. Trùng tên ở địa chỉ khác vẫn cần kiểm tra chi nhánh. Quy trình đối chiếu, xác minh và xuất bản mô tả trong [bàn giao Local Food Data Studio](local-food-studio-roadmap.md).
- Các API dưới `/api/admin/data-studio/extraction` dùng ADMIN. Đầu vào, lượt chạy, chỉnh sửa và chuyển duyệt giới hạn ở backend. Hàng chờ dùng `place_submissions`; thao tác lưu ghi `moderation_logs`.

## Kiểm thử

`npm.cmd --prefix backend test` chạy test chính sách, provider HTTP loopback và tích hợp khi đặt `COLLECTOR_TEST_DATABASE_URL`. Chỉ dùng PostgreSQL kiểm thử được đặt tên theo quy ước Collector. Test fixture dùng tên quán hư cấu, gồm nhiều quán, giá từng món, thiếu dữ liệu, nội dung chèn chỉ thị và lượt xem. Credentials provider thật phải được cấp độc lập để kiểm tra truy xuất AI bên ngoài.
