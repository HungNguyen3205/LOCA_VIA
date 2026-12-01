# Bản Alpha: dữ liệu thật, đăng nhập, check-in, feedback, kiểm duyệt + mỹ thuật bản đồ 2.5D

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main (chưa commit – chờ người dùng yêu cầu)

## Mục tiêu

Hoàn thiện bản Alpha: "bản đồ địa lý thật + hình minh họa món isometric + tương tác sinh động + thông tin quán kiểm chứng được".
Luồng: bản đồ → chi tiết → chỉ đường → check-in → feedback → admin duyệt. Tour Guide, AI, media, import… **chưa làm** (vẫn thuộc MVP).

## Đã làm

### Database (PostgreSQL 16 + PostGIS, driver `pg`, không ORM)
- `backend/db/migrations/001_init.sql` (= schema nháp cũ, viết dạng `IF NOT EXISTS` để chạy được cả trên DB đã chạy `schema.sql` cũ) + `002_alpha.sql` (chỉ THÊM cột/ràng buộc: `place_type`, `signature_dish`, `is_demo`, `verified_at`, `verification_sources`, `price_source`, `hours_source`; `check_ins.accuracy_meters`; feedback `reviewed_by/at`, `review_note`, unique 1 feedback/check-in; `unaccent`).
- `backend/db/scripts/`: `migrate.mjs` (bảng `schema_migrations`, mỗi file 1 transaction), `seed.mjs` (chạy lại không trùng), `create-admin.mjs`. Lệnh: `db:migrate`, `db:seed`, `db:admin`, `test:api`. Xoá `backend/db/schema.sql`, `data/seed/places.sample.csv`.
- `backend/src/database/db.service.ts`: `Db.query/one/tx`, mất kết nối → 503 `DATABASE_UNAVAILABLE`. `/api/health` báo trạng thái DB.

### Dữ liệu quán
- `data/seed/places.json`: **8 quán thật**, toạ độ từ node OpenStreetMap của chính quán, nguồn kiểm chứng, xác minh 2026-12-01. Giá/giờ chỉ điền khi có nguồn; nguồn mâu thuẫn → `null` (vd giờ Bé Mặn). Không có điểm đánh giá bịa. Ghi chú chỗ chưa chắc trong `notes` + `data/seed/README.md`.
- Quán demo chuyển vào DB (`demo-places.json`, `is_demo = true`, không giá/giờ/sao). Backend **không bao giờ** trả quán demo khi `NODE_ENV=production`. Xoá `frontend/src/lib/demo-places.ts`.
- Thêm món `banh-trang-cuon` (quán Trần là bánh tráng cuốn thịt heo, không phải bánh tráng kẹp).

### Backend
- **Auth:** `POST /api/auth/register|login|logout`, `GET /api/auth/me`; bcrypt; JWT trong cookie httpOnly (SameSite=Lax, Secure ở production) hoặc Bearer. `AuthGuard` toàn cục (mặc định cần đăng nhập, `@Public` cho Guest) → `RolesGuard` (403). `JWT_SECRET` bắt buộc ở production.
- **Places:** `GET /api/places?q=&dish=&price=&lat=&lng=&sort=` (tìm không dấu bằng `unaccent`), `GET /api/places/:id` – chỉ `APPROVED`; id lạ → 404.
- **Check-in:** `POST /api/checkins` – cần đăng nhập, quán công khai, `accuracy ≤ CHECKIN_MAX_ACCURACY_METERS`, `ST_DWithin ≤ CHECKIN_RADIUS_METERS` (tối đa 50 m, không cấu hình vượt). 422 + `reason` (`TOO_FAR` kèm khoảng cách, `LOW_ACCURACY`, `PLACE_NOT_FOUND`). Chỉ lưu khoảng cách + accuracy làm tròn, **không lưu/log toạ độ**. `GET /api/checkins/me`.
- **Feedback:** `POST /api/feedback` (check-in của chính mình, còn hạn, 1 lần) → `PENDING`; `GET /api/feedback?placeId=` công khai chỉ `APPROVED`, không lộ email; `GET /api/feedback/me`; `PATCH /api/feedback/:id` chỉ của mình + khi còn chờ duyệt.
- **Moderation (ADMIN):** `GET/POST /api/moderation/feedback[/:id]` (duyệt/từ chối + ghi chú, tính lại điểm TB từ feedback đã duyệt, ghi `moderation_logs`), `GET/PATCH /api/moderation/places[/:id]`.
- **Giới hạn tần suất** (`@nestjs/throttler`, theo user hoặc IP thật qua proxy): mặc định 120/phút; đăng nhập/đăng ký 10/phút; check-in, feedback 10/phút; chỉ đường 20/phút.
- `shared`: hợp đồng auth/places/checkins/feedback; `search.ts` (`normalizeVi`, `matchesFilter`, `matchesPrice`, `PRICE_BANDS`) dùng chung 2 phía.

