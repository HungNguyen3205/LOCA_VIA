# Căn công trình, cầu vượt Ngã Ba Huế và thẻ món ăn

- Ngày 2026-12-25
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Đưa mô hình cầu vượt từ 3D BUILDING vào bản đồ, căn lại ba công trình vừa thêm và hiển thị thẻ món ăn ngay trên ghim.

## Đã làm

- `frontend/public/landmarks/cau-vuot-nga-ba-hue.glb` giảm từ 1.347.748 xuống 204.304 byte, 11.348 tam giác, 9 nhóm vẽ. Căn vòng xuyến, trục cầu và các nhánh dẫn theo nền đường. Thông số và nguồn ghi trong `frontend/public/landmarks/README.md`.
- Căn trọng tâm và hướng chân tháp Hành chính, xoay bậc thang Tiên Sơn về Phan Đăng Lưu, hạ dốc hai đầu cầu Nguyễn Văn Trỗi. `landmarks.ts` quản lý tọa độ và tỉ lệ. Nhãn nổi hiển thị trên lớp GLB.
- `ComicDishCard.tsx`, `MapView.tsx`, `MapScreen.tsx` và `comic.css` hiển thị thẻ khi chọn quán. Dùng ảnh Mì Quảng, Cao lầu và Bún bò Huế người dùng cung cấp, chuyển sang WebP. Lưu theo ID quán trong localStorage. Hiển thị giá, đánh giá, giờ và khoảng cách theo dữ liệu có sẵn.
- Mở `/vi?preview=nga-ba-hue` và `/vi?preview=mi-quang`. Khi API lỗi hoặc thiếu Mì Quảng 1A, riêng trang xem thử dùng dữ liệu từ `data/seed/places.json`, gắn nhãn bản xem thử và mở chỉ đường qua Google Maps.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| TypeScript frontend với `--noEmit --incremental false` | Đạt |
| `node --test frontend/test/*.test.mjs` | 17/17 đạt |
| `git diff --check` và `node scripts/check-clean.mjs` | Đạt |
| Chrome desktop và khung mô phỏng 390 × 844 | Đã xem thẻ, thử Lưu, đóng và mở lại. Đã kiểm tra bốn GLB cùng góc nhìn từ trên xuống của cầu vượt |
| Tạm mô phỏng phản hồi API trong tab Chrome | Đã kiểm tra địa chỉ liên kết chi tiết, check-in, lộ trình và việc đóng thẻ khi quán bị lọc |

## Chưa xong / vấn đề

API cổng 4000 trả 503 DATABASE_UNAVAILABLE. Chưa xác minh luồng dữ liệu trực tiếp với PostgreSQL hay trên điện thoại thật. Mô hình công trình dùng tỉ lệ hiển thị minh họa.

## Việc tiếp theo cho người sau

Kiểm tra lại chỉ đường và check-in với dữ liệu quán trên máy có PostgreSQL.
