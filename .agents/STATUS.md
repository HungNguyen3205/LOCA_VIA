# STATUS – tiến độ dự án

> Đọc lại file này **sau mỗi `git pull`**. Cập nhật khi nhận việc và khi xong việc (cùng commit với code).
> Cập nhật lần cuối: 2026-12-17 (Alpha)

## Giai đoạn hiện tại

**Alpha** – luồng bản đồ → chi tiết → chỉ đường → check-in → feedback → admin duyệt đã chạy trên PostgreSQL/PostGIS thật (8 quán thật đã xác minh). Cần: thử ngoài thực địa, thêm quán, hình cuối.

## Đang làm

> Nhận việc: thêm 1 dòng trước khi bắt đầu, commit + push sớm để người khác thấy.

| Việc | Người / AI | Bắt đầu | Ghi chú |
|---|---|---|---|
| Local Food Data Studio Task 05–08 và ảnh menu Task 04 | Chủ dự án | 2026-12-01 | IMPLEMENTED — AWAITING HUMAN TESTING |

## Việc tiếp theo (ưu tiên từ trên xuống)

1. **Database:** nhóm dùng DB chung trên Supabase – xin chuỗi kết nối từ trưởng nhóm, làm theo `docs/db-chung.md` (chỉ trưởng nhóm chạy migrate trên DB chung). DB local chỉ cần khi chạy test: cài PostgreSQL 16 + PostGIS → `npm run db:create` → `npm run db:migrate` → `npm run db:seed` (+ `-- --demo` nếu muốn) → `npm run db:admin -- <email> <mk>`. Sau mỗi `git pull` có migration mới: `npm run db:migrate`.
2. **Thử ngoài thực địa** (chưa ai làm – mọi kiểm thử vị trí hiện là giả lập): check-in tại 2–3 quán thật trên iPhone Safari + Android Chrome, ghi accuracy thực tế → chốt `CHECKIN_MAX_ACCURACY_METERS` (OQ-04); dẫn đường trên xe máy.
3. **Dữ liệu:** xác minh 19 quán `PENDING` (nguồn, giá, giờ) rồi duyệt ở Admin; thêm quán lên 20–50 theo `data/seed/README.md`; kiểm tra tại chỗ các điểm trong `notes` (Bé Mặn lô 8/9, Chè Liên 189/198, Bà Mua); chụp ảnh quán (RULE-05) → `place_photos`; kiểm tra toạ độ cột mốc (`landmarks.ts`).
4. **Hình (nhóm thiết kế):** sửa đoạn dẫn phía Tây mô hình cầu Thuận Phước, kiểm tra căn khớp 4 mô hình 3D trên bản đồ; làm tiếp GLB cho cầu Trần Thị Lý, chợ Hàn, Ngũ Hành Sơn (xem `public/landmarks/README.md`); thay SVG prototype bằng bộ hình cuối (giữ tên file, đổi đuôi trong code) – yếu nhất: cầu Rồng, cầu sông Hàn, icon cà phê.
5. **Chốt giả định Alpha:** hạn viết feedback 7 ngày, dùng lại check-in trong 60 phút, feedback chưa có ảnh/video.
6. Feedback kèm ảnh/video (`media`), báo cáo vi phạm (`reports`), admin quản lý quán trên giao diện, khoá tài khoản, quên mật khẩu.
7. Trước khi ra mắt: máy chủ Valhalla riêng, `JWT_SECRET`, kiểm tra Origin chống CSRF, store chung cho throttler nếu chạy nhiều máy chủ, chính sách quyền riêng tư (vị trí gửi tới dịch vụ chỉ đường).
8. Tour Guide. Hỏi AI: cần adapter + `ml/inference/.venv` trên máy chạy AI (xem `ml/inference/README.md`).
9. Nghiệm thu Local Food Data Studio Task 05–08 và ảnh menu Task 04 trên DB phát triển hiện có. Cần provider AI runtime và quyền nguồn/hostname; lịch website/RSS tắt sẵn. [Bàn giao và checklist](../docs/local-food-studio-roadmap.md)

## Đã xong

