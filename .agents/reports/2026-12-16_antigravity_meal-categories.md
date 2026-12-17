# Phân loại dữ liệu quán ăn thành 3 nhóm: Bữa chính, Ăn vặt, Quán nước

- **Ngày:** 2026-12-16
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Chia toàn bộ dữ liệu quán ăn thành 3 nhóm **Bữa chính** (`bua-chinh`), **Ăn vặt** (`an-vat`) và **Quán nước** (`quan-nuoc`), đồng bộ từ PostgreSQL, API, bộ lọc bản đồ đến trang Admin Data Studio.

## Đã làm

- Thêm migration `011_place_meal_category.sql` tạo cột `food_places.meal_category` (`CHECK IN ('bua-chinh', 'an-vat', 'quan-nuoc')`), index và cập nhật view `studio_public_food_places` – `backend/db/migrations/011_place_meal_category.sql`.
- Gắn `meal_category` cho đủ 27 quán (`bua-chinh`: 20, `an-vat`: 6, `quan-nuoc`: 1) và cập nhật `seed.mjs` – `data/seed/places.json`, `backend/db/scripts/seed.mjs`.
- Thêm kiểu `MealCategory`, `PlaceSummary.mealCategory` và lọc `mealCategory` trong `matchesFilter` – `shared/src/contracts/places.ts`, `shared/src/search.ts`.
- Hỗ trợ lọc `GET /api/places?mealCategory=` và lưu `mealCategory` khi nhập tay `POST /api/moderation/places` – `backend/src/modules/places/places.dto.ts`, `backend/src/modules/places/places.controller.ts`, `backend/src/modules/places/places.service.ts`.
- Thêm 3 nút lọc **🍜 Ăn no**, **🍢 Ăn vặt**, **☕ Đồ uống** trên thanh lọc bản đồ và thêm chọn/lọc/hiển thị phân loại tại 3 trang Admin (**Nhập dữ liệu**, **Kiểm duyệt**, **Thư viện quán ăn**) – `frontend/src/components/map/MapTopBar.tsx`, `frontend/src/components/map/MapScreen.tsx`, `frontend/messages/{vi,en}.json`, `frontend/src/app/[locale]/admin/data-studio/{input,review,places}/page.tsx`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run db:migrate` | ✅ `011_place_meal_category.sql … ok` |
| `npm run db:seed` | ✅ `Quán thật: cập nhật 27 · Món ăn: cập nhật 110` |
| `npm --prefix backend run lint` & `npm --prefix frontend run lint` | ✅ Đạt (0 lỗi) |
| `GET /api/places?mealCategory=...` | ✅ `bua-chinh`: 20, `an-vat`: 6, `quan-nuoc`: 1 |

## Chưa xong / vấn đề

- Nhóm **Quán nước** hiện mới có 1 quán (`Cộng Cà Phê`); có thể nhập thêm quán cà phê / trà sữa / nước ép qua trang Admin **Nhập dữ liệu**.

## Việc tiếp theo cho người sau

- F5 `http://localhost:3000/vi` để thử lọc nhanh theo 3 nút **Bữa chính / Ăn vặt / Quán nước** trên bản đồ và trong `/vi/admin/data-studio/places`.
