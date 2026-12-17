# Khung chat AI nổi ở góc phải bản đồ

- **Ngày:** 2026-12-15
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Khi nhấn **Hỏi AI** trên thanh điều hướng dưới, mở khung chat nhỏ ngay ở góc phải bản đồ (không chuyển sang trang `/assistant`), đồng thời thiết kế lại giao diện khung chat theo hệ màu và phong cách của Locavia.

## Đã làm

- Thêm chuỗi ngôn ngữ `assistantChat` (tiêu đề, lời chào, gợi ý nhanh, nút gửi/đóng/làm mới, thông báo lỗi) – `frontend/messages/vi.json`, `frontend/messages/en.json`.
- Thiết kế lại `LocaviaChat` dùng design token trong `globals.css` (`cream`, `ink`, `muted`, `line`, `card`, `primary`, `grape`, `berry`, `leaf`, `shadow-float`), thêm header gradient + chấm trạng thái online, chip gợi ý nhanh khi mới mở, bong bóng chat có avatar AI, chip quán ăn kèm icon `MapPin` + giá, chỉ báo đang tìm quán, và nút đóng/tạo hội thoại mới – `frontend/src/components/assistant/LocaviaChat.tsx`.
- Tạo `AssistantChatProvider`, `useAssistantChat` và widget nổi `AssistantChatWidget` đặt ở góc dưới bên phải bản đồ (`min-[460px]:right-4 min-[460px]:w-[376px]`, responsive cho màn nhỏ), giữ nguyên lịch sử hội thoại khi đóng/mở lại và hỗ trợ nhấn `Esc` để đóng – `frontend/src/components/assistant/AssistantChatWidget.tsx`.
- Nối `AssistantChatProvider` vào layout và cập nhật `BottomNav` để nút **Hỏi AI** bật/tắt khung chat ngay trên bản đồ (nếu đang ở trang khác thì chuyển về `/` và mở sẵn khung chat) – `frontend/src/app/[locale]/layout.tsx`, `frontend/src/components/layout/BottomNav.tsx`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |
| `Invoke-WebRequest http://localhost:3000/vi` | ✅ HTTP 200 |
| Kiểm tra trực quan bằng trình duyệt tự động (Chrome DevTools) | ⚠️ Chưa kiểm tra được do Chrome trên máy chưa bật remote debugging (`DevToolsActivePort` không tồn tại). Cần người dùng tải lại `http://localhost:3000/vi` và kiểm tra trực tiếp. |

## Chưa xong / vấn đề

- Chưa chụp ảnh đối chiếu trên giả lập điện thoại (iPhone 13 / Galaxy S9+) do Chrome chưa bật remote debugging.
- Khi bấm chip quán gợi ý trong khung chat AI, hiện mở tọa độ trên Google Maps; có thể nối sâu hơn để chọn/bay trực tiếp tới marker quán trên bản đồ Locavia nếu khớp dữ liệu DB.

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi`, bấm **Hỏi AI** trên thanh điều hướng dưới để kiểm tra bố cục khung chat góc phải trên desktop và điện thoại (320px–390px), thử gửi câu hỏi tới server AI (`http://127.0.0.1:8000/chat`).
