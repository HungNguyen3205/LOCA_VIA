# Kính mờ, splash và màn check-in

- **Ngày:** 2026-12-01
- **Người / AI:** hung / Claude Code
- **Nhánh / commit:** main

## Mục tiêu

Làm giao diện theo video tham khảo (app "Parcel" viết bằng Flutter): kính mờ kiểu iOS, màn khởi động có bản đồ mini + xe chạy, lớp phủ mờ khi xử lý, hình minh họa 3D đất sét. Yêu cầu: đẹp nhưng nhẹ, chạy trên nhiều điện thoại; không chuyển sang Flutter.

## Đã làm

- `globals.css`: utility `glass`, `glass-strong` (dự phòng nền đục khi máy không hỗ trợ `backdrop-filter`). Áp dụng cho thanh tìm kiếm, bottom nav, thẻ quán; chip không blur.
- `components/ui/illustration.tsx`: hình 3D đất sét, emoji dự phòng; `public/illustrations/README.md` gồm danh sách 6 file + câu lệnh mẫu tạo ảnh.
- `components/splash/SplashScreen.tsx`: bản đồ Đà Nẵng mini (sông Hàn, cầu Rồng), xe máy chở tô mì chạy theo đường, logo hiện mờ dần, thoát bằng blur + fade. 1 lần/phiên, chạm để bỏ qua, tắt khi "Giảm chuyển động". Đặt trong `[locale]/layout.tsx`.
- `components/ui/glass-overlay.tsx`: lớp phủ kính mờ toàn màn hình.
- `components/checkin/CheckinScreen.tsx` + trang `places/[placeId]/checkin`: xin GPS khi bấm → `POST /api/checkins` → thành công (pháo emoji, nảy) / lỗi (bị từ chối quyền, không lấy được vị trí, quá 50 m, kém chính xác, máy chủ chưa sẵn sàng). Quán demo chỉ mô phỏng, có ghi chú rõ.
- `lib/api/checkins.ts`: `createCheckIn`, `fetchPlace`.
- `BottomNav`: ẩn ở trang check-in/feedback; nhãn không xuống dòng trên máy 320px.
- Chuỗi vi/en cho splash + check-in. Cập nhật `.agents/PROJECT.md` (mục Giao diện).

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` | ✅ |
| `npm run check:clean` | ✅ |
| `next build` (frontend) | ✅ |
| Chụp màn hình (Playwright): splash 2 thời điểm, bản đồ kính mờ, check-in, đang kiểm tra, thành công, lỗi máy chủ | ✅ |
| Giả lập iPhone 13 + Galaxy S9+ (320px): không tràn ngang, nút không bị che, nav 1 dòng | ✅ |
| Cảnh báo hydration | ✅ Đã sửa nguồn thật (ảnh minh họa lỗi trước hydrate). Còn 1 cảnh báo ở ô input chỉ xuất hiện khi Playwright chụp màn hình giữa lúc hydrate; mở trang bình thường 0 cảnh báo |

## Chưa xong / vấn đề

- Chưa có ảnh 3D đất sét / icon PNG – đang hiện emoji.
- Backend chưa có `POST /api/checkins` → quán thật hiện "chức năng đang được hoàn thiện".
- Chưa thử trên điện thoại thật (chỉ giả lập).

## Việc tiếp theo cho người sau

- Backend `checkins`: nhận `{placeId, lat, lng, accuracy}`, kiểm tra `ST_DWithin` 50 m, trả `CheckInResult` (kiểu trong `shared/`).
- Tạo bộ ảnh minh họa theo `frontend/public/illustrations/README.md`.
