# Bố cục khám phá responsive: bảng trái (máy tính), bảng kéo (điện thoại), danh sách quán đồng bộ bản đồ

- **Ngày:** 2026-12-17
- **Người / AI:** Hưng / Claude Code
- **Nhánh / commit:** main / (chưa commit – người dùng xem lại trước)

## Mục tiêu

Làm lại giao diện màn bản đồ và trang chi tiết quán theo bản yêu cầu UI/UX:
- Máy tính: hai vùng.
- Điện thoại: tìm kiếm 2 hàng và bảng kéo.
- Danh sách quán đồng bộ với marker.
- Bớt cây.
- Gom công cụ ít dùng.
- Thẻ xem nhanh và trang chi tiết dễ đọc.

Chỉ đổi giao diện: **không** đổi backend, DB, API, logic lọc hay phân quyền.

## Đã làm

- **Bố cục** (`MapScreen.tsx`, viết lại):
  - **≥ 1024px:** bảng khám phá bên trái 360px (400px từ màn xl), bản đồ tự co giãn phần còn lại. Bảng gồm:
    - logo, điều hướng chính dạng tab gọn (`BottomNav variant="panel"`; thanh nổi dưới đáy ẩn ở màn này)
    - ô tìm, chip món, bộ lọc, số kết quả
    - danh sách cuộn, hoặc thẻ xem nhanh có nút quay lại
  - **Điện thoại:** thanh trên 2 hàng (hàng 1: ô tìm + nút lọc; hàng 2: chip món), bản đồ ở giữa.
    - Danh sách nằm trong bảng kéo `MobileSheet.tsx` (mới), 3 nấc: thu gọn / nửa màn / mở hết. Kéo hoặc bấm tay nắm để đổi nấc.
    - Chọn quán → bảng sang nửa màn, hiện xem nhanh. Quay lại → trả đúng nấc cũ.
    - Mở Hỏi AI → bảng kéo và dock ẩn đi, không chồng lên nhau.
  - Khi xem nhanh, danh sách vẫn giữ trong DOM (chỉ ẩn) nên quay lại giữ nguyên vị trí cuộn. Bộ lọc và vùng bản đồ cũng không đổi.
- **Tìm kiếm & bộ lọc** (`SearchControls.tsx` mới, thay `MapTopBar.tsx`):
  - Bỏ khối 3 hàng cũ. Chỉ còn một cửa vào bộ lọc (nút có số điều kiện đang bật). Nút "Xoá bộ lọc" xoá cả ô tìm và chế độ gợi ý.
  - Đủ điều kiện cũ: món, loại quán, gợi ý địa phương, giá, khu vực, đặc trưng.
  - Chip món mờ dần ở mép khi còn nội dung để cuộn; tên dài bị cắt "…".
  - Vẫn dùng `matchesFilter` (shared), tìm không dấu như cũ.
- **Danh sách quán** (`PlaceList.tsx` mới):
  - Cùng nguồn với marker. Lọc theo khung nhìn bản đồ, nhãn "Quán trong vùng bản đồ · X trong vùng · Y kết quả".
  - Không có quán trong vùng → nút "Xem tất cả N quán" (đưa bản đồ về toàn bộ kết quả).
  - Thẻ gồm:
    - ảnh thật, hoặc hình minh họa kèm nhãn "Hình minh họa"
    - tên, món, địa chỉ gọn
    - giá, giờ hôm nay, đánh giá — chỉ khi có dữ liệu, thiếu hết thì ghi "Chưa có thông tin"
    - khoảng cách "chim bay" khi người dùng đã chia sẻ vị trí
    - huy hiệu xác minh khi có `verifiedAt`
  - Có sẵn trạng thái: đang tải (khung xương), lỗi mạng / lỗi máy chủ kèm nút thử lại, không có kết quả.
- **Đồng bộ thẻ ↔ marker** (`MapView.tsx`):
  - Rê chuột hoặc focus thẻ → marker nổi lên và hiện thẻ tên. Bấm marker → mở xem nhanh.
  - **Camera:** không còn tự kéo mỗi lần gõ/lọc. Chỉ đưa kết quả vào khung lần đầu có dữ liệu, hoặc khi không còn quán nào trong vùng.
  - Chọn quán chỉ bay khi quán chưa nằm trong phần nhìn thấy. Có tính phần bị bảng che: dùng chiều cao đích của bảng kéo.
  - Phóng gần (zoom ≥ 16.2) hiện tên các quán xung quanh, có lọc chồng nhãn: ưu tiên quán đang rê chuột, rồi quán gần tâm.
