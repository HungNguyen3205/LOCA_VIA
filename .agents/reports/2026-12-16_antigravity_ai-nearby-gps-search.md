# AI tìm quán ăn quanh vị trí GPS theo bán kính x (km)

- **Ngày:** 2026-12-16
- **Người / AI:** Chủ dự án / Antigravity
- **Nhánh / commit:** main / chưa commit

## Mục tiêu

Bổ sung khả năng cho trợ lý AI tìm quán ăn quanh vị trí GPS hiện tại của người dùng trong bán kính `x` km (do người dùng nhập): nếu chưa nêu khoảng cách thì AI hỏi lại, sau đó tính khoảng cách thật và liệt kê tối đa 20 quán gần nhất.

## Đã làm

- Tạo module `ml/inference/nearby_search.py`:
  - Nhận diện câu hỏi tìm quán quanh vị trí (`quanh tôi`, `gần đây`, `bán kính`, `near me`…) và trích bán kính theo `km`, `m`/`mét`, `cây số` hoặc số trần ngay sau khi AI hỏi khoảng cách.
  - Gộp danh sách quán từ `data/seed/places.json` (ưu tiên tọa độ mới nhất của 27 quán trên bản đồ) và `ml/inference/data/catalog.json`, không trùng tên.
  - Tính khoảng cách Haversine thật từ `user_location` (không ghi log hay lưu tọa độ GPS – tuân thủ RULE-03), lọc trong bán kính `x` km, hỗ trợ kèm buổi ăn (`ăn sáng` / `ăn trưa` / `ăn chiều` / `ăn tối` / `ăn khuya` theo giờ mở cửa), phân loại (`ăn no` / `ăn vặt` / `đồ uống`), tên món; in rõ giờ mở cửa (`Mở HH:MM-HH:MM`), loại trùng `Chè Liên`, sắp xếp từ gần nhất và giới hạn tối đa **20 quán**.
- Nối `UserLocation` và `handle_nearby_chat` vào `POST /chat` trong `ml/inference/inference_api.py`.
- Cập nhật `frontend/src/components/assistant/LocaviaChat.tsx` và bản dịch `frontend/messages/{vi,en}.json`:
  - Chỉ xin quyền GPS trình duyệt (`getCurrentPosition()`) khi người dùng hỏi quán gần đây / gửi khoảng cách; giữ tọa độ tạm trong bộ nhớ phiên chat, gửi kèm `user_location` trong body `POST /chat`.
  - Thêm chip gợi ý nhanh **"📍 Kiếm quán ăn quanh tôi"** và hiển thị khoảng cách (`m`/`km`) ngay trên từng thẻ quán AI gợi ý.
- Viết bộ unit test `ml/inference/test_nearby_search.py` (7 test).
- Nối sự kiện bấm thẻ quán trong `AssistantChatWidget` / `assistant/page.tsx` sang `MapScreen` (`focusPlaceOnMap`) để bản đồ Locavia tự phóng tới quán và mở thẻ `PlaceSheet` ngay trên ứng dụng thay vì mở Google Maps; nâng cấp danh sách quán gợi ý trong `LocaviaChat.tsx` thành các thẻ quán gọn đẹp (`PlaceCardsList`) kèm số thứ tự, huy hiệu khoảng cách, món, giá, giờ mở cửa, địa chỉ và nút `Xem thêm / Thu gọn` khi có hơn 4 quán.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `D:\AI\AI-locavia\.venv-inference\Scripts\python.exe -m unittest test_nearby_search.py -v` | ✅ 9/9 đạt (hội thoại 2 lượt, ăn sáng lọc theo giờ mở cửa + hiển thị giờ, chống trùng Chè Liên, số trần, đổi m→km, giới hạn tối đa 20 quán, thiếu GPS, lọc kèm món) |
| `npm --prefix frontend run lint` (`tsc --noEmit`) | ✅ Đạt (0 lỗi) |

## Chưa xong / vấn đề

- Hiện khoảng cách tính theo đường chim bay (Haversine) tương tự thẻ quán trên bản đồ; khi bấm vào quán có thể chỉ đường thực tế.
- Chưa chạy kiểm tra trực quan bằng Chrome tự động (Chrome trên máy chưa bật remote debugging).

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi`, bấm **Hỏi AI** → thử chọn chip **"Kiếm quán ăn quanh tôi"** → cho phép GPS → nhập `5 km` để kiểm tra trải nghiệm thực tế.