- 2026-12-25 – Bổ sung hashtag **`#Local`** (`015_place_is_local.sql`, mặc định `false` cho quán Google Maps): Admin bật/tắt `#Local` ở Nhập dữ liệu / Nạp file / Kiểm duyệt / Thư viện quán ăn, lọc `#Local` và hiển thị hashtag `#Local` trên bản đồ & trang chi tiết quán. [Báo cáo](reports/2026-12-25_antigravity_local-hashtag.md).

- 2026-12-20 – Phân loại **Món chính (`main`) / Đồ ăn kèm (`side`)** cho `menu_items` (`014_menu_item_type.sql`): AI chỉ gợi ý & tính ngân sách từ món chính (không cần train lại AI), Admin có nút bật/tắt **Ăn kèm** ở Nhập dữ liệu / Nạp file / Kiểm duyệt / Thư viện quán ăn, bản đồ tách riêng mục **Gọi thêm / Ăn kèm**. [Báo cáo](reports/2026-12-20_antigravity_menu-side-dishes.md).

- 2026-12-20 – Đổi **Nạp tệp chờ duyệt** thành **Nạp file** và chuyển sang mục **Nhập dữ liệu** (`ImportPlacesPanel.tsx`), hỗ trợ dòng menu đi kèm + WPS Office CSV, đổi Quận thành 12 Phường Đà Nẵng, bắt buộc Giờ mở cửa / Giá từ / Giá đến, chặn trùng 3 lớp và thêm thông báo nổi `StudioToast`. [Báo cáo](reports/2026-12-17_antigravity_moderation-import-file.md).

- 2026-12-18 – Thu gọn giao diện bản đồ trên điện thoại (< 768px): bảng kéo thu gọn 112 → 52px, thanh điều hướng, ô tìm kiếm, chip, dock, nút Bản đồ/Danh sách nhỏ lại; vùng bản đồ thông thoáng ở 390×844 từ ~56% lên 67%. Tablet/máy tính không đổi. tsc + hồi quy Playwright bước 1–5 + nghiệm thu cuối đều đạt. [Báo cáo](reports/2026-12-18_hung_thu-gon-giao-dien-dien-thoai.md).
- 2026-12-18 – Bước 6/6 giao diện: kiểm kê asset (41/41 khớp, không thiếu/thừa), đế đĩa 9 SVG món đồng bộ sứ trắng với bộ PNG (vẫn là prototype phẳng – chưa phải bộ cuối), nén 11 PNG món −76% giữ tên, địa danh chưa có GLB hiện ảnh isometric (khung cố định, emoji dự phòng, không trùng với mô hình), tải ảnh theo nhu cầu, sửa menu công cụ bị che ở 320/390. Nghiệm thu cuối: lint + `next build` + check:clean OK, 64/64 kịch bản cuối + hồi quy bước 1–5. Ghi nhận lệch GLB cầu Thuận Phước / Linh Ứng (chưa sửa). [Báo cáo](reports/2026-12-18_hung_bo-hinh-va-nghiem-thu-buoc-6.md).
- 2026-12-18 – Bước 5/6 giao diện: sáng/tối đồng bộ cho mọi lớp trên màn bản đồ (tìm kiếm, bảng lọc, dock, điều hướng, bảng kéo, bảng trái, danh sách, khung chat AI qua portal, lỗi/trống/thông báo) bằng cơ chế `mapTheme` + `map-chrome` sẵn có; token vai trò mới (`primary-strong`, `focus`, `shadow`, `on-sun`, `*-strong`, `.dish-tint`), viền focus bàn phím, chữ đạt AA ở cả hai theme (đo tự động 178/178), đổi theme không tải lại / không mất quán / camera / bảng; trang khác giữ nguyên màu. Chưa commit. [Báo cáo](reports/2026-12-18_hung_sang-toi-ban-do-buoc-5.md).
- 2026-12-18 – Bước 4/6 giao diện: bảng trái từ 768px (tablet 300–340px, máy tính 360/400px), thông tin quán tách thành khối dùng chung với bảng kéo, chọn quán → thông tin trong bảng, "Danh sách" giữ bộ lọc + cuộn (hoàn tác camera tự phóng nếu người dùng chưa kéo), nút thu/mở bảng (bản đồ không nhảy, bù camera), camera chừa dock / khung AI đo thật, khung AI không đè bảng & dock, đổi cỡ / xoay giữ trạng thái, một bảng duy nhất. Chưa commit. [Báo cáo](reports/2026-12-18_hung_bang-trai-tablet-desktop-buoc-4.md).
- 2026-12-18 – Bước 3/6 giao diện: điện thoại có nút Bản đồ | Danh sách (cùng `PlaceList`, cùng kết quả lọc + quán chọn; bản đồ giữ nguyên bên dưới, không tạo lại), thẻ đang chọn có Xem trên bản đồ / Chỉ đường / Check-in / Chi tiết, bản đồ lỗi → tự về danh sách + Thử lại (không tải lại trang), quay lại từ trang chi tiết giữ bộ lọc / quán / camera (bộ nhớ tab, không gọi lại API). Chưa commit. [Báo cáo](reports/2026-12-18_hung_ban-do-danh-sach-buoc-3.md).
- 2026-12-18 – Bước 2/6 giao diện: một hàng lọc nhanh (Ăn no/Ăn vặt/Đồ uống + món có quán, kèm số quán từ dữ liệu API), số đếm bằng `facetCounts` (shared, dùng lại `matchesFilter`, có test), món đang chọn về 0 vẫn giữ và bỏ được, phân biệt đang tải/lỗi/không kết quả, bảng lọc có đủ món + chân bảng luôn bấm được. Phát hiện: "phô mai" khớp món Phở (luật lọc hiện có, chưa sửa). Chưa commit. [Báo cáo](reports/2026-12-18_hung_tim-kiem-bo-loc-buoc-2.md).
- 2026-12-18 – Bước 1/6 giao diện: thẻ quán trên điện thoại 3 nấc (thu gọn = tóm tắt đo thật 140–200px với Chỉ đường, xem nhanh 50%, mở rộng 84%), chi tiết + thực đơn dài nằm ở phần cuộn, camera chỉ chỉnh khi bảng đã dừng và tính theo chiều cao bảng/marker thật, vuốt xuống để đóng, trả focus; desktop giữ nguyên. Chưa commit. [Báo cáo](reports/2026-12-18_hung_the-quan-thu-gon-buoc-1.md).

