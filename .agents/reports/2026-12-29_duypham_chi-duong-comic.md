# Chỉ đường trong bản đồ Comic và mô phỏng từ Chợ Cồn

- **Ngày** 2026-12-29
- **Người / AI** duypham / Codex
- **Nhánh** `feature/duy`

## Mục tiêu

Thử Option B với bản đồ Comic đang mở. Cho phép thử trên điện thoại với điểm xuất phát cố định tại Chợ Cồn, không sử dụng GPS của điện thoại.

## Đã làm

- `frontend/src/components/map/{ComicDishCard,MapScreen,MapView}.tsx` mở chỉ đường từ thẻ quán, giữ truy vấn, bộ lọc và thẻ được chọn. Ẩn chỉ đường ở quán đang chờ xác minh.
- `frontend/src/components/route/`, `frontend/src/app/comic-route.css`, `frontend/messages/{vi,en}.json` hiển thị tuyến hồng, danh sách hướng rẽ, khoảng cách và thời gian trên cùng một bản đồ MapLibre. Khi thoát, gỡ tuyến và khôi phục camera, hình trang trí. Giữ trang lộ trình độc lập.
- `frontend/src/lib/api/routing.ts` hủy yêu cầu cũ khi chuyển phương tiện. Trong ứng dụng cục bộ, có thể chọn điểm đi bằng tay để xem trước. Dẫn đường trực tiếp dùng vị trí thiết bị. `frontend/src/lib/navigation.ts` và `frontend/test/navigation.test.mjs` kiểm tra vị trí thực so với đích, loại trừ tín hiệu kém khi xét đến nơi hoặc tính lại đường.
- Bản điện thoại là bản build tạm ngoài Git. Đã tính sẵn 27 tuyến Valhalla từ Chợ Cồn đến 8 quán đã xác minh và điểm cá viên chiên Như Nguyệt, mỗi điểm 3 phương tiện. Chỉ phục vụ tệp tĩnh. Cấm định vị theo chính sách trình duyệt, không chuyển tiếp API hoặc POST. Không đưa khóa truy cập vào repo.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm.cmd --prefix frontend run lint` | Đạt, TypeScript không báo lỗi |
| `node --test frontend/test/*.test.mjs` | Đạt 37/37 |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |
| Chrome cục bộ và API Valhalla | Đạt cho xe máy, ô tô, đi bộ, chọn điểm trên bản đồ khi từ chối vị trí, lệch đường, kéo và bám lại, tín hiệu kém, báo đến đích và quay lại thẻ. Vị trí thử là mô phỏng |
| `next build` trong thư mục tạm và Chrome 390 × 844 qua HTTPS | Đạt. 27/27 tệp tuyến hợp lệ. Đã chạy trọn mô phỏng xe máy đến Mì Quảng 1A và thoát. Thử ba phương tiện chỉ tải ba tệp GET, 0 lần gọi định vị và 0 POST |
| Cổng xem thử | Trang cần khóa, trả 405 với POST và 404 với API quán |
| API danh sách quán cục bộ | `GET /api/places` trả 503 khi PostgreSQL chưa hoạt động. Dùng bộ quán có sẵn để thử |

## Chưa xong / vấn đề

- Chưa chạy ngoài đường hoặc thử trên thiết bị thật. Điểm xuất phát trên bản mô phỏng là mốc Chợ Cồn, Valhalla có thể lấy điểm bắt đầu tuyến trên con đường gần đó.
- Kiểm duyệt tự động đã chặn việc chuyển tiếp tọa độ điện thoại qua dịch vụ ngoài. Theo lựa chọn của người dùng, bản HTTPS chỉ phát mô phỏng. Bản này sẽ dừng khi máy hoặc đường hầm tắt. Bản cục bộ có chế độ chỉ đường trực tiếp qua backend, độc lập với bản tĩnh.

## Việc tiếp theo cho người sau

- Thử với API quán khi PostgreSQL/PostGIS hoạt động. Kiểm tra thực địa khi có đồng ý dùng vị trí thiết bị và môi trường định tuyến phù hợp. Không dùng máy chủ Valhalla thử nghiệm công cộng cho triển khai chính thức.
