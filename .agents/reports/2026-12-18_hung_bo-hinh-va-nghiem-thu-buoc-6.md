# Bước 6: chuẩn hoá bộ hình món / cửa hàng / địa danh + nghiệm thu cuối đợt giao diện (tổng hợp 6 bước)

- **Ngày:** 2026-12-18
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – cả 6 bước đều nằm trong working tree, xếp chồng lên `ee92dc0`)

## Phần A – Bước 6: bộ hình

### A1. Kiểm kê asset

Quét mọi đường dẫn `/icons/…`, `/landmarks/…`, `/illustrations/…` trong `frontend/src`, `backend/src` và `data/` rồi so với `frontend/public`:

| | Số lượng |
|---|---|
| Đường dẫn được tham chiếu | 41 |
| File thực có (trừ README) | 41 |
| **File thiếu / đường dẫn lỗi** | **0** |
| **File không ai tham chiếu** | **0** |

Phép kiểm tra trên trình duyệt cũng không gặp yêu cầu ảnh nào bị 4xx/5xx.

**Dữ liệu thật qua `/api/landmarks`** (chỉ đọc): 9 cột mốc, `image_url` khớp `data/seed/landmarks.json`. `cau-thuan-phuoc` có `image_url = null` (chỉ có GLB).

**Hiện trạng từng bộ hình:**

- **Món ăn – hai phong cách lẫn nhau:**
  - 11 PNG (bánh bèo, bánh canh, bánh mì, bánh tráng cuốn, cao lầu, cơm gà, flan, kem, mít trộn, phở, xôi): render 3D, đế sứ trắng hình ghim, sáng từ trên-trái, bóng sang phải-dưới. Mỗi file ~100 KB, vượt mức 80 KB của đặc tả.
  - 8 SVG + `default.svg`: **prototype** vector phẳng, mỗi món một đĩa tô màu riêng.
- **Cửa hàng:** 3 SVG prototype, cùng bộ khối isometric.
- **Địa danh:** 8 SVG prototype, đồng nhất với nhau.
  - Từ `ee92dc0`, bản đồ **không vẽ** các ảnh này; chỉ hiện huy hiệu emoji / huy hiệu cầu.
  - 3 file (`cau-rong.svg`, `cau-song-han.svg`, `linh-ung.svg`) thuộc cột mốc đã có GLB.
- **Minh hoạ:** 6 SVG prototype (check-in, lỗi, định vị…), không đổi ở bước này.
- **Hình prototype:** toàn bộ `.svg` trong `icons/dishes`, `icons/places`, `landmarks`, `illustrations`. Đã ghi trong README từng thư mục.

### A2. Công cụ tạo ảnh

Môi trường làm việc **không có công cụ tạo ảnh**. Vì vậy theo mục 3 của yêu cầu:

- Không tạo ảnh mới.
- Chỉ chỉnh bộ SVG prototype cho nhất quán hơn và tối ưu bộ PNG có sẵn.
- **Đây chưa phải bộ ảnh cuối.**

### A3. Đã làm

1. **Đế đĩa của 8 SVG món + `default.svg`:**
   - Đổi 4 lớp đế (thành sáng, thành tối, mặt trên, vành trong) sang **một tông sứ trắng kem chung**, khớp bộ PNG.
   - Góc nhìn, vị trí bóng (lệch phải-dưới) và khung 256 không đổi. Món vẫn nhận diện bằng hình món và màu viền marker.
   - Vẫn là nét vẽ **phẳng**. So với PNG render 3D vẫn khác kỹ thuật vẽ → cần nhóm thiết kế render lại 8 món theo bộ PNG.
   - Ảnh so sánh: `C:\Users\Surface\AppData\Local\Temp\claude\s\978782243190\scratchpad\s6\svg-dishes.png` (trước) và `C:\Users\Surface\AppData\Local\Temp\claude\s\978782243190\scratchpad\s6\dishes-all-after.png` (sau, cả 20 hình).
2. **Nén 11 PNG món:**
   - Lượng tử hoá bảng màu bằng `sharp` (256 màu, dither 0.6, nén mức 9).
   - Tổng dung lượng **1 084 732 → 255 340 byte (−76%)**, ~22 KB/file.
   - Giữ 256×256, nền trong suốt, **giữ nguyên tên và đường dẫn**.
   - So sánh phóng to trước/sau không thấy khác biệt.
