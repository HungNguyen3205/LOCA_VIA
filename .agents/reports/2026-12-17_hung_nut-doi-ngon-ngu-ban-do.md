# Nút đổi ngôn ngữ trên màn hình bản đồ

- **Ngày:** 2026-12-17
- **Người / AI:** Hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Thêm nút chuyển ngôn ngữ Việt ↔ Anh ngay trên giao diện chính (bản đồ). Trước đây chỉ đổi được ngôn ngữ trong trang Hồ sơ.

## Đã làm

- `frontend/src/components/map/MapScreen.tsx`:
  - Thêm nút tròn ở đầu cụm nút bên phải bản đồ, gồm biểu tượng `Languages` và nhãn cam ghi ngôn ngữ sẽ chuyển sang (EN/VI).
  - Bấm nút gọi `router.replace(pathname, { locale })`, giống cách trang Hồ sơ đang làm.
- `frontend/messages/vi.json`, `en.json`: thêm `map.switchLanguage`, dùng cho aria-label và title.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint --prefix frontend` | ✅ |
| Playwright: bấm `/vi` → `/en` → `/vi` | ✅ URL và chữ trên giao diện đổi đúng, không có lỗi trang |

## Chưa xong / vấn đề

- Không có.
