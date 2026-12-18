# Bước 5: đồng bộ sáng / tối cho màn bản đồ và các lớp mở trên đó

- **Ngày:** 2026-12-18
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – xếp chồng lên các bước [4](2026-12-18_hung_bang-trai-tablet-desktop-buoc-4.md), [3](2026-12-18_hung_ban-do-danh-sach-buoc-3.md), [2](2026-12-18_hung_tim-kiem-bo-loc-buoc-2.md), [1](2026-12-18_hung_the-quan-thu-gon-buoc-1.md) và [bố cục responsive](2026-12-17_hung_bo-cuc-kham-pha-responsive.md), đều chưa commit)

## Mục tiêu

Bước 5/6: mọi lớp giao diện trên màn bản đồ đổi sáng / tối cùng bản đồ. Gồm tìm kiếm, bảng lọc, dock, điều hướng, bảng kéo, bảng trái, danh sách, chat AI, trạng thái tải / lỗi / trống.

Yêu cầu kèm theo:
- Không thêm nguồn trạng thái theme mới.
- Không đảo màu ảnh hay GLB.
- Đổi theme không làm mất trạng thái.
- Các trang khác giữ nguyên.

## Cơ chế (giữ nguyên, chỉ dùng lại)

- **Nguồn trạng thái duy nhất:** `mapTheme` trong `MapScreen`.
  - Lưu ở `localStorage['locavia:map-theme']`. Chưa chọn thì theo `prefers-color-scheme`.
  - Gắn `data-map-theme` lên `<html>` khi đang ở màn bản đồ, gỡ khi rời màn.
- **Cách đổi màu:** khối có class `map-chrome` ghi đè token màu tại chỗ, nên các class `bg-card`, `text-ink`, `text-muted`… tự đổi theo.
- **Portal:**
  - Selector bắt đầu từ `<html>` (`html[data-map-theme='dark'] .map-chrome`). Vì vậy phần tử nằm ngoài cây DOM của `MapScreen` vẫn đổi màu, miễn là khối gốc có class `map-chrome`.
  - Khung chat AI (`AssistantChatWidget`, render ở layout, ngoài MapScreen) nay đã gắn `map-chrome`.
  - Vaul Drawer hiện **không** được dùng trên màn bản đồ; chỉ còn ở khu quản trị data-studio, nằm ngoài phạm vi bước này. Nếu sau này dùng Drawer trên bản đồ, chỉ cần thêm `className="map-chrome …"` vào `Drawer.Content`.
- **Đổi theme không tải lại:**
  - MapView đổi style bằng `applyLocaviaTheme` / `applyLocaviaTrees` trên map đang chạy.
  - Không đổi `key`, không gọi lại API.

## Đã làm

### 1. Token (`globals.css`)

Có ghi chú vai trò cho từng token: nền, chữ, chữ phụ, viền, bóng, focus, hover, disabled.

| Token | Sáng (trong map-chrome) | Tối | Dùng cho |
|---|---|---|---|
| `muted` | `#715f47` (gốc `#8a7a63` chỉ đạt 3.4–4.2:1) | `#bcc3cf` | chữ phụ |
| `primary` | `#bd431a` | `#ffa984` | chữ / biểu tượng cam, viên thuốc mục chọn |
| `primary-strong` (mới) | `#bd431a` | `#c2461c` | nền cam dưới chữ trắng (nút chính, chip bật, bong bóng chat) |
| `primary-soft` | `#fff0e9` | cam 18% | nền mục đang chọn |
| `sky` | `#0369a1` | `#4cc3f5` | chữ xanh ("Đã xác minh") |
| `cream-deep` | (giữ) | `#444c5c` | hover của nút `soft` (trước đây bản tối hover ra vàng sáng) |
| `sun-soft` | (giữ) | vàng 18% | |
| `focus` (mới) | `#bd431a` | `#ff9a72` | viền focus bàn phím |
| `shadow` (mới) | nâu 30% | đen 55% | bóng bảng kéo |
| `on-sun` (mới) | `#2b2118` | (cố định) | chữ trên nhãn vàng "Demo" |
| `grape-strong` / `sky-strong` / `berry-strong` (mới) | `#7c3aed` / `#0369a1` / `#db2777` | (cố định) | nền đậm dưới chữ trắng, không bị làm sáng ở bản tối |