### Frontend
- **Bản đồ:** nút nghiêng 2.5D ↔ phẳng (giữ tâm + zoom, nhớ trên máy; "giảm chuyển động" → mặc định phẳng); lọc giá (dưới 30k / 30–60k / trên 60k) nhất quán với API; quán đang chọn bị lọc mất → tự đóng thẻ; trạng thái riêng: đang tải, lỗi mạng, lỗi máy chủ (không hiện như "không có quán"), không khớp bộ lọc (+ nút Xoá lọc), bản đồ không tải được (WebGL/tile → danh sách quán thay thế). Cột mốc ẩn khi nhìn quá xa, mờ + không phóng quá 1.15× khi phóng gần; marker được chọn chỉ nhún 2 lần.
- **Thẻ quán / chi tiết:** ảnh thật nếu có, không thì hình minh họa có nhãn "Hình minh họa"; món đặc trưng, giá, giờ mở cửa hôm nay (giờ Việt Nam), đánh giá đã duyệt, khoảng cách "đường chim bay · ước tính ~X phút"; thiếu → "Chưa có thông tin". Chi tiết có giờ theo thứ, cảm nhận đã duyệt, nguồn kiểm chứng + ngày xác minh. Nút Chỉ đường / Check-in / Xem chi tiết không tràn ở 320px.
- **Màn mới:** đăng nhập/đăng ký (`next` an toàn), check-in thật (chỉ báo thành công khi server trả 201), viết cảm nhận (sao + chữ, báo "chờ duyệt"), lịch sử (trạng thái duyệt), hồ sơ (đăng xuất, đổi ngôn ngữ, lối vào kiểm duyệt), `/admin/moderation`.
- **Dẫn đường:** GPS sai số > 60 m → báo "GPS kém chính xác", không tính lại đường / không báo tới nơi.
- **Tài sản hình:** 26 **SVG prototype do AI vẽ** (9 món, 3 cửa hàng, 8 cột mốc, 6 minh họa) – cùng góc iso, ánh sáng, bóng, màu token; đường dẫn trong code đổi sang `.svg`. README từng thư mục ghi rõ là bản prototype.
- `next.config.ts`: `distDir` đổi được bằng `NEXT_DIST_DIR` (build kiểm tra khi dev đang chạy); `.gitignore` thêm `.next-*/`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:migrate` (2 lần), `npm run db:seed` (2 lần), `db:seed -- --demo`, `db:admin` | ✅ lần 2 không chạy lại / không trùng |
| `npm run test:api` – 19 test trên backend + PostgreSQL/PostGIS thật | ✅ 19/19: quán chưa duyệt không công khai; chưa đăng nhập 401; ngoài 50 m 422 TOO_FAR (~111 m); accuracy kém 422; trong 33 m 201; bảng `check_ins` không có cột toạ độ; không có check-in hợp lệ → 403; feedback chờ duyệt không công khai; người khác sửa → 404; user thường vào API kiểm duyệt → 403; admin duyệt → công khai + điểm TB; đăng nhập sai liên tục → 429 |
| Gọi `POST /api/routing/route` 22 lần / phút qua proxy | ✅ lần 21 → 429 |
| Backend build chạy `NODE_ENV=production` | ✅ chỉ 8 quán thật; quán demo → 404 (dù `SHOW_DEMO_PLACES=true`) |
| Backend không có DB | ✅ `/api/places` 503, giao diện báo "máy chủ đang gặp sự cố" + Thử lại |
| `npm run lint`, `npm run check:clean`, `next build` (dist riêng), `tsc` build backend | ✅ |
| Playwright (giả lập) Galaxy S9+ 320px, iPhone 13 390px, desktop 1280: bản đồ, tìm "mi quang 1a" (không dấu) → 1 quán, thẻ quán, lọc giá đóng thẻ, nhìn phẳng, chi tiết; luồng iPhone: check-in khi chưa đăng nhập → đăng ký → check-in 201 (11 m) → viết cảm nhận → chờ duyệt → lịch sử → user thường vào admin bị chặn → admin duyệt → cảm nhận hiện công khai → chỉ đường → dẫn đường giả lập; bản tiếng Anh | ✅ không lỗi console, không tràn ngang. Đã sửa: nút thẻ quán bị cắt chữ ở 320px, bottom nav che nút đăng ký |

Dữ liệu do test tạo đã xoá (test API tự dọn; tài khoản QA giao diện + cảm nhận QA trên quán thật đã xoá tay). Còn lại trong DB máy này: tài khoản admin thử `admin@locavia.test`.

## Chưa xong / vấn đề

- **Chưa thử ngoài thực địa:** GPS thật, check-in tại quán thật, dẫn đường trên xe máy – mọi kiểm thử vị trí ở trên là **giả lập** (Playwright đặt toạ độ / `?sim=1`).
- **Hình:** SVG prototype, chưa phải bộ 3D hoàn chỉnh; cầu Rồng / cầu sông Hàn còn yếu. Chưa có ảnh thật của quán nào (`place_photos` trống) → đang hiện hình minh họa có nhãn.
- **Dữ liệu:** 8 quán (cần 20–50); nhiều quán thiếu giá/giờ; vài điểm cần nhóm kiểm tra tại chỗ (xem `notes`). Toạ độ cột mốc vẫn gần đúng.
- **Quyết định còn mở / giả định Alpha (cần nhóm chốt):** ngưỡng accuracy 50 m và chống giả mạo vị trí (OQ-04); cửa sổ viết feedback 7 ngày; dùng lại check-in cùng quán trong 60 phút; feedback chỉ chữ + sao (chưa ảnh/video, chưa báo cáo vi phạm); chưa khoá tài khoản / đổi mật khẩu / quên mật khẩu.
- Cookie SameSite=Lax là lớp chống CSRF duy nhất – đủ cho Alpha cùng domain; production nên thêm kiểm tra Origin.
- Throttler lưu trong RAM (1 tiến trình). Nhiều máy chủ → cần store chung.
- Valhalla vẫn là máy chủ công khai (chỉ cho dev).
- **Môi trường máy này:** PostgreSQL 16.11 + PostGIS 3.7.0 dạng portable tại `%LOCALAPPDATA%\locavia-pg` (không cài service). Bộ PostGIS thiếu 3 DLL (`libbrotlidec`, `libbrotlicommon`, `libnghttp2-14`) → đã chép từ Git for Windows; server phải khởi động với `pgsql\bin` trong PATH. Máy khác nên dùng bản cài EDB + Stack Builder như README.

## Việc tiếp theo cho người sau

1. Thử ngoài đường: check-in tại 2–3 quán thật, ghi lại accuracy thực tế → chốt ngưỡng.
2. Nhóm thiết kế thay SVG prototype bằng bộ hình cuối; chụp ảnh quán (RULE-05) → `place_photos`.
3. Thêm 12–40 quán theo quy trình `data/seed/README.md`.
4. Media cho feedback, báo cáo vi phạm, admin quản lý quán trên giao diện.
