# Tách hai đợt thay đổi bản đồ 3D trên feature/duy

Ngày 23/12/2026 · Codex · Nhánh `feature/duy`

## Mục tiêu

Đưa phần cột mốc GLB lên GitHub trước, sau đó đưa phần kiến trúc nhà trên bản đồ lên cùng nhánh bằng lần push riêng.

## Đã làm

- Đợt đầu ở commit `f39e87c` gồm bốn cầu, cột mốc Linh Ứng cùng bộ tích hợp, mã hiển thị, kiểm thử và tài liệu của đợt cầu. GitHub đã xác nhận lần push đầu từ `110128c`.
- Đợt thứ hai gồm nhà nền, nhà GLB, khối văn phòng, cây, công viên, đường, bóng tiếp xúc và các góc xem Thuận Phước. Các tệp dùng chung như `MapView.tsx` được tách theo nội dung từng đợt.

## Kiểm tra

- Bản sao riêng từ index của đợt đầu biên dịch TypeScript thành công và đạt 5/5 bài kiểm thử cột mốc.
- Đợt kiến trúc nhà đạt 6/6 bài kiểm thử bản đồ. Số đo RAM và FPS của cảnh nằm trong [báo cáo đô thị Thuận Phước](2026-12-19_codex_do-thi-3d-thuan-phuoc.md).

## Việc tiếp theo

Theo dõi việc kiểm thử trên điện thoại thật theo STATUS.