- **Công cụ bản đồ** (`MapDock.tsx`):
  - Luôn hiện: phóng to/thu nhỏ, vị trí, la bàn.
  - Menu "Công cụ bản đồ" gom: góc nhìn 2D/3D, mô hình 3D địa danh, bản đồ tối, ngôn ngữ.
  - Đủ `aria-label` và tooltip. Nút vị trí giữ nguyên ý nghĩa cũ (không sắp xếp, không lọc).
- **Cây** (`trees.ts`):
  - Chỉ trồng ở công viên / vườn / rừng (bỏ bãi cỏ trống). Hàng cây viền chỉ hiện từ zoom 16 và thưa hơn; cụm giữa từ zoom 14.5.
  - Cây nhỏ hơn, màu nhạt hơn, bóng nhẹ hơn, độ mờ 0.85.
- **Thẻ xem nhanh** (`PlaceQuickView.tsx`, thay `PlaceSheet.tsx` dùng vaul):
  - Thứ tự: ảnh → tên + món đặc trưng → giá / giờ / đánh giá / khoảng cách (một khối gọn) → "Chỉ đường" (nút chính) → Check-in, Chi tiết.
  - Thực đơn thu gọn trong `<details>`.
  - Điện thoại: ảnh vuông cạnh tên, nút "Chỉ đường" dính đáy vùng cuộn nên luôn thấy.
- **Trang chi tiết** (`PlaceDetailScreen.tsx`):
  - Ảnh đầu trang lớn, nội dung giữa màn (max-w-3xl).
  - Khối 4 thông tin chính: món, giá, hôm nay, đánh giá.
  - Các mục theo thứ tự giờ → món & giá → cảm nhận → kiểm chứng. Tông màu thống nhất cam đất thay cho nhiều ô màu.
  - Thanh hành động "Chỉ đường" / "Check-in" giữ nguyên link.
- **Khác:**
  - Khung Hỏi AI trên máy tính sát đáy, nằm bên trái dock.
  - Token `--color-ivory` mới (có bản tối trong `.map-chrome`).
  - `.map-chrome` lấy màu chữ theo token, sửa chữ tối trên nền tối.
  - `lib/use-media-query.ts` mới.
  - Chuỗi vi/en mới trong `map.*` và `place.*`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm run lint` (tsc) frontend | ✅ |
| `npm run build` frontend | ✅ |
| `node scripts/check-clean.mjs` | ✅ |
| Playwright 320/360/390/430 và 1024/1440/1920, sáng + tối: màn chính, mở danh sách, chọn quán, mở bộ lọc | ✅ không tràn ngang, không lỗi trang/console |
| Rê chuột thẻ → marker `data-hover`; gõ tìm khi còn kết quả trong vùng → camera đứng yên; zoom 17 → hiện nhãn tên quán | ✅ |
| Trang chi tiết 390 / 1440; mở Hỏi AI (EN) trên điện thoại và máy tính | ✅ |

Không chạy migration hay seed, không ghi dữ liệu vào DB chung.

## Chưa xong / vấn đề

- Chưa thử trên máy thật (bàn phím ảo iOS/Android, thanh công cụ trình duyệt), chỉ thử bằng trình duyệt giả lập.
- Màn 320×568: khi xem nhanh, marker quán chọn nằm sát mép dưới thanh tìm kiếm vì chỗ trống rất hẹp.
- Chưa thử luồng đăng nhập → chat AI → bấm quán từ câu trả lời (cần tài khoản + AI chạy). Code khớp quán giữ nguyên như cũ.
- Trang lộ trình, check-in, lịch sử, hồ sơ chưa làm lại giao diện (ngoài phạm vi).

## Việc tiếp theo cho người sau

- Thử trên điện thoại thật, nhất là kéo bảng và bàn phím.
- Nếu muốn, làm lại giao diện trang lộ trình / check-in cho đồng bộ.
