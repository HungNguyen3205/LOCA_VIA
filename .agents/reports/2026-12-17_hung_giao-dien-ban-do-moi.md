# Giao diện bản đồ mới kiểu Apple Maps (thanh tìm kiếm, dock, cầu 2.5D)

- **Ngày:** 2026-12-17
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit)

## Mục tiêu

Làm lại màn bản đồ theo bản mô tả thiết kế người dùng gửi: phong cách tạp chí du lịch, kính mờ, bảng màu ngà/cát, sông Hàn xanh, nhấn cam đất. Cột mốc dùng huy hiệu 2D/2.5D thay cho mô hình 3D nặng; người dùng dặn thêm: phải có cây cầu.

## Đã làm

- **Thanh tìm kiếm** (`MapTopBar.tsx`, viết lại):
  - Một khối kính rộng tối đa 4xl.
  - Hàng 1: ô tìm, chip "Đà Nẵng", nút bộ lọc có số bộ lọc đang bật.
  - Hàng 2: chip món ăn cuộn ngang, chip đang chọn tô màu món, "Tất cả" màu cam.
  - Hàng 3: nút "Bộ lọc (Giá, khu vực)" mở bảng lọc gồm loại quán, gợi ý địa phương, giá, khu vực, đặc điểm. Các bộ lọc cũ giữ nguyên.
- **Dock điều khiển bên phải** (`MapDock.tsx` mới):
  - Một cột kính gồm: phóng to/thu nhỏ, 2D/3D, lớp mô hình 3D, sáng/tối, vị trí, la bàn (xoay theo hướng bản đồ, bấm để về hướng Bắc), đổi ngôn ngữ.
  - Màn thấp (≤ 720px) ẩn nút zoom.
- **Cột mốc** (`MapView.tsx`):
  - Mô hình 3D GLB **mặc định bật** (người dùng yêu cầu giữ). Cột mốc không có GLB dùng huy hiệu tròn 2D. Bật Tiết kiệm dữ liệu thì mặc định tắt 3D.
  - 4 cây cầu (Rồng, sông Hàn, Thuận Phước, Trần Thị Lý) có huy hiệu cầu thu nhỏ 2.5D vẽ bằng SVG, mỗi cầu một màu.
  - Nút "lớp" tắt/bật mô hình 3D; tắt thì gỡ lớp để giải phóng GPU và cầu hiện huy hiệu 2.5D. Nhớ lựa chọn (`locavia:map-3d-models`).
- **Marker quán:**
  - Quán đang chọn có thẻ nhỏ nổi: tên • ★ điểm (số đánh giá) • giá. Chỉ hiện số liệu có thật.
  - Máy có chuột: rê chuột để xem trước.
  - Màn rộng: quán đang chọn được đưa sang khoảng trống bên phải thẻ quán, không bị che.
- **Thanh điều hướng** (`BottomNav.tsx`):
  - Dock bo tròn hẳn, rộng tối đa md.
  - Mục đang chọn màu cam đất + nền viên thuốc; mục khác màu trung tính.
  - "Hỏi AI" có huy hiệu lấp lánh gradient.
- **Cây xanh 2.5D** (`components/map/trees.ts`, gọi trong `MapView` khi tải bản đồ và khi đổi sáng/tối):
  - Icon cây vẽ bằng canvas, không có file ảnh. Hàng cây dọc viền mảng xanh (từ zoom 14), cụm 3 cây ở giữa mỗi mảng (từ zoom 13).
  - Đà Nẵng gắn công viên vào `landcover` (class `grass`, subclass `park`), không vào lớp `park`. Style gốc không tô lớp này nên thêm lớp `locavia-green` tô xanh dịu.
  - Đổi sáng ↔ tối thì vẽ lại màu cây (`updateImage`), không tạo lại lớp.
- **Thanh kính không còn ám xanh**: `glass`/`glass-strong` trước đây `saturate(180%)` và nền 60% trong suốt nên đi qua công viên bị nhuộm xanh. Nay nền ngà 86–90% đục và `saturate(110%)`.
- Chuỗi mới vi/en trong `messages/*.json`. CSS huy hiệu, thẻ và bản tối trong `globals.css`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npx tsc --noEmit` (frontend) | ✅ |
| `node scripts/check-clean.mjs` | ✅ |
| Playwright 1280×800 và 390×844, sáng/tối: màn chính, chọn quán, mở bộ lọc | ✅ không lỗi trang/console |
| Playwright khu hồ Thạc Gián (zoom 16, nghiêng 45°), sáng/tối: cây và nền xanh hiện, thanh tìm kiếm không ám xanh | ✅ không lỗi |
| Playwright khu sông Hàn: 4 huy hiệu cầu; bật lớp 3D → mô hình hiện, tắt → huy hiệu quay lại | ✅ |

## Chưa xong / vấn đề

- Trên điện thoại, thẻ quán (PlaceSheet) cao tới 78% màn hình nên che thẻ nhỏ nổi trên marker.
- Chưa có bản tối cho thẻ quán và khung chat AI.

## Việc tiếp theo cho người sau

- Cho PlaceSheet có trạng thái thu gọn (chỉ tên + nút) để thấy marker trên điện thoại.