- **Phạm vi ghi đè bản sáng:**
  - Các giá trị sáng ở trên chỉ ghi đè trong `.map-chrome`. Các trang khác vẫn dùng token gốc.
  - `primary-strong` toàn cục = `var(--color-primary)`. Vì vậy `Button variant="primary"` (đổi sang `bg-primary-strong`) ở các trang khác vẫn đúng màu cũ.
- **Focus bàn phím:**
  - Thêm `@layer base`: `.map-chrome :focus-visible` có viền 2px màu `focus`.
  - Nút nào đã có vòng focus riêng (ví dụ `Button`) thì vẫn giữ kiểu của nút đó.
  - Ô tìm kiếm có vòng `focus-within` trên khung, màu `focus`.
- **`.dish-tint` (mới):** nền ô ảnh / hình minh hoạ theo màu món.
  - Bản sáng: dùng màu pastel của món.
  - Bản tối: trộn màu món 28% với nền thẻ.
  - Chỉ đổi **nền**. Ảnh, hình minh hoạ và GLB không dùng CSS filter (đã kiểm `filter: none`).
- **Bóng nổi:** `.map-chrome.shadow-float` (phần tử vừa là map-chrome vừa có bóng, như nút Bản đồ/Danh sách và nút thu/mở bảng) cũng nhận bóng tối.

### 2. Component

- `AssistantChatWidget.tsx`: khung chat có `map-chrome`.
- `LocaviaChat.tsx`:
  - Avatar, nút gửi, bong bóng người dùng và nút "Đăng nhập" chuyển sang `*-strong`.
  - Chấm trạng thái dùng `ring-card`.
  - Giờ tin nhắn bỏ `/80`; trước đây chỉ đạt 2.9:1.
- `MapDock.tsx`: nút đang bật dùng `bg-sky-strong` / `bg-primary-strong`.
- `SearchControls.tsx`: chip đang bật, số đếm bộ lọc, vòng focus ô tìm kiếm.
- `MapScreen.tsx`:
  - Logo dùng `bg-primary-strong`.
  - Thông báo lỗi vị trí đổi từ nền đen cố định sang `map-chrome bg-card text-ink`.
  - Màn "không tải được bản đồ" có `map-chrome`.
- `MobileSheet.tsx`: bóng dùng `var(--color-shadow)`.
- `PlaceList.tsx`, `PlaceQuickView.tsx`: ô ảnh dùng `dish-tint`; nhãn Demo dùng `text-on-sun`.
- `place-bits.tsx`: nhãn "Hình minh họa" dùng `bg-card/90` (trước là trắng cố định, chữ xám trên nền trắng ở bản tối).
- `BottomNav.tsx`: huy hiệu lấp lánh dùng `*-strong`.
- `ui/button.tsx`: `primary` dùng `bg-primary-strong`; ngoài màn bản đồ màu không đổi.

## Kiểm tra (đã chạy thật)

- **`step5.cjs`** (Playwright, dev server 3100, dữ liệu thật):
  - Chạy 390×844, 320×640, 1280×800, 1440×900 × sáng / tối: **178/178 PASS**.
  - Điện thoại 89/89 và máy tính 89/89 chạy ở 2 lượt riêng, sau lần chỉnh token cuối.
- **Đo tương phản tự động.** Quét mọi khối chữ đang hiện trong `map-chrome`. Màu lấy qua canvas, chồng các lớp nền trong suốt; gặp gradient thì lấy điểm kém nhất. Ngưỡng AA: 4.5:1, chữ lớn 3:1. Đã quét:
  - màn bản đồ;
  - danh sách;
  - bảng lọc đang mở, có chip món đang bật (chữ trắng trên màu món);
  - thẻ quán thiếu thông tin;
  - quán đang chọn;
  - sau khi đổi theme;
  - chat chưa đăng nhập;
  - chat có lỗi;
  - thông báo lỗi vị trí;
  - lỗi tải danh sách + nút Thử lại;
  - trạng thái trống.
