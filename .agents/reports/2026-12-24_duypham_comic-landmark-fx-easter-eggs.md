# Mở rộng hệ hiệu ứng tương tác Comic 2D cho các công trình biểu tượng Đà Nẵng

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

Mở rộng kiểu tương tác hiệu ứng truyện tranh 2D siêu nhẹ (như Cầu Rồng khè lửa) ra thêm 10 công trình biểu tượng khắp Đà Nẵng — dùng 1 Sprite Atlas SVG duy nhất + CSS thuần (0 particle 3D) để vẫn giữ 60 FPS.

## Đã làm

- **Tạo 1 Sprite Atlas SVG chứa 10 hiệu ứng truyện tranh 2D** (`7,3 KB`, lưới `5×2`, `900×240`) – `frontend/public/landmarks/landmark-fx-atlas.svg`:
  - Cầu Trần Thị Lý (`CĂNG BUỒM RA KHƠI!!` – cánh buồm + vệt gió cyan/vàng)
  - Cầu Thuận Phước (`CHILL CỬA BIỂN!!` – hoàng hôn cửa biển + sao lấp lánh)
  - Trung tâm Hành chính / Trái Bắp (`BẮP NỔ TUNG NÓC!!` – bắp rang bơ nổ tung)
  - Novotel SKY36 (`QUẨY TỚI NÓC!!` – đĩa vinyl + nốt nhạc & laser neon)
  - Chợ Hàn (`MUA HẾT CHỢ HÀN!!` – hơi thơm món ngon + túi đặc sản + sao)
  - Biển Mỹ Khê (`RA BIỂN CHILL THÔI!!` – sóng biển xanh tung bọt trắng)
  - Công viên Biển Đông (`BỒ CÂU TUNG CÁNH!!` – đàn bồ câu trắng bay vút)
  - Chùa Linh Ứng (`BÌNH AN VẠN SỰ!!` – đài sen hồng + hào quang vàng)
  - Ngũ Hành Sơn (`NGŨ HÀNH TỤ KHÍ!!` – 5 đỉnh đá + mây ngũ sắc)
  - Blooming Tower (`NỞ HOA RỰC RỠ!!` – hoa Pop-Art Spider-Verse bung cánh)
  - Gộp chung với Cầu Rồng (`KHÈ LỬA!!`, `dragon-fire.svg`) và giữ nguyên Cầu Sông Hàn bấm 5 lần xoay 90° (`QUAY SỚM DỮ VẬY NÍ?`).
- **Tạo bộ định tuyến chạm và hỗ trợ bấm trực tiếp vào thẻ công trình nổi** – `frontend/src/components/map/comic-fx.ts`, `frontend/src/components/map/MapView.tsx`, `frontend/src/app/comic.css`, `frontend/messages/vi.json`, `frontend/messages/en.json`:
  - Tạo `LANDMARK_FX_SPOTS`, `findLandmarkFxHit` (ưu tiên điểm gần nhất khi 2 tháp sát nhau) và `findLandmarkFxByCallout` (bấm trực tiếp lên biển thẻ nổi `comic-landmark-callouts` cũng bật FX ngay).
  - Lazy-mount marker FX theo nhu cầu (0 DOM node thừa khi tải trang), hỗ trợ bấm liên tiếp chạy lại hiệu ứng mượt, chặn `dblclick` zoom khi chạm công trình.
  - Thêm 5 kiểu chuyển động CSS thuần 2D (`flame`, `burst`, `rise`, `splash`, `aura`) có tôn trọng `prefers-reduced-motion`.
- Bổ sung unit test kiểm tra đủ 11 điểm FX, ô atlas không trùng, đối xứng khóa i18n `vi`/`en` và hit-test phân biệt 2 tháp liền kề – `frontend/test/comic-map.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ 16/16 pass |
| `npm run lint` (`backend` + `frontend` `tsc --noEmit`) | ✅ pass |
| `node scripts/check-clean.mjs` | ✅ 342 file, không thấy rác |
| `git diff --check` | ✅ pass |
| `GET http://localhost:3000/vi` | ✅ HTTP 200 |
| Chạm thử trực tiếp tất cả 11 công trình trên Chrome / điện thoại | ⚠️ Chờ người dùng reload và bấm thử trực tiếp trên trình duyệt |

## Chưa xong / vấn đề

- Chưa kiểm tra trực quan từng khung sprite của 10 công trình mới trên trình duyệt thực tế.

## Việc tiếp theo cho người sau

- Reload `http://localhost:3000/vi` và chạm thử lần lượt vào từng công trình (hoặc bấm thẳng vào các thẻ công trình nổi) để duyệt góc hiển thị và kích thước hiệu ứng 2D.