- 2026-12-17 – Bố cục khám phá responsive: máy tính có bảng trái (điều hướng, tìm, chip món, bộ lọc, danh sách quán đồng bộ marker theo vùng bản đồ, xem nhanh), điện thoại có thanh tìm 2 hàng + bảng kéo 3 nấc; công cụ ít dùng gom vào menu; bớt cây; camera không tự kéo khi lọc; trang chi tiết quán làm lại. Chưa commit. [Báo cáo](reports/2026-12-17_hung_bo-cuc-kham-pha-responsive.md).

- 2026-12-17 – Làm mới giao diện admin "Locavia Studio": khung chung cho toàn bộ /admin (thanh bên tối hoạ tiết sông Hàn, menu nhóm, đầu trang kính mờ), tổng quan có banner, biểu đồ món, độ đầy đủ dữ liệu (số thật), màn "Sắp có" thay TODO, chuyển hướng đường dẫn cũ. [Báo cáo](reports/2026-12-17_hung_giao-dien-admin.md).

- 2026-12-17 – Giao diện bản đồ mới kiểu Apple Maps: thanh tìm kiếm kính một khối + bảng bộ lọc, dock điều khiển bên phải (zoom, 2D/3D, lớp 3D, sáng/tối, la bàn, ngôn ngữ), mô hình 3D GLB mặc định bật, tắt được bằng nút lớp (khi tắt, cầu hiện huy hiệu 2.5D), thẻ nhỏ trên quán đang chọn, thanh điều hướng bo tròn, cây xanh 2.5D ở công viên/mảng cỏ, thanh kính không còn ám xanh. [Báo cáo](reports/2026-12-17_hung_giao-dien-ban-do-moi.md).

