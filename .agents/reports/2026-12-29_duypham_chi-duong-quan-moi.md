# Tự động chỉ đường đến quán mới trên bản đồ chính

- **Ngày** 2026-12-29
- **Người / AI** duypham / Codex
- **Nhánh** `feature/duy`

## Mục tiêu

Quán mới đủ điều kiện xuất bản được tìm và chỉ đường từ bản đồ chính mà không cần khai báo riêng tuyến theo món hoặc tên quán.

## Đã làm

- API quán hỗ trợ phân trang bằng `offset` trong `shared/src/contracts/places.ts` và `backend/src/modules/places/`. Thứ tự có thêm khóa ID khi các giá trị sắp xếp trùng nhau.
- `frontend/src/lib/place-directory.ts`, `frontend/src/lib/api/places.ts`, `frontend/src/components/map/MapScreen.tsx` và `MapView.tsx` tải hết các trang, kiểm tra tọa độ, giữ lại dữ liệu nếu lỗi mạng và tự làm mới khi quay lại tab hoặc kết nối lại. Kiểm tra mỗi 60 giây khi đang xem bản đồ. Tạm ngưng khi đang chỉ đường.
- `ComicDishCard.tsx`, `PlaceDetailScreen.tsx` và `RouteScreen.tsx` dùng mã quán công khai để kiểm tra lại đích đến khi mở chỉ đường. Không gửi yêu cầu định tuyến nếu quán bị ẩn hoặc vị trí không hợp lệ. Có nút thử lại nếu lỗi mạng. Quán mẫu hợp lệ dùng trực tiếp điểm đã có trong dữ liệu.
- `backend/src/modules/routing/routing.service.ts` giữ nguyên độ chính xác của điểm đến khi tra bộ nhớ đệm. Chỉ làm tròn điểm đi trong khóa tạm.
- Bản HTTPS mô phỏng Chợ Cồn không đổi và vẫn chặn định vị.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `npm.cmd --prefix shared run build`, `npm.cmd --prefix frontend run lint`, `npm.cmd --prefix backend run lint` | Đạt |
| `node --test frontend/test/*.test.mjs` | 40/40 đạt |
| `node --test backend/test/places-pagination.test.cjs backend/test/search-facets.test.cjs backend/test/route-destination.test.cjs` | 8/8 đạt |
| Chrome 390 × 844, danh sách và chi tiết quán giả lập, điểm đi mô phỏng tại Chợ Cồn, API Valhalla thật | Đã thử thêm quán thứ 201 bằng cách kích hoạt hàm cập nhật định kỳ, thử lại sau lỗi 503, tìm theo món, đổi vị trí khi thẻ đang mở, chuyển xe máy sang đi bộ, quay lại thẻ, ẩn quán và kiểm tra không tính tuyến tới quán bị ẩn |
| Chrome trên `/vi` với quán có sẵn trong dự án và API tính tuyến thật | Đạt cho xe máy và ô tô từ Chợ Cồn đến Mì Quảng 1A, kết thúc và quay lại đúng thẻ |
| `git diff --check` và `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

- Lần chạy ban đầu gặp `routing 500` và một lần kiểm tra phân trang quá sớm. Kiểm tra lại cổng 4000 và 3000 đều trả 200, sau đó chờ phản hồi trang thứ hai và chạy lại trọn luồng thành công.
- PostgreSQL/PostGIS cục bộ chưa chạy, `GET /api/places` trả 503. Chưa thử giao dịch nhập, duyệt và xuất bản trên cơ sở dữ liệu thật. Không sửa dữ liệu của người dùng.
- Bản đồ chính dùng dữ liệu dự phòng khi dịch vụ quán chưa sẵn sàng. Dịch vụ tính đường trên máy dùng máy chủ Valhalla thử nghiệm. Chưa thử ngoài đường.

## Việc tiếp theo cho người sau

- Khi PostgreSQL/PostGIS sẵn sàng, thêm quán qua quy trình duyệt, xác nhận vị trí và thử chỉ đường trên thiết bị thật với sự đồng ý của người dùng.