3. **Địa danh chưa có GLB dùng ảnh isometric** (`MapView.tsx` – `landmarkElement`, `globals.css`):
   - Áp dụng cho cầu Trần Thị Lý, chợ Hàn, trung tâm Hải Châu, biển Mỹ Khê, Ngũ Hành Sơn.
   - Ảnh nằm trong khung **cố định** (`icon_size × 0.8`). Huy hiệu emoji ở đáy khung làm dự phòng; ảnh tải xong thay tại chỗ → nhãn không xê dịch.
   - Ảnh lỗi → giữ emoji. Nhãn tên giữ nguyên.
   - Không dùng CSS filter (đã kiểm `filter: none`).
4. **Địa danh có GLB:** giữ huy hiệu làm hình thay thế. Mô hình tải xong → ẩn huy hiệu, chỉ còn nhãn (`data-has3d`).
   - Đã kiểm khi bật 3D: Cầu Rồng và Cầu sông Hàn chỉ còn nhãn + mô hình.
   - Không địa danh nào hiện đồng thời cả mô hình và hình thay thế.
5. **Nhãn địa danh ở bản tối:** trước đây là viên thuốc trắng (sót ở bước 5), nay nền tối, chữ `#bcc3cf`.
6. **Tải ảnh theo nhu cầu** (`sprite-image.tsx`, dùng cho ô ảnh quán, icon món, minh hoạ):
   - Chỉ bắt đầu tải khi ô sắp vào màn hình (IntersectionObserver, lề 300px).
   - Có `decoding="async"`.
   - Khung do nơi dùng cố định → đổi emoji → ảnh không xô bố cục.
   - Marker trên bản đồ vẫn tải trước mỗi file một lần (dùng chung cache).
7. **README** `icons/dishes`, `landmarks` và chú thích `dish-icons.ts`: cập nhật đúng hiện trạng (hai bộ chưa đồng nhất, cách hiển thị địa danh, lệch GLB).

### A4. Đường dẫn và dữ liệu

- Không đổi tên / định dạng file nào → **không phải sửa tham chiếu**, URL `image_url` trong bảng `landmarks` vẫn đúng.
- **Không chạy migrate / seed / cập nhật DB chung.**
- Nếu sau này đổi `*.svg → *.png` cho địa danh: phải sửa `image_url` trong `data/seed/landmarks.json` và chạy `npm run db:seed` trên DB phù hợp. Việc này **chưa làm**.

### A5. Ảnh thật của quán

- Dữ liệu hiện có **8 quán, 0 quán có `cover_photo`** → mọi thẻ hiện hình minh hoạ loại món kèm nhãn "Hình minh họa".
- Không thêm ảnh AI hay ảnh Google Maps cho quán.

### A6. Mô hình GLB – ghi nhận, KHÔNG sửa

Không đổi toạ độ, tỉ lệ, góc xoay. Ảnh chụp ở zoom 15–16, bật lớp 3D:

- **`cau-thuan-phuoc.glb`:** đoạn dẫn phía Tây chạy thẳng ra mặt nước, vượt khỏi bờ ~300 px ở zoom 15.3. Đường dẫn thật (Như Nguyệt) rẽ về phía Nam. README đã ghi lỗi này từ trước.
  - Đề xuất: sửa mô hình (uốn đoạn dẫn), **không** dịch toạ độ.
  - Bằng chứng: `C:\Users\Surface\AppData\Local\Temp\claude\s\978782243190\scratchpad\s6\glb-thuan-phuoc.png`.
- **`linh-ung-son-tra.glb`:** gò địa hình riêng nổi trên nền bản đồ phẳng, đúng vị trí sườn Nam Sơn Trà, nhưng hình gò không khớp đường đồng mức.
  - Đề xuất: làm mỏng / bỏ phần địa hình khi có lớp địa hình chung.
  - Bằng chứng: `C:\Users\Surface\AppData\Local\Temp\claude\s\978782243190\scratchpad\s6\glb-linh-ung.png`.
- **`cau-rong.glb`, `cau-song-han.glb`:** nằm trùng đường cầu trên bản đồ nền ở zoom 14.2.

### A7. Lỗi tìm ra trong nghiệm thu cuối (đã sửa)