- 2026-12-17 – Bản đồ tối: thanh tìm kiếm, chip lọc, nút bên phải và thanh điều hướng đổi sang tông tối theo (class `map-chrome`). [Báo cáo](reports/2026-12-17_hung_dark-mode-thanh-ban-do.md).

- 2026-12-17 – Làm đẹp bản đồ: **bỏ khối nhà 3D và nhà phố tự sinh** (nhìn rối), chỉ còn nền nhà OSM phẳng; bảng màu ngà mới, chữ có viền mềm, ẩn tên kiệt khi chưa phóng gần; marker quán gọn hơn với bóng nhuốm màu món; **nút bản đồ sáng/tối** (mặc định theo máy); khử răng cưa. [Báo cáo](reports/2026-12-17_hung_lam-min-ban-do.md).

- 2026-12-17 – Nút đổi ngôn ngữ Việt ↔ Anh trên màn hình bản đồ chính. [Báo cáo](reports/2026-12-17_hung_nut-doi-ngon-ngu-ban-do.md).

- 2026-12-17 – Cột mốc chuyển vào DB (bảng `landmarks`, `GET /api/landmarks?bbox=`, tải theo khung nhìn) + **khối nhà 3D**: nhà thật OSM và nhà phố tự sinh dọc đường ở chỗ thiếu dữ liệu. Đã migrate + seed DB chung. Lấy code về: [docs/lay-code-moi.md](../docs/lay-code-moi.md) (`npm run setup` vì có thư viện mới). [Báo cáo](reports/2026-12-17_hung_cot-moc-db-va-khoi-nha.md).

- 2026-12-17 – Bản đồ vẽ **mô hình 3D tỉ lệ thật** (GLB của nhóm thiết kế) cho Cầu Rồng, cầu sông Hàn, cầu Thuận Phước (mới, sửa góc 27,7°), chùa Linh Ứng; three.js tải lười. [Báo cáo](reports/2026-12-17_hung_mo-hinh-3d-cot-moc.md).

- 2026-12-17 – Thêm mục **Thêm** ngay dưới **Nhập dữ liệu** trong Admin Data Studio để tạo/xóa icon món ăn mới (`013_dish_icons.sql`, upload ảnh, xem trước marker/chip, đồng bộ tự động lên bản đồ và form nhập quán). [Báo cáo](reports/2026-12-17_antigravity_admin-add-dish-icons.md).

- 2026-12-17 – DB chung của nhóm trên Supabase (Singapore): migrate 001→012, seed 27 quán, admin; tắt Data API, thu hồi quyền `anon`; test API chặn chạy vào DB chung. [Hướng dẫn](../docs/db-chung.md) · [Báo cáo](reports/2026-12-17_hung_db-chung-supabase.md).

- 2026-12-17 – Sửa 4 lỗi review `262dcd5`: 19 quán nhập từ catalog chuyển về `PENDING` (bỏ ngày xác minh giả, giá/giờ không nguồn), chat AI đi qua `POST /api/assistant/chat` (đăng nhập + hạn mức/ngày, danh mục quán lấy từ DB), AI chạy được trên máy khác (requirements, bỏ đường dẫn cứng), test alpha-flow 25/25. [Báo cáo](reports/2026-12-17_hung_sua-4-loi-nhanh-hung.md).

- 2026-12-16 – Phân loại toàn bộ dữ liệu quán ăn thành 3 nhóm **Bữa chính**, **Ăn vặt**, **Quán nước** (migration `011`, seed 27 quán, bộ lọc bản đồ và trang Admin). [Báo cáo](reports/2026-12-16_antigravity_meal-categories.md).

- 2026-12-16 – Nạp thực đơn đầy đủ **110 món** cho 21 quán vào `places.json`, `catalog.json`, `menu_items` và hiển thị trực tiếp khối Thực đơn trên thẻ quán bản đồ (`PlaceSheet`). [Báo cáo](reports/2026-12-16_antigravity_seed-menu-items.md).

- 2026-12-16 – Tách nền, tối ưu `256×256` PNG và gắn 11 icon món 3D mới vào `dish-icons.ts` (`banh-trang-cuon`, `banh-canh`, `xoi`, `banh-mi`, `cao-lau`, `com-ga`, `banh-beo`, `pho`, `mit-tron`, `kem`, `flan`). [Báo cáo](reports/2026-12-16_antigravity_add-11-dish-icons.md).

