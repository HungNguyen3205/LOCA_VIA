# Bước 3: chuyển Bản đồ ↔ Danh sách trên điện thoại, danh sách dự phòng khi bản đồ lỗi

- **Ngày:** 2026-12-18
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – xếp chồng lên [bước 2](2026-12-18_hung_tim-kiem-bo-loc-buoc-2.md), [bước 1](2026-12-18_hung_the-quan-thu-gon-buoc-1.md) và [bố cục responsive](2026-12-17_hung_bo-cuc-kham-pha-responsive.md), đều chưa commit)

## Mục tiêu

Bước 3/6: trên điện thoại, người dùng tự chuyển giữa Bản đồ và Danh sách mà không mất bộ lọc, quán đang chọn, vị trí hay camera. Bản đồ lỗi thì tự về danh sách, có nút thử lại. Panel desktop (bước 4) chưa làm.

## Đã làm

- **Một component danh sách duy nhất:** `PlaceList` dùng chung cho cả ba chỗ, cùng nguồn `filtered` / `selectedId` / trạng thái tải, không có logic thứ hai:
  - bảng kéo (theo vùng bản đồ);
  - bảng trái máy tính;
  - chế độ Danh sách mới (toàn bộ kết quả lọc).

  Prop mới:
  - `renderActions`: thao tác dưới thẻ đang chọn;
  - `label`, `className`.
- **`ViewToggle.tsx`** (mới): nút **Bản đồ | Danh sách**, có chữ + icon, `aria-pressed`.
  - Vị trí:
    - chế độ Bản đồ: nổi ngay trên bảng kéo, lệch trái để tránh dock;
    - chế độ Danh sách: ngay trên thanh điều hướng.
  - Ẩn khi:
    - khung Hỏi AI mở;
    - thẻ quán / danh sách mở hết;
    - bản đồ lỗi.
  - Camera chừa thêm chỗ cho nút (`TOGGLE_SPACE`) khi đưa quán vào vùng thấy được.
- **Chế độ Danh sách (`MapScreen.tsx`):**
  - Lớp danh sách phủ lên vùng bản đồ, nằm dưới thanh tìm kiếm.
  - Bản đồ **vẫn sống bên dưới**, không đổi kích thước và được đặt `inert`, nên không khởi tạo lại, không tải lại mô hình, camera giữ nguyên.
  - Khi về Bản đồ vẫn gọi `resize()` cho chắc.
  - Lớp danh sách không bị gỡ khi ẩn (chỉ `invisible`) nên giữ vị trí cuộn; bảng kéo cũng vậy.
  - Bấm thẻ → chọn quán (marker đúng quán được đánh dấu, camera không chạy). Ngay dưới thẻ có:
    - **Xem trên bản đồ**;
    - **Chỉ đường**;
    - **Check-in**;
    - **Chi tiết** – ba link cuối dùng lại đúng các trang hiện có (`PlaceListActions` trong `PlaceQuickView.tsx`).
  - "Xem trên bản đồ" → về Bản đồ, thẻ quán ở nấc thu gọn, đưa quán vào vùng thấy được, focus vào tên quán.
  - Đang ở Danh sách thì bảng kéo ẩn không được di chuyển camera.
  - Chọn quán trong khung Hỏi AI → tự về Bản đồ rồi mở quán (logic khớp quán giữ nguyên).
- **Bản đồ lỗi (điện thoại):**
  - tự chuyển sang Danh sách;
  - có thông báo + **Thử lại**: tạo lại bản đồ, **không tải lại trang** nên giữ bộ lọc / quán chọn / vị trí;
  - nút chuyển bị ẩn cho tới khi bản đồ tải được.

  Máy tính: nút Thử lại cũng đổi từ tải lại trang sang tạo lại bản đồ.
- **Giữ trạng thái khi mở Chi tiết / Chỉ đường / Check-in rồi quay lại** (`explore-memory.ts`, mới):
  - Lưu từ khoá, bộ lọc, chế độ gợi ý, quán chọn, chế độ xem, nấc bảng, camera, vị trí cuộn, vị trí người dùng.
  - Chỉ lưu trong **bộ nhớ của tab** (biến JS), **không** ghi localStorage/sessionStorage, không gửi đi (RULE-03). Tải lại trang là mất.
  - Danh sách quán vừa tải được dùng lại trong 5 phút, quay lại không gọi API lần nữa.
  - Cách kiểm "đã có dữ liệu cho chế độ này" không phụ thuộc việc React dev chạy effect hai lần.
- **`MapView.tsx`:**
  - prop `initialCamera` (có thì không tự canh camera lần đầu);
  - `controls.getCamera()` / `controls.resize()`;
  - khôi phục camera thì không bay về vị trí người dùng;
  - effect góc nhìn bỏ qua khi bản đồ đã đúng chế độ, để không ghi đè hướng xoay vừa khôi phục.
