# Dẫn đường từng bước ngay trong web

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Người dùng không muốn "Bắt đầu đi" nhảy sang Google Maps → tự làm màn 4 của ảnh mẫu (dẫn đường từng bước) trong web.

## Đã làm

- `shared` `RouteStep`: thêm `kind` (loại thao tác: rẽ trái/phải, vòng xuyến…), `voice` (câu đọc), `durationSeconds`, `beginIndex` (vị trí trên `geometry`).
- Backend `routing.service.ts`: đổi mã thao tác Valhalla → `kind`, trả các trường mới.
- Frontend:
  - `lib/navigation.ts`: bám vị trí vào đường, bước sắp tới + khoảng cách, km/phút còn lại, tách đoạn đã đi/còn lại, giả lập (`pointAlong`).
  - `lib/nav-device.ts`: giữ màn hình sáng (Wake Lock), giọng nói `speechSynthesis` (vi-VN), nhớ tắt tiếng trong `localStorage`.
  - `components/route/NavigationScreen.tsx`: thẻ xanh trên (mũi tên + "670 m · Rẽ phải vào …" + "Sau đó …"), thẻ dưới (phút còn lại, km, giờ tới, "Kết thúc"), nút giọng nói, "Về vị trí", lệch > 40 m (2 lần liên tiếp) → tự tính lại đường (tối đa 1 lần/12 s), mất GPS → thông báo, tới ≤ 50 m → "Bạn đã tới …" + nút Check-in. Link "Mở bằng Google Maps" luôn có làm dự phòng.
  - `NavMap.tsx`: bản đồ xoay theo hướng đi, nghiêng 55°, mũi tên vị trí, đường đã đi màu xám; kéo bản đồ → ngừng bám.
  - `maneuver-icon.tsx`: mũi tên theo `kind`.
  - `RouteScreen`: "Bắt đầu đi" mở dẫn đường trong web; chưa có đường (chưa cho quyền vị trí / lỗi) → nút "Đi bằng Google Maps".
  - Dev: `?sim=1` trên URL màn lộ trình → giả lập chạy dọc đường.
- Chuỗi vi/en (`navigation.*`), `.agents/PROJECT.md`, `STATUS.md`, `backend/README.md`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `POST /api/routing/route` trả `kind`, `voice`, `beginIndex` | ✅ |
| `npm run lint`, `npm run check:clean`, `next build`, `nest build` | ✅ |
| iPhone 13 (đổi vị trí GPS từng điểm): hướng dẫn đổi theo vị trí (670 m → 80 m "Rẽ phải"), lệch 150 m → gọi tính lại đường 1 lần, kéo bản đồ → hiện "Về vị trí", tới nơi → "Bạn đã tới … / Check-in", không tràn ngang, không lỗi console | ✅ |
| Galaxy S9+ 320px với `?sim=1`: chạy dọc đường, "Kết thúc" → về màn lộ trình | ✅ (đã sửa "Sau đó" bị xuống dòng) |

## Chưa xong / vấn đề

- **Giới hạn của web:** khoá máy / chuyển app thì trình duyệt dừng GPS → không dẫn đường khi bỏ điện thoại vào túi. Có link Google Maps dự phòng.
- Giọng nói dùng giọng có sẵn của máy; máy không có giọng tiếng Việt sẽ đọc giọng khác hoặc không đọc. Một số trình duyệt chỉ cho đọc sau khi chạm màn hình.
- Tính lại đường gửi vị trí hiện tại qua backend tới máy chủ chỉ đường (như màn lộ trình) → càng cần giới hạn tần suất + máy chủ Valhalla riêng trước khi ra mắt.
- Chưa thử ngoài đường bằng điện thoại thật.
- Lưu ý dev: chạy `npm run dev` từ Git Bash với `/d/...` làm Next.js lỗi (khác hoa/thường ổ đĩa) – chạy từ PowerShell/CMD.

## Việc tiếp theo cho người sau

- Thử thật trên xe máy (iPhone Safari + Android Chrome).
- `@nestjs/throttler` cho `routing`.
