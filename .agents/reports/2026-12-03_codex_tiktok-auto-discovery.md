# AI TikTok và AI Auto Discovery

- **Ngày** 2026-12-03
- **Người / AI** Codex
- **Nhánh** main

## Mục tiêu

Thêm thu thập TikTok theo lô và tự tìm bài viết ẩm thực Đà Nẵng qua tìm kiếm, RSS và sitemap. Các nguồn cùng dùng quy trình kiểm duyệt của Data Studio.

## Tệp thêm và chỉnh sửa

- `backend/src/modules/intake/` thêm module, API ADMIN, worker PostgreSQL, chuẩn hóa URL, Gemini Free Tier, Ollama và SearXNG.
- `backend/db/migrations/010_food_intake.sql` thêm lịch sử lượt chạy, cấu hình lịch, chỉ mục Video ID, thời hạn chờ GPU/API và quyết định từ chối trước khi chuyển hồ sơ. Các loại tác vụ mới dùng bảng hàng đợi sẵn có.
- `backend/src/app.module.ts`, `backend/src/modules/collector/{collector.module,collector.service,website-provider}.ts`, `backend/src/modules/extraction/{extraction.provider,extraction.service,extraction.validation}.ts` và `backend/src/modules/food-studio/food-automation.service.ts` đăng ký module và mở rộng điểm tái sử dụng. Kiểm thử hồi quy Collector và Smart Collector đều đạt.
- `frontend/src/app/[locale]/admin/data-studio/{tiktok,discovery}/page.tsx`, `frontend/src/components/data-studio/{IntakeWorkspace,StudioShell}.tsx`, `frontend/src/lib/api/intake.ts` và `frontend/messages/{vi,en}.json` bổ sung giao diện nhập, tiến trình, điều khiển và duyệt.
- `backend/test/intake.test.cjs`, `backend/test/intake.integration.test.cjs` và `backend/test/extraction.integration.test.cjs` kiểm tra policy, hai luồng tích hợp và đối chiếu phiên bản prompt Collector đang chạy.
- `.env.example`, `README.md` và [docs/food-intake.md](../../docs/food-intake.md) có hướng dẫn cấu hình và luồng kiểm duyệt.

## Đã kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix backend run lint` và `npm --prefix frontend run lint` | Đạt, chạy TypeScript của hai gói |
| `node backend/db/scripts/migrate.mjs` trên PostgreSQL/PostGIS thử nghiệm | 10/10 migration, gồm 010 |
| `npm --prefix backend test` với `COLLECTOR_TEST_DATABASE_URL` | 27/27 đạt, gồm build Nest và shared |
| `node --test backend/test/*.test.cjs` sau khi thêm kiểm tra lịch đến hạn | 27/27 đạt |
| `npm --prefix frontend run build` | Đạt, Next.js build hai route mới. Sandbox yêu cầu quyền mạng để tải font có sẵn của dự án |
| HTTP trên port 3000 và 4000 | Route TikTok trả 200 và health báo PostgreSQL OK |
| `git diff --check` | Đạt |

Test dùng JWT và PostgreSQL thật. Nhà cung cấp giả lập trong test xác nhận đường upload MP4, phân tích metadata, trùng Video ID, phục hồi tác vụ, fallback quota sang Ollama, tạm dừng, tiếp tục, lịch đến hạn, dừng lịch, so khớp chéo nguồn, duyệt và từ chối. Lượt tích hợp mới nhất khoảng 1,76 giây. Trong một lượt fixture, tác vụ metadata mất 105 ms, phiên âm 7 ms cộng 23 ms cho xử lý văn bản, và bài web mất 61 ms. Các số đo này chỉ phản ánh máy nội bộ với phản hồi giả lập.

## Còn cần nghiệm thu

- Đã áp dụng migration 010 trên database phát triển `locavia` ở cổng 55483 và xác minh ba bảng mới.
- Đã xác nhận Gemini Free Tier. Gemini trả HTTP 200 với JSON đúng định dạng trong phép thử ngắn. Chưa chạy trọn luồng với video TikTok thật hoặc nguồn web/RSS được phép. Máy chưa có Ollama/SearXNG phản hồi trên cổng mặc định.
- Khi một quán đã được duyệt nội bộ, mục Xuất bản hiện có chịu trách nhiệm công bố lên bản đồ sau khi xác minh vị trí, đối chiếu trùng và quyền.

## Kiểm tra bản app đang chạy

- Khởi động lại launcher trên cổng 3000 và 4000 với database phát triển và khóa phiên đăng nhập cũ.
- Health phản hồi 200 và báo PostgreSQL OK. Hai API ADMIN intake và hai route giao diện trả 200. API TikTok báo Gemini đã cấu hình qua cả backend trực tiếp lẫn proxy frontend.