- **`MapScreen.tsx`:** chỉ bỏ chọn quán "không còn khớp lọc" khi đã tải xong (lúc tải lại, danh sách tạm rỗng không làm mất quán đang chọn).
- **Thẻ danh sách:** giữ thẻ cũ, gồm:
  - tên;
  - ảnh thật hoặc hình minh hoạ có nhãn;
  - món;
  - giá / giờ / đánh giá / khoảng cách – chỉ hiện khi có dữ liệu, thiếu hết thì ghi "Chưa có thông tin".
- **Chữ vi/en:** `map.viewMap`, `viewList`, `viewSwitch`, `showOnMap`, `mapFailedList`.

## Kiểm tra đã chạy (kết quả thật)

- `npm run lint` (frontend = `tsc --noEmit`) ✅.
- `node scripts/check-clean.mjs` ✅ (423 file).
- Playwright trên dev server thật (frontend 3100, API 4000, 8 quán public). Bài `step3.cjs`: **46/46 PASS, 0 FAIL** ở 390×844 và 320×640.

  **Chuỗi nghiệm thu:** tìm "quang" → lọc Ăn no → Danh sách → chọn quán → Xem trên bản đồ → mở rộng thẻ → Chi tiết → nút quay lại bản đồ.
  - Danh sách = đúng 2 kết quả lọc, trùng marker.
  - Ô tìm và bộ lọc giữ nguyên.
  - Chọn thẻ → đúng marker được đánh dấu; camera không chạy.
  - 4 thao tác có link đúng `/places/{id}/route|checkin|` (chi tiết).
  - Xem trên bản đồ:
    - về Bản đồ, thẻ thu gọn;
    - marker nằm giữa thanh tìm và thẻ quán (390: 291–336 / thẻ từ 606; 320: 193–238 / thẻ từ 402);
    - focus vào tên quán.
  - Quay lại từ trang chi tiết:
    - camera giống hệt (tâm, zoom 16, hướng −12°, nghiêng 40°);
    - từ khoá, bộ lọc, quán chọn, nấc "giữa", marker đang chọn đều giữ;
    - Danh sách vẫn đánh dấu thẻ đó.
  - **Request:**
    - cả chuỗi chỉ **1** request danh sách quán (quay lại không gọi lại);
    - style bản đồ tải 1 lần khi chuyển qua lại; tải lại 1 lần sau khi rời hẳn sang trang chi tiết (màn bản đồ được dựng lại);
    - không tải GLB (mô hình 3D tắt trong test).
  - Chuyển chế độ: camera giữ nguyên; danh sách giữ vị trí cuộn (150 → 150).
  - Bố cục:
    - nút chuyển không chồng thanh điều hướng, bảng kéo, dock;
    - lần đầu ở 320 bị chồng dock → đã sửa;
    - không tràn ngang;
    - không lỗi trang / hydration.

  **GPS bị từ chối:**
  - báo "Bạn chưa cho phép truy cập vị trí…", camera không đổi;
  - danh sách vẫn đủ 8 thẻ, không hiện khoảng cách.

  **Bản đồ lỗi** (chặn style bản đồ trong trình duyệt):
  - tự sang Danh sách + thông báo + Thử lại, không có nút quay vào bản đồ hỏng;
  - gõ "che" rồi bỏ chặn, bấm Thử lại → bản đồ tải được, nút chuyển hiện lại, từ khoá giữ, về Bản đồ có đúng 1 marker.

  **Trạng thái danh sách** (chặn request trong trình duyệt, không đụng DB): phân biệt rõ đang tải (không hiện "0 quán"), lỗi máy chủ + Thử lại, chưa có quán, không khớp bộ lọc + Xoá lọc.
- **Desktop 1440:**
  - bản đồ lỗi → Thử lại tạo lại bản đồ, giữ từ khoá;
  - không có nút chuyển / lớp danh sách điện thoại.
- **EN + bản đồ tối** ở 390 và 320: nhãn Map/List, Show on map / Directions / Check in / Details; không tràn.
- **Hồi quy:**
  - bài bước 1 (`step1.cjs`): số đo các nấc và marker như trước, không lỗi;
  - bài bước 2 (`step2.cjs`): 87/87 PASS.
  - Các bài cũ phải sửa bộ chọn vì lớp danh sách mới cũng dùng class `map-chrome` / `data-place-card`. Chỉ sửa script kiểm thử, không sửa app.

## Chưa kiểm / còn lại

- **Chọn quán trong khung Hỏi AI** chưa chạy tự động: cần phản hồi thật từ dịch vụ AI. Code chỉ thêm `setMobileView('map')` trước luồng chọn quán cũ.
- Hai danh sách (bảng kéo theo vùng bản đồ / Danh sách toàn bộ) dùng chung component và dữ liệu nhưng **có hai phần tử DOM**: mỗi chế độ giữ vị trí cuộn riêng. Test tự động nên bám theo `[data-list-view=open]` hoặc `[data-sheet-mode]`.
- Cảnh báo console "Expected value to be of type number, but found null" của MapLibre (có từ trước) chưa xử lý.
- Dừng ở bước 3. Chưa commit / push.