- 2026-12-16 – Thêm 2 chức năng gọn nhẹ tại Admin Data Studio: **Nhập dữ liệu** (nhập tay từng quán vào `PENDING`) và **Kiểm duyệt** (duyệt lên bản đồ / từ chối / ẩn). [Báo cáo](reports/2026-12-16_antigravity_admin-manual-input-and-moderation.md).

- 2026-12-16 – Rút gọn trang Admin Data Studio còn 4 mục: Tổng quan, Thư viện quán ăn, Dữ liệu ẩm thực, Lịch sử nhập. [Báo cáo](reports/2026-12-16_antigravity_trim-admin-data-studio.md).

- 2026-12-16 – AI tìm quán ăn quanh vị trí GPS theo bán kính `x` km (hỏi khoảng cách, tính Haversine trên 27 quán, liệt kê tối đa 20 quán gần nhất) và bấm thẻ quán trong AI bay thẳng tới quán trên bản đồ Locavia. [Báo cáo](reports/2026-12-16_antigravity_ai-nearby-gps-search.md).

- 2026-12-16 – Nạp thêm 19 quán từ `ml/inference/data/catalog.json` vào `data/seed/places.json` (tổng 27 quán công khai trên `studio_public_food_places`). [Báo cáo](reports/2026-12-16_antigravity_seed-catalog-places.md).

- 2026-12-15 – Chuyển nút Hỏi AI sang mở khung chat nổi ở góc phải bản đồ và thiết kế lại giao diện `LocaviaChat` theo design token Locavia. [Báo cáo](reports/2026-12-15_antigravity_ai-chat-floating-widget.md).

- 2026-12-05 – Bài ảnh TikTok chờ truy cập có nút Xác minh trên TikTok để tiếp tục từ link đã lưu. [Báo cáo](reports/2026-12-05_codex_xac-minh-truy-cap-bai-anh-tiktok.md).

- 2026-12-05 – Collector nhận link TikTok video và bài ảnh, đọc ảnh theo thứ tự và đưa địa chỉ có bằng chứng vào kiểm duyệt. [Báo cáo](reports/2026-12-05_codex_tiktok-video-va-bai-anh.md).

- 2026-12-05 – Đọc video TikTok công khai từ URL trong phiên trình duyệt riêng và thêm nút Phân tích từ link cho lượt cũ. [Báo cáo](reports/2026-12-05_codex_phan-tich-video-tiktok-tu-link.md).

- 2026-12-05 – Thẻ TikTok báo trùng có nút Mở lượt gốc để tiếp tục bổ sung video hoặc xem kết quả. [Báo cáo](reports/2026-12-05_codex_mo-luot-tiktok-goc.md).

- 2026-12-05 – TikTok có thể nhận tiêu đề hoặc mô tả bổ sung ngay trên thẻ bị thiếu metadata. [Báo cáo](reports/2026-12-05_codex_bo-sung-noi-dung-tiktok.md).

- 2026-12-03 – Chuyển tự động kết quả AI sẵn sàng sang Kiểm duyệt dữ liệu, gồm cả kết quả cũ còn đủ quyền. [Báo cáo](reports/2026-12-03_codex_tu-chuyen-ket-qua-ai-sang-kiem-duyet.md).

- 2026-12-03 – Bỏ giao diện nhập tệp CSV/JSON. Đường dẫn cũ mở Thu thập dữ liệu và trang Lịch sử nhập vẫn dùng để tra cứu. [Báo cáo](reports/2026-12-03_codex_bo-muc-nhap-du-lieu.md).

- 2026-12-03 – Smart Collector cho phép phân tích lại nguồn văn bản đã hết số lần thử, có xác nhận và lưu lượt mới trong lịch sử. [Báo cáo](reports/2026-12-03_codex_collector-reanalysis.md).

- 2026-12-03 – Thêm ô khu vực gợi ý sửa được cho nguồn AI mới, điền sẵn Đà Nẵng. [Báo cáo](reports/2026-12-03_codex_collector-area-hint.md).

