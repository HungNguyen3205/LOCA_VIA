# STATUS – tiến độ dự án

> Đọc lại file này **sau mỗi `git pull`**. Cập nhật khi nhận việc và khi xong việc (cùng commit với code).
> Cập nhật lần cuối: 2026-12-23 (Alpha)

## Giai đoạn hiện tại

**Alpha** – luồng bản đồ → chi tiết → chỉ đường → check-in → feedback → admin duyệt đã chạy trên PostgreSQL/PostGIS thật (8 quán thật đã xác minh). Cần: thử ngoài thực địa, thêm quán, hình cuối.

## Đang làm

> Nhận việc: thêm 1 dòng trước khi bắt đầu, commit + push sớm để người khác thấy.

| Việc | Người / AI | Bắt đầu | Ghi chú |
|---|---|---|---|
| _(trống)_ | | | |

## Việc tiếp theo (ưu tiên từ trên xuống)

1. **Mỗi thành viên dựng database:** cài PostgreSQL 16 + PostGIS → `npm run db:create` → `npm run db:migrate` → `npm run db:seed` (+ `-- --demo` nếu muốn) → `npm run db:admin -- <email> <mk>`. Sau mỗi `git pull` có migration mới: `npm run db:migrate`.
2. **Thử ngoài thực địa** (chưa ai làm – mọi kiểm thử vị trí hiện là giả lập): check-in tại 2–3 quán thật trên iPhone Safari + Android Chrome, ghi accuracy thực tế → chốt `CHECKIN_MAX_ACCURACY_METERS` (OQ-04); dẫn đường trên xe máy.
3. **Dữ liệu:** thêm quán lên 20–50 theo `data/seed/README.md`; kiểm tra tại chỗ các điểm trong `notes` (Bé Mặn lô 8/9, Chè Liên 189/198, Bà Mua); chụp ảnh quán (RULE-05) → `place_photos`; kiểm tra toạ độ cột mốc (`landmarks.ts`).
4. **Hình (nhóm thiết kế):** thay 26 SVG prototype bằng bộ hình cuối (giữ tên file, đổi đuôi trong code) – yếu nhất: cầu Rồng, cầu sông Hàn, icon cà phê.
5. **Chốt giả định Alpha:** hạn viết feedback 7 ngày, dùng lại check-in trong 60 phút, feedback chưa có ảnh/video.
6. Feedback kèm ảnh/video (`media`), báo cáo vi phạm (`reports`), admin quản lý quán trên giao diện, khoá tài khoản, quên mật khẩu.
7. Trước khi ra mắt: máy chủ Valhalla riêng, `JWT_SECRET`, kiểm tra Origin chống CSRF, store chung cho throttler nếu chạy nhiều máy chủ, chính sách quyền riêng tư (vị trí gửi tới dịch vụ chỉ đường).
8. Tour Guide, Hỏi AI (vẫn là khung trống).
9. Data Studio Task 04: dùng hợp đồng đầu vào có quyền AI để chuẩn bị trích xuất ứng viên. Xác nhận miền nguồn (`COLLECTOR_ALLOWED_HOSTS`) trước khi chạy production. Nối `imports/confirm`, `submissions` vào DB thật.

10. Soát góc nghiêng và nhãn của bốn cầu, đồi Sơn Trà trên điện thoại thật sau khi duyệt ảnh Chrome.

11. Đo FPS và RAM của góc đô thị 3D Thuận Phước trên điện thoại thật. Thử cảnh toàn vòng Như Nguyệt, mép bờ sông và góc cận nhà Huỳnh Lý – Nguyễn Đức Cảnh trên điện thoại thật ở góc nghiêng và khi xoay 360°.

## Đã xong

- 2026-12-23 – Tách lịch sử bản đồ 3D trên `feature/duy` theo hai đợt, cầu GLB trước và kiến trúc nhà Thuận Phước sau. [Báo cáo](reports/2026-12-23_codex_tach-commit-ban-do.md).

- 2026-12-19 – Bản đồ đô thị Thuận Phước với 648 footprint bổ sung, 48 nhà GLB, 290 cây instanced và hai công viên bỏ túi. [Báo cáo](reports/2026-12-19_codex_do-thi-3d-thuan-phuoc.md).

- 2026-12-19 – Phủ nền cỏ dưới khu dân cư trong vòng Như Nguyệt – 3 Tháng 2 – Đống Đa, bo 60 mặt cỏ và nối dải ven nước dài 1,43 km. [Báo cáo](reports/2026-12-19_codex_nen-dat-nhu-nguyet.md).

- 2026-12-19 – Tinh chỉnh cỏ, tăng lên 96 cây, tô xám đường và đặt 48 nhà theo ranh Overture ở khu Huỳnh Lý – Nguyễn Đức Cảnh. [Báo cáo](reports/2026-12-19_codex_co-duong-nha-dan-thuan-phuoc.md).

- 2026-12-19 – Thử 3 khối văn phòng, 56 cây và các mảng cỏ phía Như Nguyệt. GLB 191.696 byte, đã đo RAM và FPS trên Windows. [Báo cáo](reports/2026-12-19_codex_canh-quan-thuan-phuoc.md).

- 2026-12-16 – Căn bốn cầu theo bờ nước, xử lý chân trụ và nhãn, bổ sung dốc Cầu Trần Thị Lý và đồi Chùa Linh Ứng theo zoom. Mô hình chùa đang hiển thị là bản v2, 838.576 byte. Đạt 5/5 kiểm thử trên GLB thật. [Báo cáo](reports/2026-12-16_codex_can-cau-doi-son-tra.md).

- 2026-12-16 – Tích hợp 5 mô hình 3D GLB (**Cầu Trần Thị Lý**, **Cầu Rồng v2**, **Cầu sông Hàn**, **Cầu Thuận Phước**, **Chùa Linh Ứng chi tiết**) lên bản đồ MapLibre (căn 4 cầu kết thúc đúng mép đường ven sông, chế độ xoay `360°`, culling khung nhìn), watcher `npm run landmarks:watch`, nút đóng + cờ ẩn thông báo lỗi máy chủ khi dev 3D, và cập nhật đặc tả `docs/landmarks-3d-spec.md`. Lưu ý: `chua-linh-ung-chi-tiet.glb` nặng 11,1 MB / 536k tam giác vượt mức 1 MB của `check-clean.mjs` – cần tối ưu trước khi commit. [Báo cáo](reports/2026-12-16_duypham_cau-tran-thi-ly-3d.md).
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
