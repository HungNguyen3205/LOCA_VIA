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
| `frontend/src/components/map/` | `MapView` (MapLibre, cluster, icon), `PlaceSheet`, `dish-icons.ts` |
| `frontend/src/components/{auth,feedback,account,admin}/` | Đăng nhập/đăng ký, viết cảm nhận, lịch sử + hồ sơ, kiểm duyệt |
| `frontend/src/lib/api/` | `api()` gọi `/api/...`, ném `ApiError` (status 0 = mất mạng, 5xx = máy chủ lỗi) |
| `frontend/src/lib/auth.tsx` | `AuthProvider` / `useAuth()` – hỏi `/api/auth/me` (token nằm trong cookie httpOnly) |
| `frontend/messages/{vi,en}.json` | Chuỗi giao diện |
| `backend/src/modules/<ten>/` | Mỗi module: `*.module.ts`, `*.controller.ts`, `*.service.ts` |
| `backend/src/common/` | `AuthGuard` (JWT cookie/Bearer, mặc định bắt đăng nhập), `@Public`, `@Roles` + `RolesGuard`, `@CurrentUser`, `AppThrottlerGuard` |
| `backend/src/database/` | `Db` – driver `pg` + SQL thuần có tham số (không ORM), `db.tx()` cho transaction |
| `backend/db/create-database.sql` | Tạo user + database + PostGIS (chạy 1 lần) |
| `backend/db/migrations/` | Schema theo bước `NNN_ten.sql` – `npm run db:migrate`; **không sửa file đã chạy, thêm file mới** |
| `backend/db/scripts/` | `migrate.mjs`, `seed.mjs` (`data/seed/*.json`), `create-admin.mjs` |
| `backend/test/alpha-flow.test.mjs` | Kiểm thử API luồng Alpha trên DB thật (`npm run test:api`) |
| `shared/src/` | Kiểu & hợp đồng API dùng chung (`PlaceSearchQuery`, `CheckInRequest`…) |
| `ml/` | Train AI (Python): `datasets/`, `configs/`, `src/`; `ml/inference/` phục vụ mô hình |
| `scripts/dev-full.mjs` | `npm run dev` |
| `data/seed/` | `places.json` (8 quán đã xác minh, 19 quán chờ duyệt), `demo-places.json` (demo) – xem README trong thư mục |
| `docs/` | `architecture.md`, `roadmap.md` |

Module backend: `auth`, `users`, `places`, `submissions`, `imports`, `checkins`, `feedback`, `media`, `moderation`, `reports`, `guides`, `assistant`, `analytics`, `collector`, `extraction`, `food-studio`, `intake`, `landmarks`.

- Collector Data Studio dùng pool `pg` trong cùng PostgreSQL và lưu nguồn ngoài `food_places`. Route `/[locale]/admin/data-studio/collector`. [Migration và API](../docs/social-collector.md).