- 2026-12-03 – Rút gọn form nhập nguồn AI còn một ô Nội dung, URL tùy chọn và xác nhận khi gửi. [Báo cáo](reports/2026-12-03_codex_collector-compact-text.md).

- 2026-12-03 – TikTok phân tích chung tiêu đề và nội dung video, có thể lấy địa chỉ từ tiêu đề. Form dùng hộp thoại xác nhận trước khi gửi. [Báo cáo](reports/2026-12-03_codex_tiktok-title-and-video.md).

- 2026-12-03 – Rút gọn form TikTok thành các dòng link và tiêu đề. Enter và dán nhiều link mở thêm dòng. [Báo cáo](reports/2026-12-03_codex_tiktok-video-titles.md).

- 2026-12-03 – Bỏ ô Căn cứ cấp quyền trong Collector và ghi nhận xác nhận theo các quyền đã chọn. [Báo cáo](reports/2026-12-03_codex_collector-permission-fields.md).

- 2026-12-03 – Gắn AI TikTok và Auto Discovery ngay dưới ô Loại nguồn trong Smart Collector. Đã kiểm tra thao tác đổi nguồn bằng Chrome. [Báo cáo](reports/2026-12-03_codex_collector-source-selection.md).

- 2026-12-03 – Gộp AI TikTok và AI Auto Discovery vào tab Thu thập dữ liệu. Các link cũ chuyển đúng đích ở cả hai ngôn ngữ. [Báo cáo](reports/2026-12-03_codex_collector-tabs.md).

- 2026-12-03 – Triển khai AI TikTok và AI Auto Discovery với hàng đợi và duyệt chung. 27 test đạt. Migration 010 đã chạy trên database app, Gemini Free Tier phản hồi thành công. Cần thử với video TikTok và nguồn web được phép. [Báo cáo](reports/2026-12-03_codex_tiktok-auto-discovery.md).

- 2026-12-03 – Collector hiển thị tên tạm từ món có dẫn chứng khi chưa xác định tên quán. [Báo cáo](reports/2026-12-03_codex_collector-ten-tam-tu-mon.md).

- 2026-12-03 – Collector giữ bản nháp từ địa chỉ nằm trong câu mô tả và chấp nhận nguồn chưa có tên quán. [Báo cáo](reports/2026-12-03_codex_collector-dia-chi-trong-cau.md).

- 2026-12-03 – Sửa schema vượt giới hạn Gemini 3.1 Flash-Lite và xác nhận lại bằng API thật. [Báo cáo](reports/2026-12-03_codex_gemini-kiem-tra-api.md).

- 2026-12-03 – Gemini nhận JSON Schema và Collector có thể khôi phục lỗi định dạng từ dữ kiện nguồn. [Báo cáo](reports/2026-12-03_codex_collector-dinh-dang-gemini.md).

- 2026-12-03 – Collector giữ các trường có dẫn chứng và cho phép gửi lại thủ công khi tên quán hoặc đoạn trích không khớp. [Báo cáo](reports/2026-12-03_codex_collector-kiem-tra-tung-truong.md).

- 2026-12-03 – Collector giữ địa chỉ có bằng chứng khi bài Facebook chưa xác định tên quán. [Báo cáo](reports/2026-12-03_codex_collector-dia-chi-thieu-ten.md).

- 2026-12-03 – Collector có thể khôi phục lượt lỗi không khớp bằng chứng từ dòng địa chỉ trong bài Facebook. [Báo cáo](reports/2026-12-03_codex_collector-bang-chung.md).

- 2026-12-03 – Sửa proxy Collector để chuyển trạng thái khi Gemini hết thời gian chờ. [Báo cáo](reports/2026-12-03_codex_collector-proxy-timeout.md).

- 2026-12-03 – Sửa nhận diện quán trong Collector khi Gemini trả danh sách rỗng. Đã đối chiếu trên bài Facebook đã lưu. [Báo cáo](reports/2026-12-03_codex_collector-ket-qua-rong.md).

