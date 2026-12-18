# Bước 4: bố cục tablet / máy tính – bảng trái dùng chung dữ liệu và component với điện thoại

- **Ngày:** 2026-12-18
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – xếp chồng lên các bước [3](2026-12-18_hung_ban-do-danh-sach-buoc-3.md), [2](2026-12-18_hung_tim-kiem-bo-loc-buoc-2.md), [1](2026-12-18_hung_the-quan-thu-gon-buoc-1.md) và [bố cục responsive](2026-12-17_hung_bo-cuc-kham-pha-responsive.md), đều chưa commit)

## Mục tiêu

Bước 4/6: bảng khám phá bên trái cho tablet và máy tính, cùng dữ liệu và component với điện thoại. Mở/thu bảng được. Camera, dock và khung AI không che nhau, cũng không che quán đang chọn.

## Đã làm

- **Breakpoint** (`use-media-query.ts`, khớp Tailwind `md` / `lg` / `xl`):

  | Chiều rộng | Bố cục |
  |---|---|
  | < 768px | bảng kéo 3 nấc như cũ |
  | ≥ 768px (tablet, điện thoại xoay ngang) | bảng trái `clamp(300px, 36vw, 340px)` |
  | ≥ 1024px | bảng trái 360px |
  | ≥ 1280px | bảng trái 400px |

  - Nút chuyển và lớp Danh sách của bước 3 chỉ có trên điện thoại.
  - Màn thấp (≤ 560px, ví dụ xoay ngang) bỏ hàng logo để dành chỗ cho danh sách.
- **Thông tin quán dùng chung** (`PlaceQuickView.tsx`):
  - Tách thành `PlaceImage`, `PlaceFacts`, `PlacePrimaryActions`, `PlaceMenu`, `placeName`.
  - `PlaceFacts` gồm: loại món, món đặc trưng, địa chỉ, giá / giờ / đánh giá / khoảng cách, đặc trưng địa phương.
  - `PlacePrimaryActions` = Chỉ đường + Check-in.
  - Định dạng giá / giờ / khoảng cách dùng lại `place-bits`; thiếu dữ liệu → "Chưa có thông tin".
  - Bảng trái (`PlaceQuickView`) và bảng kéo (`PlaceSheetSummary` + `PlaceSheetDetails`) chỉ khác cách sắp xếp, không còn đoạn trùng lặp.
  - Bảng trái đưa Chỉ đường / Check-in lên ngay dưới tên, để 1024×768 không phải cuộn mới thấy.
  - Thực đơn lấy **1 lần / quán** (gom request trùng). Đổi bố cục hoặc React dev chạy effect hai lần không gọi lại.
- **Bảng trái** (`MapScreen.tsx`):
  - Mặc định hiện danh sách kết quả.
  - Chọn quán → thông tin quán ngay trong bảng, focus vào tên quán.
  - "← Danh sách" / × → về danh sách, **giữ bộ lọc + vị trí cuộn**, focus về thẻ đã mở.
  - Danh sách lọc theo vùng bản đồ, mà mở quán thì camera tự phóng tới quán. Vì vậy "Danh sách" **hoàn tác bước tự phóng đó**: về đúng camera trước khi mở quán, danh sách giống hệt.
    - Chỉ hoàn tác khi người dùng chưa tự kéo/zoom/xoay. Nhận biết qua sự kiện có `originalEvent`, cộng các nút zoom / la bàn trên dock.
    - Nếu người dùng đã tự di chuyển bản đồ thì giữ camera của họ.
- **Mở / thu bảng:**
  - **Một nút** ở mép trái bản đồ, có `aria-expanded` / `aria-controls` và giữ focus khi đổi trạng thái:
    - đang mở: mấu "‹" ("Thu gọn bảng danh sách");
    - đã thu: "Danh sách · N quán".
  - Bảng thu gọn vẫn nằm trong DOM (`inert`, rộng 0) nên giữ được cuộn và bộ lọc.
  - Bấm marker khi bảng đang thu → bảng tự mở với quán đó.
  - Bản đồ lỗi → bảng tự mở.
  - Không dùng lại nút chuyển của bước 3 trên tablet / máy tính, nên không có chuyện danh sách che hết bản đồ.
- **MapLibre khi khung bản đồ đổi cỡ** (`MapView.tsx`, `ResizeObserver`), áp dụng cho mở/thu bảng, đổi cỡ cửa sổ, xoay máy:
  - `map.resize()` ngay.
  - Nếu mép trái khung dịch chuyển (mở/thu bảng) thì bù `panBy` để nội dung bản đồ đứng yên trên màn hình.
  - Sau 250ms ổn định: nếu quán đang chọn bị che hoặc ra ngoài khung thì đưa vào lại (đã thấy thì giữ nguyên).
- **Phần đệm camera trên bảng trái** (`panelInsets`), đo thật:
  - dock bên phải;
  - mấu / nút bảng ở góc trên trái;
  - khung Hỏi AI nếu đang mở – tự chọn coi nó che bên phải hay phía dưới, tuỳ cách nào chừa lại nhiều bản đồ hơn.
- **Khung Hỏi AI** (chỉ mở ở màn bản đồ): từ 768px nằm sát đáy, bên trái dock (`md:right-[76px]`).
  - Tablet: rộng 360px, cao ≤ 560px, để không đè bảng trái 300px.
  - Máy tính: 400×640 như cũ.
