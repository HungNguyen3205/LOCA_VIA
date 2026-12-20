# Bước 2: thanh tìm kiếm và bộ lọc gọn hơn, có số quán từ dữ liệu thật

- **Ngày:** 2026-12-18
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – xếp chồng lên [bước 1](2026-12-18_hung_the-quan-thu-gon-buoc-1.md) và [bố cục khám phá responsive](2026-12-17_hung_bo-cuc-kham-pha-responsive.md), cả hai cũng chưa commit)

## Mục tiêu

Bước 2/6: khu vực tìm kiếm gọn, có nhóm nhanh Ăn no – Ăn vặt – Đồ uống, chip món ưu tiên món đang có quán và hiện số quán. Số quán đếm bằng đúng luật lọc hiện có. Kết quả lọc **không đổi**.

Ghi chú: `MapTopBar.tsx` đã được thay ở lần trước bằng `SearchControls.tsx` (`SearchRow` / chip / `FilterPanel`). Bước này sửa tiếp trên file đó.

## Đã làm

- **`shared/src/search.ts`** – thêm `facetCounts(places, filter, facet, values)`:
  - Đếm số quán cho từng giá trị của nhóm `dish` hoặc `mealCategory`.
  - Giữ mọi điều kiện khác, chỉ thay điều kiện của nhóm đang đếm.
  - Gọi lại đúng `matchesFilter`, không có logic đếm riêng → số cạnh chip = số kết quả khi bấm chip đó.
  - `matchesFilter` **không sửa**.
- **`MapScreen.tsx`:**
  - Danh sách món (`dishKeys`) lấy từ danh sách quán API trả về: món chính của quán + món trong danh mục `DISHES` có khớp thực đơn. Chỉ giữ món có ≥ 1 quán, xếp theo số quán giảm dần. Không lấy từ seed, không có số cố định.
  - `dishCounts` / `mealCounts` tính bằng `facetCounts` với mọi điều kiện đang bật (ô tìm dùng `useDeferredValue` để không giật khi gõ).
  - Dữ liệu tải lại (đổi chế độ gợi ý địa phương, bấm thử lại) → danh sách món và số đếm tự cập nhật.
- **`SearchControls.tsx`:**
  - `DishChips` → **`QuickFilters`**, vẫn **một hàng** cuộn ngang dưới ô tìm, không thêm hàng che bản đồ. Thứ tự trong hàng:
    1. món đang chọn (ghim đầu hàng);
    2. Ăn no · Ăn vặt · Đồ uống (dùng `mealCategory` có sẵn);
    3. vạch ngăn, rồi các món còn quán.
  - Số quán hiện cạnh tên (nhãn truy cập: "Mì Quảng – 2 quán").
  - Bỏ chip "Tất cả" vì không rõ nó xoá món hay loại quán. Chip đang chọn có dấu × để bỏ; nút "Xoá bộ lọc" vẫn có trong bảng lọc và trong danh sách khi không có kết quả.
  - Món đang chọn về 0 quán vì điều kiện khác → vẫn ở đầu hàng, vẫn đang chọn, hiện "0", bấm để bỏ. **Không tự đổi lựa chọn.**
  - Món không có quán (hoặc về 0 mà không được chọn) không chiếm chỗ ở hàng chip.
  - Chọn / bỏ chọn → hàng cuộn về đầu để thấy chip đang chọn.
  - **Đang tải:** chip loại quán không có số, phần món là 3 khung xám. **Lỗi API:** không có số, danh sách báo lỗi + "Thử lại" như cũ. Không bao giờ hiện 0 trong lúc tải, không thay lỗi bằng dữ liệu demo.
  - **`FilterPanel`:**
    - Thứ tự: Chế độ gợi ý (gợi ý địa phương) → Giá → Khu vực & đặc điểm → **Lọc theo món** (đầy đủ, kèm số). Món về 0 hiện mờ, không bấm được, trừ món đang chọn.
    - Loại quán chuyển ra hàng nhanh nên không còn trong bảng; số trên nút bộ lọc chỉ đếm giá / khu vực / đặc điểm / chế độ gợi ý.
    - Chân bảng (Xoá bộ lọc / Xong) **dính đáy**, luôn bấm được.
- **Điện thoại:** khi bảng lọc mở, thanh trên nổi trên bảng kéo danh sách (`z-[35]`, vẫn dưới thanh điều hướng). Bảng lọc giới hạn `calc(100dvh − 240px)`.
  - Trước đây ở 320×640 bảng kéo che mất nút "Xoá bộ lọc".
