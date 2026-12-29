# Tích hợp các chức năng từ main vào bản đồ Comic

- **Ngày** 2026-12-29
- **Người / AI** duypham / Codex
- **Nhánh** feature/duy tại 0254e8f, nguồn main tại 8adb686, chưa commit

## Mục tiêu

Lấy các cập nhật còn thiếu trên main, bảo toàn thẻ món, dữ liệu chỉ đường, các mô hình 3D và công việc chưa commit.

## Đã làm

- Cập nhật main cục bộ từ 110128c đến 8adb686 theo kiểu fast-forward. `git merge-tree --write-tree --name-only HEAD origin/main` dự báo 11 tệp xung đột, gồm tài liệu, CSS và các thành phần bản đồ. Đã tích hợp chọn lọc trong cây làm việc của feature/duy. Hai nhánh vẫn có lịch sử riêng.
- Tích hợp Admin, Data Studio, nhập dữ liệu, duyệt, thống kê, tải ảnh và API liên quan. Đường dẫn Admin cũ chuyển sang các trang mới trong `frontend/next.config.ts`.
- Đưa Hỏi AI vào thanh đáy và trang riêng. Chọn theo ID quán công khai trên bản đồ. Chat không xin GPS, hỏi khu vực bằng chữ khi cần vị trí.
- Dùng chung kết quả lọc giữa ghim và danh sách trong `MapScreen.tsx`, `ExplorePanel.tsx`, `MobileSheet.tsx` và `PlaceList.tsx`. Đổi ngôn ngữ và sáng tối qua Bộ lọc. Giữ các lớp công trình Comic, không thay seed địa danh, không ghi đè phân trang hay điều hướng đã làm trước.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `git rev-list --left-right --count main...origin/main`, `git ls-files -u`, quét dấu xung đột | 0 và 0, không có mục chưa giải quyết hoặc dấu xung đột |
| `npm.cmd run lint`, build frontend với NEXT_DIST_DIR riêng | Đạt. Đã hoàn nguyên đường dẫn kiểm thử trong cấu hình Next |
| `node --test frontend/test/*.test.mjs` | 42/42 đạt, bao gồm lọc loại món và quận |
| `npm.cmd --prefix backend test` | 33 đạt, 3 bài tích hợp bỏ qua do thiếu DB thử nghiệm |
| Chrome 390 × 844 và 1280 × 800 trên localhost, API và nền bản đồ giả lập | Đạt lọc Sơn Trà, bảng kéo, chọn quán, vào chỉ đường và quay lại, chat không gửi vị trí, đổi ngôn ngữ và sáng tối. Đã kiểm tra trang nhập, duyệt, thống kê, chuyển hướng Admin, chặn khách và danh sách mẫu |
| `git diff --check`, `node scripts/check-clean.mjs` | Đạt |
| `GET /api/places` thật trên cổng 4000 | 503 DATABASE_UNAVAILABLE |

## Chưa xong / vấn đề

Chưa xác minh nhập, duyệt và chat với dịch vụ thật. Không chạy migration hay seed, không đổi cấu hình kết nối và không cập nhật bản HTTPS tạm. Một lần mở trang kiểm thử khi đang build bị hết thời gian chờ. Lần thử lại đầy đủ đã đạt.

## Việc tiếp theo cho người sau

Khôi phục kết nối PostgreSQL/PostGIS, thử luồng Admin và AI với tài khoản được cấp quyền. Giữ nguyên cấu hình hiển thị Comic khi xử lý lịch sử Git sau này.
