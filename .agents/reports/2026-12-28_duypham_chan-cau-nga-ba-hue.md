# Căn chân cầu vượt Ngã Ba Huế phía Tôn Đức Thắng

- **Ngày** 2026-12-28
- **Người / AI** duypham / Codex
- **Nhánh** `feature/duy`

## Mục tiêu

Khớp đầu nhịp chính và hai nhánh dẫn gần đường Tôn Đản vào phần đường Tôn Đức Thắng đã có trên bản đồ.

## Đã làm

- Chỉnh trực tiếp `frontend/public/landmarks/cau-vuot-nga-ba-hue.glb`. Uốn đoạn phía tây, điều chỉnh bề rộng vùng chuyển tiếp, căn lan can, dải phân cách, đèn và trụ theo mặt cầu. Hạ ba đầu dốc xuống sát mặt đường.
- Giữ nguyên vòng xuyến, các hướng khác, lớp đường nền và cấu hình đặt mô hình. GLB vẫn có 204.304 byte, 11.348 tam giác và 9 nhóm vẽ.
- Ghi cách kiểm tra trong `frontend/public/landmarks/README.md` và thêm kiểm thử vị trí, cao độ trong `frontend/test/architecture-assets.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Đối chiếu với lớp transportation của OpenMapTiles đang hiển thị | Lệch ngang nhịp chính giảm từ khoảng 10 m xuống 0,04 m. Hai nhánh còn khoảng 0,14 m và 0,11 m. Mặt cầu cao hơn nền 4–7 cm ở ba đầu dốc. |
| So sánh phần nhị phân với mô hình tại HEAD | Chỉ 748 vị trí đỉnh ở phía tây thay đổi. Giữ nguyên chỉ số tam giác, vật liệu, ảnh và các phần khác. Đã cập nhật giới hạn tọa độ. |
| `node --test frontend/test/*.test.mjs` | 34/34 đạt. Kiểm thử mới bắt được lỗi trên GLB cũ. Lượt đầu với GLB mới lấy nhầm cả mặt cầu chính phía trên nhánh bắc. Đã tách mặt cắt cuối của từng phần và chạy lại. |
| `npm.cmd --prefix frontend run lint` | TypeScript đạt. |
| Chrome headless tại `/vi?preview=nga-ba-hue` | Đã kiểm tra tệp máy chủ trả về trùng tệp vừa sửa, góc gần thẳng đứng, góc nghiêng theo ảnh, toàn nút giao và khung 390 × 844 sau khi mô hình tải xong. |

## Chưa xong / vấn đề

- Độ lệch đo trên dữ liệu nền đang hiển thị, chưa đo thực địa. Điện thoại được mô phỏng bằng Chrome. API cổng 4000 không hoạt động trong lúc kiểm tra, bản đồ và mô hình vẫn tải được.

## Việc tiếp theo cho người sau

- Nếu xuất lại GLB, kiểm tra ba đầu dốc ở mức thu phóng 18 và chạy lại kiểm thử kiến trúc để giữ phần căn chỉnh này.