- **Menu công cụ bị che ở 320/390px:** mục "Ngôn ngữ (VI/EN)" bị nút Bản đồ/Danh sách (z-25) đè, không bấm được. Lỗi có từ bước 3–4; bài kiểm tra cũ chỉ đo khung, không thử bấm.
  - Sửa: dock nổi lên `z-[26]` khi menu đang mở (`MapDock.tsx`).
  - Bài kiểm tra mới thử `elementFromPoint` cho mọi mục menu.

## Phần B – Nghiệm thu cuối đợt (đã chạy thật)

Dev server cổng 3100 + API 4000 dùng dữ liệu thật trong DB (chỉ đọc). Playwright Chromium (swiftshader).

### B1. Lệnh

| Lệnh | Kết quả |
|---|---|
| `npm run lint` (= `tsc --noEmit` cho frontend + backend) | OK |
| `next build` (frontend; `NEXT_DIST_DIR=.next-build` để không đụng dev server) | **OK** – 26 route, `/[locale]` 508 kB First Load |
| `npm run check:clean` | OK – 426 file, không rác |

Build tự sửa `tsconfig.json` và `next-env.d.ts` (thêm `.next-build`); đã hoàn tác cả hai và xoá thư mục build tạm.

### B2. Chức năng

Kích thước kiểm tra:
- **Điện thoại:** 320×640, 390×844.
- **Tablet:** 768×1024, cùng 1024×768 ở bài step4.
- **Máy tính:** 1280×800, 1440×900.

| Nhóm chức năng | Bài kiểm tra | Kết quả |
|---|---|---|
| Thẻ quán thu gọn, bảng kéo 3 nấc, menu | step1 (390) | chạy hết, không lỗi JS |
| Tìm kiếm + toàn bộ bộ lọc (bữa, món, giá, khu vực, đặc điểm, chip, số đếm) | step2 | 87/87 PASS |
| Bản đồ ↔ danh sách, giữ lọc / quán / camera / cuộn, từ chối GPS, bản đồ lỗi + Thử lại, 4 trạng thái danh sách | step3 + s3extra | 46/46 + 3/3 PASS |
| Bảng trái tablet / máy tính, thu/mở, xoay màn | step4 + s4en | 95/95 + 1/1 PASS |
| Sáng/tối, tương phản AA, focus bàn phím, chat chưa đăng nhập + lỗi, thiếu thông tin | step5 (4 cỡ × 2 theme) | 0 FAIL – điện thoại (390, 320 × sáng/tối) đạt hết trong lượt 1; lượt 1 dừng ở 1280 tối vì danh sách tải lỗi tạm thời (nút Xoá bộ lọc bị vô hiệu), chạy lại 1280 + 1440 × sáng/tối: 89/89 PASS |
| Ảnh địa danh / GLB không trùng / không filter / không asset lỗi | s6lm | 13/13 PASS |
| Chọn quán từ AI, liên kết Chỉ đường / Check-in / Chi tiết, menu bấm được, phẳng ↔ nghiêng, lớp 3D, tối, từ chối vị trí, VI ↔ EN, mở trang chi tiết / lộ trình / check-in / feedback | final (320, 390, 768, 1280) | **64/64 PASS** |

### B3. Ảnh chụp

Ảnh chụp thực tế nằm trên máy, **không đưa vào git**:

- `C:\Users\Surface\AppData\Local\Temp\claude\s\978782243190\scratchpad\s6\final\` – mỗi kích thước: bản đồ, AI trả lời, AI chọn quán, menu công cụ, nghiêng, tối, từ chối GPS, tiếng Anh, chi tiết / lộ trình / check-in / feedback.
- `…\scratchpad\s5\` – sáng/tối từng trạng thái.
- `…\scratchpad\s6\` – bộ hình, địa danh, GLB.

### B4. KHÔNG kết luận

- **Mô hình AI:** chọn quán từ AI dùng **phản hồi `/api/assistant/chat` giả lập** (đúng định dạng backend). Đây là kiểm tra giao diện, không phải kiểm tra mô hình hay dịch vụ AI.
- **GPS thực địa:** chỉ kiểm khi **bị từ chối quyền** (thông báo + bản đồ vẫn dùng được). Chưa kiểm định vị thật, check-in trong bán kính 50 m, hay chỉ đường thật.
- **Database:** chỉ đọc qua API, không kiểm ghi (check-in, feedback cần đăng nhập + check-in thật). Trang feedback chỉ kiểm mở được.
  - Theo thiết kế, liên kết feedback nằm ở màn check-in thành công và Lịch sử, không ở trang chi tiết.
- Không đo hiệu năng trên thiết bị thật; Playwright chạy WebGL phần mềm.

## Phần C – Tổng hợp 6 bước

| Bước | Nội dung | Báo cáo |
|---|---|---|
| 0 | Bố cục khám phá responsive (nền) | [2026-12-17](2026-12-17_hung_bo-cuc-kham-pha-responsive.md) |
| 1 | Thẻ quán thu gọn, bảng kéo 3 nấc | [bước 1](2026-12-18_hung_the-quan-thu-gon-buoc-1.md) |
| 2 | Tìm kiếm + bộ lọc có số đếm | [bước 2](2026-12-18_hung_tim-kiem-bo-loc-buoc-2.md) |
| 3 | Bản đồ ↔ danh sách trên điện thoại | [bước 3](2026-12-18_hung_ban-do-danh-sach-buoc-3.md) |
| 4 | Bảng trái tablet / máy tính | [bước 4](2026-12-18_hung_bang-trai-tablet-desktop-buoc-4.md) |
| 5 | Sáng/tối đồng bộ | [bước 5](2026-12-18_hung_sang-toi-ban-do-buoc-5.md) |
| 6 | Bộ hình + nghiệm thu cuối | (báo cáo này) |

### File thay đổi trong cả đợt (so với `ee92dc0`)

- **Mới:**
  - `frontend/src/components/map/` – `MobileSheet.tsx`, `PlaceList.tsx`, `PlaceQuickView.tsx`, `SearchControls.tsx`, `ViewToggle.tsx`, `explore-memory.ts`.
  - `frontend/src/lib/use-media-query.ts`.
  - `backend/test/search-facets.test.cjs`.
  - 7 báo cáo trong `.agents/reports/`.
- **Xoá:** `frontend/src/components/map/MapTopBar.tsx`, `PlaceSheet.tsx`.
- **Sửa code:**
  - `frontend/src/components/map/` – `MapScreen.tsx`, `MapView.tsx`, `MapDock.tsx`, `trees.ts`, `dish-icons.ts`.
  - `frontend/src/components/` – `assistant/AssistantChatWidget.tsx`, `assistant/LocaviaChat.tsx`, `layout/BottomNav.tsx`, `place/PlaceDetailScreen.tsx`, `place/place-bits.tsx`, `ui/button.tsx`, `ui/sprite-image.tsx`.
  - `frontend/src/app/globals.css`.
  - `frontend/messages/vi.json`, `en.json`.
  - `shared/src/search.ts`.
  - `.agents/STATUS.md`.
- **Sửa asset:**
  - `frontend/public/icons/dishes/` – 11 `.png` (nén), 9 `.svg` (đế đĩa), `README.md`.
  - `frontend/public/landmarks/README.md`.

### Vấn đề còn lại

1. **Bộ hình món chưa đồng nhất kỹ thuật vẽ:** 8 SVG phẳng và 11 PNG render 3D. Cần nhóm thiết kế render 8 món + `default` (cùng câu lệnh mẫu với bộ PNG), giữ tên file và đổi đuôi trong `dish-icons.ts`.
2. **Cửa hàng, địa danh, minh hoạ vẫn là SVG prototype** (đồng nhất với nhau nhưng chưa phải bản cuối).
3. **GLB:** cầu Thuận Phước lệch đoạn dẫn phía Tây; gò địa hình Linh Ứng (mục A6).
4. **Khớp từ khoá:** "phô mai" khớp món Phở (ghi nhận từ bước 2, chưa sửa).
5. **Cảnh báo hydration** lệch `useId` ở MapDock: gặp 1 lần ở bước 5 (390, tối), chưa tái hiện được.
6. **Bản sáng trong `map-chrome` đậm hơn** (cam `#bd431a`, chữ phụ `#715f47`) để đạt AA (bước 5); các trang khác giữ màu cũ.
7. **Chưa kiểm** AI thật, GPS thực địa, ghi DB (mục B4).
