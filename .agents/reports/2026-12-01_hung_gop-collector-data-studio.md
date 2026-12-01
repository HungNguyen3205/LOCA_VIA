# Gộp nhánh `hung` (Collector + Data Studio) vào `main`

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** merge `origin/hung` (b063a07, Codex) vào `main` (sau 08f83a9 – bản Alpha)

## Mục tiêu

Lấy phần quản trị Data Studio + Collector từ nhánh `hung`, giải quyết xung đột theo hướng **giữ bản Alpha của `main` làm gốc**; API của nhánh đó gộp vào backend chung (một kết nối DB, một hệ đăng nhập/phân quyền).

## Đã làm

### Xung đột (7 file)
- `backend/package.json`: giữ deps Alpha + thêm `cheerio`, `robots-parser`; `test` của Collector giữ nguyên.
- `pnpm-lock.yaml`: lấy bản `main` rồi `pnpm install` tạo lại.
- `backend/src/database/database.module.ts`: chỉ còn `Db` (`db.service.ts`). **Xoá `database.service.ts`** (pool thứ hai của Collector). `Db` thêm `connect()` để Collector tự quản transaction + advisory lock như cũ.
- `frontend/src/lib/api/client.ts`: giữ `ApiError` của Alpha (phân biệt mạng / 5xx / mã lỗi); bỏ `ApiRequestError`, Collector chuyển sang `ApiError`.
- `frontend/messages/{vi,en}.json`: gộp khoá cả hai bên (bên Alpha ưu tiên khi trùng).
- `.agents/STATUS.md`: giữ "Việc tiếp theo" của Alpha, thêm mục Data Studio Task 04.

### Gộp API vào backend chung
- **Bỏ token admin dev riêng** của Collector (`COLLECTOR_DEV_ADMIN_TOKEN` + middleware gán `role: ADMIN`). Collector giờ đi qua `AuthGuard` (JWT cookie/Bearer) → `RolesGuard` (`@Roles(Admin)`) như mọi API khác; middleware chỉ còn đặt `Cache-Control: no-store`.
- `ImportsController`: `@Roles(Admin)` cho **cả controller** (trước chỉ `confirm`; `GET /imports`, `dry-run`, `template` để mở).
- `GET /api/submissions`, `GET /api/analytics`: chỉ ADMIN.
- Thêm `GET /api/moderation` – hàng chờ gộp (quán + cảm nhận đang PENDING) theo hợp đồng `ModerationQueueRecord` để trang Tổng quan / Kiểm duyệt của Data Studio đọc được (trước gọi endpoint không tồn tại).
- Migration đổi tên `001_social_collector.sql` → **`003_social_collector.sql`** (trùng số với `001_init.sql`), bỏ `BEGIN/COMMIT` vì `migrate.mjs` đã bọc mỗi file trong 1 transaction. Chạy bằng `npm run db:migrate`.

### Phần admin (frontend)
- `components/admin/AdminGate.tsx` + `app/[locale]/admin/layout.tsx`: cả khu `/admin` chỉ hiện với tài khoản ADMIN (khách → nút Đăng nhập, quay lại đúng trang).
- Collector: bỏ ô nhập "khoá Collector", dùng cookie đăng nhập. Xoá khoá dịch `accessHint/unlock/accessKey`.
- Hồ sơ (admin): thêm lối vào **Data Studio** cạnh "Kiểm duyệt cảm nhận".
- Bottom nav ẩn trong `/admin/data-studio` (có sidebar riêng), vẫn hiện ở `/admin/moderation`.
- `docs/social-collector.md`, `.env.example`: hướng dẫn mới (migrate + `db:admin`, không còn token).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` (backend + frontend `tsc`) | ✅ |
| `npm run db:migrate` 2 lần trên DB `locavia` | ✅ lần 1 chạy `003_social_collector.sql`, lần 2 "đã mới nhất" |
| DB thử riêng `locavia_collector_test` (migrate 001→003) + `npm --prefix backend test` với `COLLECTOR_TEST_DATABASE_URL` | ✅ 8/8 (đã sửa test: dùng JWT thật; không token → 401, token USER → 403, ADMIN → 200 + `no-store`; `imports/dry-run` không đăng nhập → 401) |
| `npm run test:api` (19 test Alpha, backend dev đã nạp code gộp) | ✅ 19/19 |
| `next build` (dist riêng) | ✅ các trang `/admin/data-studio/*` build được |
| `curl` qua proxy khi chưa đăng nhập: `/api/admin/data-studio/collector/providers`, `/api/moderation`, `/api/imports` | ✅ 401 |
| `node scripts/check-clean.mjs` | ✅ |

## Chưa xong / vấn đề

- Data Studio: `imports/confirm` vẫn chưa ghi DB; `submissions` vẫn trả rỗng; "Thư viện quán" đọc `GET /api/places` (chỉ quán đã duyệt, không thấy quán chờ duyệt – nên chuyển sang `GET /api/moderation/places`).
- Collector truy xuất website thật: cần nhóm xác nhận quyền + `COLLECTOR_ALLOWED_HOSTS` (như báo cáo của Codex).
- Báo cáo cũ `2026-12-01_codex_social-collector.md` còn nhắc tên `001_social_collector.sql` / token dev – giữ nguyên làm lịch sử, thông tin hiện hành ở báo cáo này + `docs/social-collector.md`.
- Máy này có thêm DB thử `locavia_collector_test` (chỉ dùng cho test Collector, xoá được).