- **BottomNav:** thanh nổi ẩn trên màn bản đồ từ 768px, vì điều hướng đã nằm trong bảng trái. Ẩn thêm bằng CSS `md:hidden` để bản vẽ từ server không nháy.
- **Không hydration mismatch:**
  - bố cục chỉ chọn sau khi đo media query ở trình duyệt (`null` lúc vẽ từ server, không đọc `window` trong render);
  - mỗi lúc chỉ có **một** bảng (bảng trái hoặc bảng kéo).
- Thông báo lỗi vị trí trên bảng trái nằm dưới nút bảng (`md:top-16`).
- **Chữ vi/en:** `map.panelLabel`, `collapsePanel`, `expandPanel`.

## Kiểm tra đã chạy (kết quả thật)

- `npm run lint` (frontend = `tsc --noEmit`) ✅.
- `node scripts/check-clean.mjs` ✅ (424 file).
- **Playwright `step4.cjs`** trên dev server thật (frontend 3100, API 4000, 8 quán public): **95/95 PASS, 0 FAIL** ở 768×1024, 1024×768, 1280×800, 1440×900 và lượt xoay điện thoại.
  - **Bố cục:**
    - bảng trái 300 / 360 / 400 / 400px, bản đồ chiếm phần còn lại;
    - không có bảng kéo, lớp danh sách, nút chuyển hay thanh điều hướng nổi;
    - không tràn ngang.
  - **Nút điều khiển:**
    - dock có Phóng to / Thu nhỏ / Vị trí / La bàn / Công cụ, đều trong màn hình;
    - menu công cụ có Góc nhìn, Mô hình 3D, Bản đồ tối, Ngôn ngữ, đều trong màn hình;
    - dock không chồng mấu bảng.
  - **Bộ lọc:** mở trong bảng, không tràn, "Xoá bộ lọc" bấm được.
  - **Chọn quán:**
    - thông tin trong bảng, focus vào tên, có Chỉ đường;
    - đúng marker được đánh dấu, nằm trong vùng thấy được (không dưới bảng / dock / mấu);
    - thực đơn gọi API **1 lần**.
  - **Trở lại danh sách:**
    - camera về đúng chỗ trước khi mở quán (ví dụ `108.23605,16.07173,z12.23` giữ nguyên);
    - vị trí cuộn 120 → 120 (768, 1280); ở 1024 và 1440, 8 quán vừa khung nên không cuộn;
    - focus về thẻ đã mở.
  - **Chat mở + chọn quán khác:**
    - chat không đè bảng trái và dock (768: chat 332–692, bảng 0–300, dock 704–752);
    - marker không bị chat / dock / mấu che.
  - **Thu bảng:**
    - bản đồ rộng hết màn, nút thành "Danh sách · 8 quán", focus giữ ở nút;
    - marker đứng yên, lệch tối đa 2px (không bù thì lệch ~180px).
  - **Mở lại bảng:** quán vẫn hiện trong bảng, marker trong vùng thấy được.
  - **Bảng thu + bấm marker:** bảng tự mở đúng quán.
  - **Đổi cỡ / xoay:** mỗi kích thước được xoay ngang↔dọc, rồi 390×844, rồi về kích thước gốc.
    - Luôn đúng **1 bảng**; quán đang chọn và từ khoá giữ nguyên.
    - Marker trong vùng thấy được (trừ lúc ở điện thoại, khi đó thẻ quán ở bảng kéo).
    - Cả lượt chỉ **1** request danh sách quán.
    - Không lỗi trang / hydration.
  - **Điện thoại 390×844 → 844×390 → 390×844:** sang bảng trái (bỏ hàng logo, vẫn thấy thẻ quán), giữ bộ lọc, rồi về bảng kéo.
  - Ghi chú: trình duyệt test dựng hình bằng phần mềm (swiftshader) báo đổi cỡ trễ 0,4–1s. Lần đầu bài test đo ở 1,5s nên bắt trượt 2 trường hợp; tăng lên 3s thì đạt. Lần chạy riêng cho thấy marker được đưa về đúng chỗ.
- **EN + bản đồ tối 1280:** "Collapse list panel", "List · 8 places", không lỗi.
- **Hồi quy điện thoại và bước trước:**
  - bước 1 (`step1.cjs`): số đo các nấc, marker thấy được ở thu gọn / xem nhanh, không lỗi;
  - bước 2 (`step2.cjs`): 87/87;
  - bước 3 (`step3.cjs`): 46/46;
  - bước 3 bổ sung: desktop khi bản đồ lỗi, EN + tối ở 390 / 320 – đạt.
  - Bài bước 2 phải sửa bộ chọn: nút thu/mở bảng mới cũng có `aria-controls`. Chỉ sửa script, không sửa app.
- `next build` **chưa chạy** vì dev server đang dùng chung thư mục `.next`.

## Còn lại / lưu ý

- Thu/mở bảng chuyển ngay, không có hiệu ứng trượt. Có hiệu ứng thì MapLibre phải đổi cỡ liên tục, nên tôi chọn cách ổn định.
- Chọn quán trong khung Hỏi AI vẫn chưa chạy tự động: cần phản hồi thật từ dịch vụ AI. Phần đệm camera khi chat mở đã được kiểm bằng cách chọn quán từ danh sách lúc chat đang mở.
- Dừng ở bước 4. Chưa commit / push.