- **Chữ vi/en:**
  - thêm `map.removeFilter`, `map.modeFilter`;
  - `map.results` tiếng Anh dùng số ít/số nhiều ("1 place / 2 places").
- **Test mới `backend/test/search-facets.test.cjs`** (6 test, dữ liệu giả chỉ trong test, gắn nhãn `[Fixture]`):
  - số đếm = số kết quả `matchesFilter`;
  - bỏ riêng điều kiện đang đếm;
  - kết hợp loại quán + món + giá + quận (quận không dấu);
  - quán chưa có giá không được đếm khi lọc giá;
  - tìm không dấu;
  - số đếm đổi theo dữ liệu.

Giữ nguyên: API, đăng nhập, check-in GPS, góp ý, kiểm duyệt, liên kết AI ↔ bản đồ (AI vẫn gỡ bộ lọc nếu đang che quán được chọn), bỏ chọn quán khi quán không còn khớp lọc, mọi chức năng bản đồ.

## Kiểm tra đã chạy (kết quả thật)

- `npm run lint` (frontend = `tsc --noEmit`) ✅.
  - ESLint chưa có cấu hình trong frontend nên chưa chạy.
- `npm run build` của shared ✅.
- `node --test test/search-facets.test.cjs` (backend) ✅ 6/6.
  - Bộ test backend đầy đủ (`npm test`) **chưa chạy** (có test tích hợp cần DB).
- `node scripts/check-clean.mjs` ✅ (420 file).
- Playwright trên dev server thật (frontend 3100, API 4000, dữ liệu public hiện có: 8 quán):
  - **87/87 PASS** ở 390×844, 320×640, 1440×900.
  - Sau khi sửa chữ tiếng Anh, chạy lại riêng 1440×900: 31/31 PASS.
  - Số kỳ vọng tính bằng `facetCounts` trên chính phản hồi API rồi so với giao diện. Đã kiểm:
    - ban đầu: số chip món / loại quán / tổng khớp;
    - 12 món không có quán không chiếm chỗ;
    - tìm "mi quang" (không dấu) → 2 quán, số chip cập nhật;
    - Ăn no + Mì Quảng + 30–60k + Sơn Trà → 1 quán, số khớp;
    - lọc dưới 30k → không marker nào của 4 quán chưa có giá;
    - Chè rồi Ăn no → Chè 0, vẫn đang chọn và ở đầu hàng; danh sách báo "không có quán khớp"; bấm Chè để bỏ, Ăn no vẫn giữ;
    - bảng lọc đủ 11 món có quán, món 0 hiện mờ;
    - Xoá bộ lọc → về số ban đầu;
    - `/en`: nhãn và số tiếng Anh;
    - không lỗi trang, không tràn ngang, thanh trên điện thoại cao 106px (vẫn 2 hàng);
    - nút "Xoá bộ lọc" bấm được ở cả 3 kích thước khi bảng lọc mở.
  - Trạng thái tải: chặn request **trong trình duyệt**, không đụng DB:
    - **đang tải:** chip không số, trạng thái "Đang tải…", không có "0 quán";
    - **lỗi 500:** báo lỗi máy chủ, chip không số, 0 marker (không có demo);
    - **dữ liệu đổi** (bỏ 2 quán Mì Quảng khỏi phản hồi): chip Mì Quảng biến mất, số Ăn no cập nhật.
- Ảnh chụp ở 320 sáng, 390 tối, 1440: ổn. Ảnh lưu ở scratchpad, không đưa vào repo.

## Phát hiện – chưa sửa (ngoài phạm vi "giữ nguyên kết quả lọc")

Luật khớp món theo thực đơn trong `matchesFilter` bỏ dấu trước khi so → **"Rau câu phô mai" khớp món "Phở"** ("phô" và "phở" đều thành "pho"). Vì vậy:
- chip Phở hiện "1 quán" là Chè Liên;
- "Kem dừa" (khoá `kem`) cũng khớp "Kem flan".

Số đếm phản ánh đúng luật hiện có. Muốn sửa thì phải đổi luật lọc (ví dụ so khớp có dấu cho tên món trong thực đơn). Việc này làm kết quả lọc thay đổi nên cần quyết định riêng.

## Việc tiếp theo

- Dừng ở bước 2, chờ yêu cầu bước 3.
- Chưa commit / push.