- 2026-12-01 – Task 04 thêm Smart Collector, trích xuất có bằng chứng, biên tập và hàng chờ. Live AI chờ provider được phép. [Báo cáo](reports/2026-12-01_codex_ai-food-extraction.md).

- 2026-12-01 – Collector Task 03 cục bộ, kho nguồn PostgreSQL, quyền sử dụng và đầu vào cho Task 04. Kiểm thử nguồn website thật chờ quyền và miền được xác nhận. [Báo cáo](reports/2026-12-01_codex_social-collector.md).

- 2026-11-30 – Khung monorepo, schema nháp, `npm run dev`.
- 2026-12-01 – Chuyển sang cấu trúc `frontend/` + `backend/` (modular monolith, 1 database).
- 2026-12-01 – Thư mục `.agents/`, nguyên tắc cho AI, skill từ GitHub qua `skills-lock.json`.
- 2026-12-01 – Bỏ Docker: database cài trên máy (`npm run db:create`), ảnh/video dev lưu `backend/uploads/`.
- 2026-12-01 – Giao diện màn hình bản đồ: Tailwind + design token, nền bản đồ tô màu isometric, marker món ăn + gom cụm, tìm kiếm không dấu, chip lọc món, thẻ quán vuốt lên, thanh điều hướng mới.
- 2026-12-01 – Giao diện kính mờ + splash bản đồ mini có xe máy + màn check-in (đang kiểm tra / thành công / lỗi), chỗ cho hình 3D đất sét.
- 2026-12-01 – Màu riêng cho từng món (chip, marker, thẻ quán) và từng mục bottom nav / ô thông tin.
- 2026-12-01 – Đợt 1 bản đồ theo ảnh mẫu: bỏ khối 3D tự động, cột mốc isometric cố định, phóng gần đổi icon cửa hàng, nút "Vị trí của tôi", khoảng cách + phút trong thẻ quán, trang chi tiết quán.
- 2026-12-01 – Gộp nhánh `hung` (Collector + Data Studio) vào `main`: Collector dùng chung pool `Db` và đăng nhập JWT/ADMIN của backend (bỏ token dev riêng), migration đổi thành `003_social_collector.sql`, cả khu `/admin` cần ADMIN – xem báo cáo `2026-12-01_hung_gop-collector-data-studio.md`.
- 2026-12-01 – **Alpha:** DB thật (pg + migration), 8 quán thật có nguồn, đăng nhập JWT, check-in PostGIS ≤ 50 m, feedback chờ duyệt + trang kiểm duyệt, giới hạn tần suất, lọc giá + nhìn phẳng + trạng thái lỗi trên bản đồ, 26 SVG prototype. 19 test API pass – xem báo cáo `2026-12-01_hung_alpha-du-lieu-that-checkin-feedback.md`.
- 2026-12-01 – Dẫn đường từng bước ngay trong web (thay cho việc nhảy sang Google Maps): bám vị trí, mũi tên rẽ, giọng nói tiếng Việt, tự tính lại đường khi đi lệch, giữ màn hình sáng, tới nơi gợi ý check-in.
- 2026-12-01 – Đợt 2 + 3: màn xem lộ trình (xe máy / ô tô / đi bộ, đường đi, km + phút, các bước tiếng Việt) qua backend `routing` (Valhalla); "Bắt đầu đi" mở Google Maps.

## Quyết định còn mở (từ MVP Proposal §12)

| Mã | Vấn đề | Trạng thái |
|---|---|---|
| OQ-01 | Map provider | MapLibre + OpenFreeMap (miễn phí) khi dev; MapTiler khi có style riêng. Không cần Google Maps API (chỉ dùng link chỉ đường) |
| OQ-02 | Stack chính thức, hosting, ngân sách | Stack đề xuất: Next.js + NestJS + PostgreSQL/PostGIS |
| OQ-03 | Schema CSV/Excel, nguồn 20–50 quán | Chưa chốt |
| OQ-04 | Sai số GPS, chống giả mạo vị trí | Giả định Alpha: từ chối khi accuracy > 50 m; chưa chống giả mạo. Cần thử thực địa rồi chốt |
| OQ-08 | Nhà cung cấp/model AI, quota | Chưa chốt |
