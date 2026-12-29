# Thẻ Quán bún nhà Dev và bản HTTPS công khai cho điện thoại

- **Ngày:** 2026-12-29
- **Người / AI:** duypham / Codex + Antigravity
- **Nhánh / commit:** `feature/duy` (chưa commit)

## Mục tiêu

Hoàn thiện thẻ quán **Quán bún nhà Dev** tại `35 Cao Sơn Pháo` (tên `Quán bún nhà Dev`, món chung `Bún`, giá `25k`, giữ trống giờ mở cửa/đánh giá chưa xác nhận, giữ mô hình 3D `quan-bun-nha-dev.glb`) và phát hành bản HTTPS công khai trên điện thoại để bạn bè mở trực tiếp, giữ chế độ không GPS.

## Đã làm

- `frontend/src/components/map/{architecture-sites,map-menu,dish-icons}.ts`, `ComicDishCard.tsx`, `MapScreen.tsx`, `MapView.tsx`, `frontend/src/app/comic.css`, `frontend/test/comic-menu.test.mjs`:
  - Neo thẻ `Quán bún nhà Dev` (`35 Cao Sơn Pháo, góc Hòa An 3, Đà Nẵng`, giá `25k`, món `Bún`) cùng tọa độ mô hình 3D `quan-bun-nha-dev.glb`, bỏ nhãn nổi trùng để chỉ còn một ghim `Bún nhà Dev`.
  - Hỗ trợ tìm theo tên/địa chỉ không dấu, lọc giá `Dưới 30k`, lọc loại quán `Ăn no`, xem trong Danh sách, mở trực tiếp bằng `?place=quan-bun-nha-dev`, chạm vào mô hình 3D để mở thẻ và mở Chỉ đường ngay trên bản đồ Comic.
  - Để trống giờ mở cửa và đánh giá chưa xác nhận; giữ cơ chế tự thay bằng bản ghi thật từ database khi quán được thêm và duyệt (`isDevNoodleShop`).
- Bản HTTPS công khai cho điện thoại (build tạm ngoài Git tại thư mục tạm hệ điều hành):
  - Chỉ công khai 10 điểm đã xác minh/xác nhận (8 quán `APPROVED` trong seed + `Quán bún nhà Dev` + `Cá viên chiên Như Nguyệt`), không đưa 19 quán `PENDING` chưa xác minh ra link công khai.
  - Cung cấp sẵn 30 tuyến tĩnh Valhalla từ Chợ Cồn (3 phương tiện/điểm, gồm 3 tuyến xe máy, ô tô, đi bộ tới Quán bún nhà Dev).
  - Bỏ cổng khóa cookie để bạn bè mở trực tiếp `/` → `/vi`, `/en`, `/vi?place=quan-bun-nha-dev`, `/vi?preview=quan-bun-nha-dev`. Giữ `Permissions-Policy: geolocation=()`, chặn `POST` (405) và `/api/places` (404), ẩn nút GPS, chạy mô phỏng chỉ đường từ Chợ Cồn và chặn điều hướng sang các tab cần backend để tránh 404/405. Không lưu tệp build, tuyến tĩnh hay khóa vào Git.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm.cmd --prefix frontend run lint` | Đạt (TypeScript không báo lỗi) |
| `node --test frontend/test/*.test.mjs` | Đạt 43/43 (gồm kiểm thử `Quán bún nhà Dev` 25k, 1 nhãn, lọc `Dưới 30k`, chỉ đường) |
| `node scripts/check-clean.mjs`, `git diff --check` | Đạt (repo gọn, không tệp rác hay xung đột định dạng) |
| Kiểm tra HTTP qua link HTTPS công khai | Đạt: `/` → `302 /vi`, `/vi` & `/en` `200`, `Permissions-Policy: geolocation=()`, `POST` `405`, `/api/places` `404`, `/api/auth/me` `401`, `quan-bun-nha-dev.glb` `200`, `30/30` tệp tuyến tĩnh `200` |
| Chrome di động `390 × 844` trên link HTTPS công khai | Đạt: mở `?place=quan-bun-nha-dev` hiện đủ thẻ `QUÁN BÚN NHÀ DEV`, `35 Cao Sơn Pháo, góc Hòa An 3, Đà Nẵng`, `25k`, `Từ Chợ Cồn`, tải `quan-bun-nha-dev.glb`; chỉ đường 3 phương tiện (`4,8 km` · `11 phút` xe máy / `57 phút` đi bộ) và dẫn đường mô phỏng rồi quay lại thẻ; Danh sách đủ 10 quán công khai (0 quán chờ duyệt), lọc `Dưới 30k` có Quán bún nhà Dev; `/vi?preview=quan-bun-nha-dev` và `/en` đạt; 0 lần gọi GPS, 0 POST, 0 lỗi trang |

## Chưa xong / vấn đề

- Link HTTPS công khai đang chạy qua Cloudflare Quick Tunnel (`trycloudflare.com`) nên chỉ hoạt động khi máy tính và tiến trình nền/đường hầm còn mở, và địa chỉ sẽ đổi nếu tắt mở lại đường hầm.
- Chưa thử trực tiếp trên điện thoại thật ngoài thực địa; bản HTTPS chỉ chạy mô phỏng từ Chợ Cồn, không dùng GPS thiết bị.
- PostgreSQL/PostGIS cục bộ chưa chạy (`GET /api/places` trả 503); các tab cần backend/đăng nhập (`Tour Guide`, `Hỏi AI`, `Lịch sử`, `Hồ sơ`) được khóa trên bản tĩnh công khai.

## Việc tiếp theo cho người sau

- Khi cần link công khai cố định 24/7 không phụ thuộc máy cá nhân, triển khai bản tĩnh lên dịch vụ hosting cố định (Cloudflare Pages, Vercel hoặc một dự án Firebase Hosting riêng cho Locavia).
- Khi xác nhận thêm giờ mở cửa hoặc loại bún cụ thể của Quán bún nhà Dev, thêm bản ghi chính thức vào PostgreSQL/PostGIS để thay thế tự động thẻ cục bộ.