- Nhánh Comic giữ `frontend/` và tọa độ GLB cục bộ. [API Data Studio](../docs/local-food-studio-roadmap.md), `/api/landmarks` và `/api/assistant/chat` được đồng bộ riêng. Đã tích hợp Admin/Data Studio và chat từ `main` tại 8adb686. Trên bản đồ, Hỏi AI mở khung chat, chọn quán theo ID trong danh sách đã công khai. Không tự gửi vị trí thiết bị. Bộ lọc, danh sách kéo và thẻ Comic dùng cùng tập quán. Nút sáng tối và ngôn ngữ nằm trong Bộ lọc.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run setup` | Cài dependencies + skill + git hook (1 lần) |
| `npm run dev` | Chạy backend, frontend và AI nếu có Python cấu hình sẵn (`-- backend` / `-- frontend` để chạy riêng) |
| `npm run db:create` | Tạo user + database `locavia` + PostGIS (1 lần, cần mật khẩu `postgres`) |
| `npm run db:migrate` | Chạy migration mới (giữ dữ liệu) |
| `npm run db:seed` | Nạp quán và thực đơn, giữ quyết định kiểm duyệt. Bản đồ Comic quản lý công trình riêng. |
| `npm run db:admin -- <email> <mk>` | Tạo / nâng quyền admin |
| `npm run test:api` | Kiểm thử luồng Alpha (cần backend + DB đang chạy) |
| `npm run landmarks:sync` | Đồng bộ 1 lần các file `.glb` + manifest từ `ASSETS_3D_EXPORT_DIR` (mặc định `C:\3D-Asset-Studio\storage\exports`) vào bản đồ |
| `npm run landmarks:watch` | Theo dõi liên tục thư mục export 3D và tự động cập nhật bản đồ ngay khi có file mới |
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

## Giao diện (frontend)

- **Phong cách:** bản đồ isometric nền vàng kem, sông xanh, cỏ xanh lá; icon món ăn 3D to, nổi bật; mọi thứ khác nhạt để không tranh chỗ. Mobile-first, bo tròn, đổ bóng mềm.
- **Design token** khai báo trong `frontend/src/app/globals.css` (`@theme`): dùng class `bg-cream`, `text-ink`, `text-muted`, `bg-primary`, `bg-water`, `bg-leaf`, `rounded-card`, `rounded-pill`, `shadow-float`… **Không viết mã màu cứng trong component.**
- **Thư viện:** Tailwind CSS v4, component kiểu shadcn/ui trong `src/components/ui/` (gộp class bằng `cn()` ở `src/lib/utils.ts`), `vaul` (thẻ vuốt từ dưới lên), `motion` (hiệu ứng), `lucide-react` (icon), font Be Vietnam Pro.
- **Bản đồ** (`src/components/map/`): `MapScreen` (điều phối) → `MapView` (MapLibre, marker DOM + gom cụm), `MapTopBar` (tìm kiếm + chip món), `PlaceSheet` (thẻ quán). Màu nền bản đồ ở `map-style.ts`; danh mục món + icon ở `dish-icons.ts`.
- **Bẫy đã gặp:** MapLibre định vị marker bằng `transform` ở thẻ gốc → animation chỉ đặt ở phần tử con (`__inner`). MapLibre gán `position: relative` cho div bản đồ → bọc ngoài bằng div `absolute inset-0`. Ảnh trong marker DOM: dùng `sprite()` + `preloadSprite()` (emoji trước, tải được mới thay) – **không** dựa vào sự kiện `error` của `<img>` (dễ bỏ lỡ, để lại ảnh hỏng vô hình).
- Ở trang chính Comic, thẻ thu nhỏ dùng danh sách đã xác minh trong seed lúc chờ API. Khi API thành công, dùng danh sách trả về. Nếu kết nối lỗi, hiển thị nút thử lại. Dưới zoom 15,5, `buildComicLodItems` chọn quán đại diện theo khoảng cách trên màn hình.
- `ComicDishCard` bám theo ghim qua `map.project` và lưu lựa chọn trên trình duyệt. `?preview=mi-quang` ưu tiên quán Mì Quảng 1A từ API, có bản xem thử lấy từ seed nếu thiếu quán hoặc mất kết nối. `?preview=nga-ba-hue` mở góc cầu vượt.
- Các GLB có vật liệu comic dựng sẵn dùng cờ `bakedComic` trong `landmarks.ts`. Tháp Hành chính hiển thị bằng GLB từ zoom 14,5. Ba cảnh kiểm tra là `?preview=city-hall`, `?preview=tien-son` và `?preview=nguyen-van-troi`.
- Nhà nền ở mọi độ cao dùng mặt bằng 2D. Chỉ các công trình GLB được dựng 3D. Các vùng quanh GLB được lọc khỏi nhà nền. `landmark-3d-layer.ts` nạp mô hình theo khung nhìn và zoom. `landmark-grounding.ts` căn cầu và đồi Sơn Trà, `landmark-labels.ts` đặt nhãn cầu.
- Bản đồ mặc định dùng Comic Zine. Mở `/vi?preview=thuan-phuoc-urban` để xem hồ và ba khối văn phòng hoặc `/vi?preview=thuan-phuoc-houses` để xem khu dân cư. Tham số `theme=classic` đổi giao diện về tông cũ. Bảng màu nằm trong `comicTheme.ts` và `comic-tokens.css`. Các hình trang trí ở góc toàn cảnh Sông Hàn nằm trong `comic-overview.ts`, tự ẩn khi đạt `COMIC_LOD.detailMinZoom`.
- Nhà dưới 24 m dùng ba lớp vector. Cảnh Thuận Phước tải riêng `thuan-phuoc-offices.glb` cho ba tòa văn phòng, cùng 696 footprint bổ sung từ Overture. Thông tin nguồn và quy tắc chiều cao nằm trong `frontend/public/landmarks/README.md`.
- **Phóng gần** (zoom ≥ `NEAR_ZOOM` = 16, `data-near` trên `.locavia-map`): marker đổi sang icon cửa hàng (`STORES` trong `dish-icons.ts`, ảnh `public/icons/places/`).
- **Vị trí người dùng:** chỉ lấy khi bấm nút (FR-06), giữ trong state trình duyệt khi xem bản đồ. Khi tính tuyến, ứng dụng gửi điểm đi và điểm đến qua API chỉ đường. Khoảng cách trong thẻ quán/trang chi tiết = đường chim bay + ước lượng phút xe máy (`lib/geo.ts`), hiển thị kèm chữ "khoảng". Khoảng cách theo đường đi thật: màn xem lộ trình.
- **Chỉ đường cho quán mới** trên trang chính lấy dữ liệu công khai từ `/api/places` theo trang 200 mục với `offset`. Tự làm mới khi quay lại tab, kết nối lại hoặc mỗi phút khi đang xem bản đồ. Khi mở chỉ đường cho quán từ API, lấy lại `/api/places/:id` để kiểm tra tọa độ mới nhất và tình trạng công khai trước khi lấy điểm đi. Mỗi chi nhánh cần vị trí riêng. Dữ liệu mẫu có sẵn dùng tọa độ trong bộ mẫu. Không phải chuẩn bị trước tuyến đường.
- **Xem lộ trình** (`/places/:id/route`, `components/route/`): thẻ quán Comic mở lộ trình ngay trên bản đồ hiện tại, ẩn các lớp trang trí và khôi phục góc nhìn khi thoát. Có thể ghim điểm đi để xem trước, dùng GPS khi dẫn đường. Nút chỉ đường luôn hiện khi mở thực đơn có đích đến hợp lệ. Tên món đã chọn được giữ trên màn hình xem lộ trình và khi quay về thẻ. Trang chi tiết và giao diện Classic dùng trang độc lập. Backend `routing` gọi **Valhalla** (`VALHALLA_URL`, mặc định máy chủ công khai OSM – chỉ cho dev, có chính sách dùng hợp lý; production phải tự cài hoặc thuê). Vị trí người dùng được gửi qua backend tới máy chủ chỉ đường → backend không log/lưu toạ độ.
- **Dẫn đường từng bước trong web** ("Bắt đầu đi" → `NavigationScreen`, trong bản đồ Comic hoặc trang `/route`): `watchPosition` → `lib/navigation.ts` (bám vị trí vào đường, bước sắp tới, km/phút còn lại, lệch > 40 m hai lần liên tiếp → tính lại đường, tối đa 1 lần / 12 s), `NavMap` (xoay theo hướng đi, đường đã đi màu xám, kéo bản đồ → tắt bám, nút "Về vị trí"), giọng nói `speechSynthesis` + giữ màn hình sáng Wake Lock (`lib/nav-device.ts`), tới ≤ 50 m → gợi ý Check-in. Vị trí chỉ nằm trong bộ nhớ trình duyệt; chỉ gửi đi khi tính lại đường. Giới hạn web: khoá máy / chuyển app thì GPS dừng → luôn có link "Mở bằng Google Maps" (`lib/directions.ts`) dự phòng. **Thử khi dev:** thêm `?sim=1` vào URL màn lộ trình để giả lập chạy dọc đường (chỉ ở dev). Mũi tên theo loại thao tác: `kind` trong `RouteStep` (backend đổi từ mã Valhalla) → `maneuver-icon.tsx`.
- **Phần dùng chung thẻ quán ↔ trang chi tiết:** `components/place/place-bits.tsx` (`PlaceThumb`, `Stat`, `RatingValue`, `DistanceLine`, `formatPrice`). Ảnh có emoji dự phòng: `components/ui/sprite-image.tsx`.
- **Nền bản đồ:** chưa có key → OpenFreeMap (miễn phí) tô lại màu; có `NEXT_PUBLIC_MAPTILER_KEY` + `NEXT_PUBLIC_MAPTILER_STYLE` → dùng style tự thiết kế trên MapTiler.
- **Màu theo món:** mỗi món có `color` (đậm, chữ trắng đủ tương phản) + `soft` (pastel) trong `dish-icons.ts`. Dùng qua `dishVars(dish)` → class `bg-(--dish)`, `bg-(--dish-soft)`, `text-(--dish)`; marker DOM gắn biến CSS trực tiếp. Thêm món mới phải chọn màu đậm có tương phản ≥ 4.5:1 với chữ trắng.
- **Màu theo mục:** bottom nav (cam/xanh/tím/hồng/xanh lá đậm), ô thông tin trong thẻ quán (`Stat tone="sun|berry|leaf|sky"`). Token bổ sung: `sun-soft`, `berry(-soft)`, `grape(-soft)`, `sky(-soft)`, `leaf-deep`.
- **Kính mờ:** class `glass` / `glass-strong` (globals.css, tự rơi về nền trắng đục trên máy cũ). **Tối đa 3–4 lớp blur mỗi màn hình** – hiện dùng cho thanh tìm kiếm, bottom nav, thẻ quán, lớp phủ `GlassOverlay`. Chip, nút nhỏ dùng `bg-card/90` (không blur).
- **Hình minh họa 3D đất sét:** `components/ui/illustration.tsx` – hiện emoji trước, chỉ đổi sang ảnh khi tải được (không lộ ô ảnh hỏng, không lỗi hydration). Danh sách file: `public/illustrations/README.md`.
- **Splash** (`components/splash/SplashScreen.tsx`, đặt trong layout): SVG + motion, 1 lần/phiên, chạm để bỏ qua, tắt khi "Giảm chuyển động".
- **Không dùng** cho giao diện: cảnh 3D WebGL/three.js toàn trang (chỉ dùng Custom WebGL Layer nhẹ cho vài cột mốc `.glb` low-poly chọn lọc), shader "liquid glass" thật, video nền, Flutter web – nặng, kén máy.
- **Đăng nhập:** JWT trong cookie httpOnly `locavia_token` (SameSite=Lax, Secure ở production), 7 ngày. Mọi route backend mặc định cần đăng nhập, route Guest gắn `@Public()`. Giao diện chỉ ẩn/hiện nút – quyền thật luôn do backend kiểm tra.
- **Check-in:** chỉ hiện "thành công" khi server trả 201. Lỗi 422 có `reason` (`TOO_FAR` kèm `distanceMeters`, `LOW_ACCURACY`, `PLACE_NOT_FOUND`).
- **Feedback:** gửi từ check-in còn hạn 7 ngày (giả định), 1 feedback / check-in, `PENDING` → admin duyệt ở `/admin/moderation`. Công khai: `GET /api/feedback?placeId=` (chỉ APPROVED, không lộ email).
- Bottom nav tự ẩn ở `/places/:id` (trang chi tiết có thanh hành động riêng), `/places/:id/route`, `/places/:id/checkin`, `/places/:id/feedback`.
- Nút hành động đặt cạnh nhau (`flex-1`) phải có `min-w-0 px-3` để không tràn trên máy 320px.
- API quán công khai loại dữ liệu demo và quán chờ duyệt. Bản đồ Comic công khai chỉ dùng quán APPROVED có `verified_at` trong `data/seed/places.json` khi mất kết nối. Riêng bản phát triển có thể xem thêm các quán chờ duyệt khi mất API hoặc tại `/vi?preview=menu`, có nhãn “Vị trí tham khảo” và cho phép xem tuyến đến ghim mẫu có tọa độ hợp lệ. `map-menu.ts` ánh xạ dữ liệu thẻ. `ComicDishCard.tsx` lấy giá thực đơn khi mở quán công khai.
- **Tìm & lọc:** `normalizeVi` + `matchesFilter` + `PRICE_BANDS` trong `shared/src/search.ts` – dùng chung frontend (lọc tức thì) và backend (`GET /api/places?q=&dish=&price=` dùng `unaccent`). Quán chưa có giá **không** khớp bộ lọc giá. Quán đang chọn bị lọc mất → tự bỏ chọn.
- **Thẻ quán / chi tiết:** ảnh thật (`coverPhoto`, `place_photos`) nếu có; không thì hình minh họa loại món + nhãn "Hình minh họa". Khoảng cách ghi "đường chim bay" + "ước tính ~X phút xe máy"; giờ mở cửa "Hôm nay" theo giờ Việt Nam. Thiếu → "Chưa có thông tin".
- **Góc nhìn:** nút nghiêng 2.5D ↔ phẳng (giữ tâm + zoom, nhớ trong localStorage); "giảm chuyển động" → mặc định phẳng, không bay camera. Bản đồ lỗi (WebGL / tile) → danh sách quán thay thế.
- **Tài sản hình:** hiện là **SVG prototype do AI vẽ** (`public/icons/*`, `public/landmarks/`, `public/illustrations/`), chưa phải bộ 3D hoàn chỉnh. Thay bản cuối: giữ tên, đổi đuôi trong `dish-icons.ts` / `landmarks.ts` / `illustration.tsx`.
- **Chạy `npm run dev` từ PowerShell/CMD** (ổ `D:` viết hoa). Chạy từ Git Bash với đường dẫn `/d/...` làm Next.js nạp trùng module khác hoa/thường → trang lỗi "invariant expected layout router to be mounted".
- **Kiểm tra giao diện:** chụp màn hình bằng giả lập điện thoại thật (Playwright `devices['iPhone 13']` và `devices['Galaxy S9+']` – máy 320px dễ vỡ chữ) trước khi báo xong; dùng skill `web-design-guidelines`. Lưu ý: chụp màn hình lúc trang đang hydrate có thể sinh cảnh báo hydration giả ở ô input (Playwright chèn style ẩn con trỏ).
