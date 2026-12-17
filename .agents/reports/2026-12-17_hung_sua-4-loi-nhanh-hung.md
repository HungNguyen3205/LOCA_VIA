# Sửa 4 lỗi review commit 262dcd5 (nhánh hung)

- **Ngày:** 2026-12-17
- **Người / AI:** Hung / Claude Code
- **Nhánh / commit:** hung → gộp vào main

## Mục tiêu

Sửa 4 lỗi tìm thấy khi review commit `262dcd5` rồi gộp vào main:

1. Dữ liệu quán chưa xác minh bị công khai.
2. Chat AI đi vòng qua backend.
3. Máy khác không chạy được AI.
4. Test alpha-flow bị lỗi.

## Đã làm

**1. Dữ liệu (RULE: không bịa dữ liệu quán)** – `data/seed/places.json`, `backend/db/scripts/seed.mjs`, `data/seed/README.md`

- 19 quán nhập từ `catalog.json`:
  - Chuyển về `PENDING`, bỏ ngày xác minh giả (2026-12-16).
  - Bỏ "nguồn" chỉ là link OSM tự tạo. Link vẫn giữ trong `notes`, ghi rõ chỉ để tham khảo toạ độ.
  - Giá và giờ chưa có nguồn nên để `null`.
- 2 quán đã duyệt (Bánh xèo Bà Dưỡng, Chè Liên): giá món chưa có nguồn chuyển sang `unverified_price_vnd`, không nạp vào DB.
- Kết quả: **8 quán công khai, 19 chờ admin xác minh.**
- Seed không ghi đè quyết định của admin. Quán đã có `moderation_logs` thì giữ nguyên trạng thái.
- Món có thêm `kind` (kho / nuoc / trang_mieng), lưu vào cột mới `menu_items.dish_kind`.

**2. Chat AI qua backend** – `backend/src/modules/assistant/*`, migration `012_assistant.sql`

Endpoint mới `POST /api/assistant/chat`:

- Cần đăng nhập.
- Giới hạn 20 lần/phút.
- Hạn mức `AI_DAILY_QUOTA_PER_USER` lượt/ngày, lưu ở bảng `assistant_usage`. Hết lượt thì trả 429 `AI_QUOTA_EXCEEDED`. Lỗi phía AI thì hoàn lại lượt.
- Danh mục quán dựng từ view `studio_public_food_places` (chỉ quán đã duyệt và xác minh), chỉ lấy món có giá. Gửi kèm mỗi request tới `INFERENCE_URL/chat`.
- Không log nội dung chat hay toạ độ (RULE-03).

Endpoint `GET /api/assistant/catalog` chỉ ADMIN xem được, dùng để kiểm tra danh mục gửi cho AI.

Phía dịch vụ Python (`ml/inference/inference_api.py`, `nearby_search.py`):

- Bỏ CORS `*`, trang `chat.html` và đọc `catalog.json`.
- Chỉ nghe ở `127.0.0.1`.
- Danh mục lấy từ request; thiếu thì trả 400 `CATALOG_REQUIRED`.

Frontend (`LocaviaChat.tsx`):

- Gọi `api('/assistant/chat')` thay vì gọi thẳng cổng 8000.
- Chưa đăng nhập thì hiện nút đăng nhập.
- Báo lỗi riêng cho các trường hợp: hết lượt, gửi quá nhanh, quá thời gian, AI chưa sẵn sàng.

Bản đồ khớp quán AI gợi ý theo `restaurant_id` (uuid).

**3. Chạy được trên máy khác** – `ml/inference/requirements.txt`, `ml/inference/README.md`, `scripts/dev-full.mjs`, `.env.example`

- `requirements.txt` thêm torch, transformers, peft, accelerate, bitsandbytes.
- Bỏ đường dẫn cứng `D:\AI\AI-locavia`. Python lấy từ `ml/inference/.venv` hoặc biến `AI_PYTHON`.
- Chưa có adapter thì dịch vụ vẫn chạy: `/health` báo `degraded`, `/chat` trả 503 `MODEL_NOT_LOADED`, backend trả 503 `AI_MODEL_NOT_LOADED`.
- README ghi cách lấy adapter (adapter không nằm trong git).
- `catalog.json` chuyển thành `test_fixtures/catalog.sample.json`, chỉ dùng cho test.

**4. Test** – `backend/test/alpha-flow.test.mjs`

- Fixture quán có `verified_at` và nguồn.
- Thêm test: quán APPROVED nhưng chưa xác minh thì không công khai.
- Thêm nhóm test "Trợ lý AI": khách thì 401, dữ liệu sai thì 400, danh mục chỉ ADMIN xem và chỉ có quán công khai, lỗi AI không trừ lượt, hết lượt thì 429.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` (backend + frontend) | ✅ |
| `node --test backend/test/alpha-flow.test.mjs` (backend nhánh này, DB mới migrate 001→012) | ✅ 25/25 (AI trả 503 vì không chạy Python, đúng như mong đợi) |
| `cd backend && npm test` (kèm `COLLECTOR_TEST_DATABASE_URL`) | ✅ 28/28 |
| `cd ml/inference && python -m unittest test_nearby_search` | ✅ 9/9 |
| `next build` frontend | ✅ |
| Migrate DB mới (001→012) và nâng cấp bản sao DB cũ (004→012), seed chạy 2 lần | ✅ 8 công khai / 19 PENDING, 0 món có giá chưa nguồn |
| Seed giữ quyết định admin (quán có moderation log vẫn APPROVED sau seed lại) | ✅ |
| Chat thật với mô hình Qwen + adapter | ⚠️ chưa kiểm tra: máy này chưa có adapter và chưa cài transformers |

## Chưa xong / vấn đề

- 19 quán PENDING cần người xác minh tại chỗ (nguồn, giá, giờ) rồi duyệt ở Admin, sau đó mới lên bản đồ và vào danh mục AI.
- Hiện danh mục AI chỉ có các quán công khai, và chưa quán nào có món có giá kèm nguồn. AI sẽ ít gợi ý món có giá cho tới khi dữ liệu được xác minh.

## Việc tiếp theo cho người sau

- Sau `git pull`: chạy `npm run db:migrate` rồi `npm run db:seed`.
- Người làm AI:
  - Tạo `ml/inference/.venv` và `pip install -r ml/inference/requirements.txt`.
  - Đặt adapter vào `ml/inference/adapter/`.
  - Thử chat qua web khi đã đăng nhập.