- **Quán thiếu thông tin:** dùng quán thật "Bánh tráng cuốn thịt heo Trần" (không ảnh, không giờ, không giá). Hiện "Chưa có thông tin" và "Hình minh họa". Ô ảnh không có filter.
- **Đổi theme khi đang chọn quán** (qua menu dock "Bản đồ tối"):
  - `<html>` và localStorage đổi, token đổi.
  - Số lần gọi `/api/places` không tăng.
  - Giữ quán chọn, camera (tâm / zoom / hướng / nghiêng khớp tới 6 chữ số) và trạng thái bảng (bảng trái mở; bảng kéo `place/peek`).
- **Focus bàn phím:** Tab 35 lần, mọi phần tử nhận focus trong map-chrome đều có viền hoặc vòng focus.
- **Chat:**
  - Chưa đăng nhập: có lời mời đăng nhập.
  - Gửi tin khi chưa đăng nhập ra lỗi 401 "cần đăng nhập".
  - Chặn `/api/assistant/**` ra lỗi "Không kết nối được".
- **Rời màn bản đồ** sang `/places/{id}`: đã gỡ `data-map-theme`, token `card` = `#ffffff`, trang giữ thiết kế sáng.
- **Theo hệ thống:** chưa lưu lựa chọn + hệ thống tối thì bản đồ mở tối.
- **Kiểm tra khác:**
  - `tsc --noEmit` (frontend) OK.
  - `node scripts/check-clean.mjs` OK.
- **Trang ngoài bản đồ** (`/vi/login`, dù đã lưu theme tối): không có `data-map-theme`, nút chính vẫn `#e8572a`, `muted` vẫn `#8a7a63`.
- **Hồi quy** bước 1–4: xem mục "Hồi quy" bên dưới.

### Lần chạy đầu tìm ra (đã sửa)

- **Bản sáng:**
  - `muted` gốc chỉ đạt 3.4–4.2:1.
  - Chữ cam trên nền cam nhạt chỉ 2.9:1.
  - Chữ trắng trên cam `#e8572a` chỉ 3.6:1 ("Chỉ đường", nút đăng nhập, bong bóng chat).
  - "Đã xác minh" màu sky chỉ 3.6:1.
- **Bản tối:**
  - Chữ cam 3.7–4.4:1.
  - Chữ phụ trên đầu khung chat (nền gradient) 3.95:1.
- **Focus:** ô tìm kiếm có vòng focus 15% gần như không thấy.

## Chưa xác minh được / giới hạn

- **Tooltip:** nút dùng thuộc tính `title`. Tooltip này do hệ điều hành vẽ nên CSS không đổi màu được. Không có tooltip tự vẽ nào trên màn bản đồ.
- **Vaul Drawer trên màn bản đồ:** không có để kiểm. Chỉ kiểm cơ chế portal qua khung chat (nằm ngoài cây DOM của MapScreen).
- **Đo tương phản:**
  - Kính mờ (`glass`) trên bản đồ được tính như đặt trên màu thẻ của theme, không tính màu bản đồ thật phía sau.
  - Chữ đè lên ảnh thật thì bỏ qua.
- **Chat có quán do AI trả về:** cần dịch vụ AI thật, chưa kiểm.
- **Hydration:** 1/9 phiên chạy gặp một lần cảnh báo hydration lệch `useId` ở nút "Công cụ bản đồ" (MapDock), ở 390 tối. Chạy lại 390 tối 2 lần và cả ma trận điện thoại / máy tính đều không gặp lại. Chưa tìm ra nguyên nhân; có thể do dev server (HMR) – cần theo dõi.
- **`next build`:** chưa chạy (dev server đang chạy).
- **Bản sáng trong map-chrome đã đậm hơn một chút:** cam `#bd431a` thay vì `#e8572a`, chữ phụ `#715f47`. Lý do là để đạt AA. Các trang khác giữ màu cũ.

## Hồi quy (chạy lại sau khi sửa)

| Bài | Kết quả |
|---|---|
| step1 (thẻ quán thu gọn, 390) | chạy hết, không lỗi JS |
| step2 (tìm kiếm / bộ lọc) | 87/87 PASS |
| step3 (Bản đồ / Danh sách) | 46/46 PASS |
| s3extra (bản đồ lỗi trên máy tính, EN + tối) | 3/3 PASS |
| step4 (bảng trái 768–1440 + xoay) | 95/95 PASS |
| s4en (EN + tối) | PASS |

## Bước tiếp theo

Bước 6 chưa được giao – dừng ở bước 5.
