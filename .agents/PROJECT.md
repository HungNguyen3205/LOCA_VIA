# PROJECT – bối cảnh cho AI

## Sản phẩm

**Locavia (Local Food App)** – web app ưu tiên điện thoại, giúp khách du lịch và người dân khám phá quán ăn local **Đà Nẵng** qua bản đồ 2D phong cách isometric (nền nhạt, icon món ăn nổi bật đặt tại tọa độ thật của quán).

- MVP: 20–50 quán, tiếng Việt + tiếng Anh, 2–4 tuần, Alpha → Closed Beta → Public Beta.
- Luồng chính: khám phá bản đồ → chi tiết quán → chỉ đường → **check-in GPS ≤ 50 m** → feedback (text, 1–5 sao, ảnh/video) → admin duyệt → công khai → lịch sử.
- Mở rộng trong MVP: Tour Guide (đăng ký, admin duyệt, tìm/xem hồ sơ), trợ lý AI miễn phí có giới hạn lượt, chia sẻ qua link.
- Vai trò: Guest, User, Tour Guide, Admin.
- Tài liệu gốc: *LocalFoodApp_MVP_Proposal_v0.2* (mã FR-xx, RULE-xx, OQ-xx trong code tham chiếu tài liệu này).

## Quy tắc nghiệp vụ không được vi phạm

| Mã | Quy tắc |
|---|---|
| RULE-01 | Chỉ gửi feedback sau check-in hợp lệ |
| RULE-02 | Check-in: khoảng cách ≤ 50 m, kiểm tra **ở backend** (PostGIS `ST_DWithin`) |
| RULE-03 | Không lưu tọa độ GPS thô lâu dài (kể cả log) |
| RULE-04 | Feedback chưa duyệt không công khai; điểm trung bình chỉ tính từ feedback đã duyệt |
| RULE-05 | Ảnh Google Maps chỉ dùng theo cách được cấp phép |
| AI | Chỉ gợi ý quán có trong database đã duyệt; không bịa giá, giờ, địa điểm |

## Kiến trúc

```
frontend/ (Next.js :3000) ──/api proxy──► backend/ (NestJS :4000) ──► PostgreSQL + PostGIS (1 DB: locavia)
                                                   │                └► backend/uploads (dev) / S3 (production): ảnh, video
                                                   └► LLM API hoặc ml/inference (Python, tuỳ chọn)
```

Modular monolith (ADR-01): một backend chia module, chưa dùng microservices.
**Không dùng Docker** – mọi thứ chạy trực tiếp trên máy (Node.js + PostgreSQL/PostGIS). Không thêm Dockerfile/compose khi chưa được nhóm đồng ý.

## Bản đồ thư mục

| Đường dẫn | Nội dung |
|---|---|
| `frontend/src/app/[locale]/` | Trang (App Router, `vi`/`en`): bản đồ, quán, check-in, feedback, guides, assistant, history, profile, admin/* |
| `frontend/src/components/map/` | `MapView` (MapLibre, cluster, icon), `PlaceBottomSheet`, `dish-icons.ts` |
| `frontend/src/lib/api/` | `api()` gọi `/api/...` |
| `frontend/messages/{vi,en}.json` | Chuỗi giao diện |
| `backend/src/modules/<ten>/` | Mỗi module: `*.module.ts`, `*.controller.ts`, `*.service.ts` |
| `backend/src/common/` | `@Roles`, `@Public`, `RolesGuard` |
| `backend/src/database/` | Kết nối DB (chưa chọn ORM) |
| `backend/db/create-database.sql` | Tạo user + database + PostGIS (chạy 1 lần) |
| `backend/db/schema.sql` | Schema nháp toàn bộ bảng |
| `shared/src/` | Kiểu & hợp đồng API dùng chung (`PlaceSearchQuery`, `CheckInRequest`…) |
| `ml/` | Train AI (Python): `datasets/`, `configs/`, `src/`; `ml/inference/` phục vụ mô hình |
| `scripts/dev-full.mjs` | `npm run dev` |
| `data/seed/` | CSV quán mẫu |
| `docs/` | `architecture.md`, `roadmap.md` |

Module backend: `auth`, `users`, `places`, `submissions`, `imports`, `checkins`, `feedback`, `media`, `moderation`, `reports`, `guides`, `assistant`, `analytics`.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run setup` | Cài dependencies + skill + git hook (1 lần) |
| `npm run dev` | Chạy backend + frontend (`-- backend` / `-- frontend` để chạy riêng) |
| `npm run db:create` | Tạo user + database `locavia` + PostGIS (1 lần, cần mật khẩu `postgres`) |
| `npm run db:schema` | Tạo bảng từ `backend/db/schema.sql` |
| `npm run ai:serve` | Chạy `ml/inference` (Python) khi tự host mô hình |
| `npm run lint` | Kiểm tra TypeScript toàn bộ |
| `npm run build` | Build toàn bộ |
| `npm run skills` | Cài/khôi phục skill từ `skills-lock.json` |

## Quy ước code

- TypeScript strict. Kiểu dùng chung cả frontend + backend → đặt trong `shared/`.
- Route backend nằm dưới `/api`. Route Guest được xem → `@Public()`; route admin → `@Roles(Role.Admin)`.
- Module gọi module khác qua service được export, không truy vấn thẳng bảng của module khác.
- Chuỗi giao diện → `messages/vi.json` + `messages/en.json`, không viết cứng.
- Link nội bộ frontend dùng `Link` từ `@/i18n/routing` (tự gắn locale).
- Commit message tiếng Việt, dạng `feat:`, `fix:`, `refactor:`, `docs:`, `chore:`.
