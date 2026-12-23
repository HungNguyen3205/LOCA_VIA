# Căn bốn cầu theo bờ sông và dựng đồi Chùa Linh Ứng

- **Ngày** 16/12/2026
- **Người thực hiện** Codex
- **Nhánh** main, chưa commit

## Mục tiêu

Giảm phần cầu che tên đường trên đất liền, tạo tiếp xúc với mặt nước và đặt quần thể Linh Ứng rút gọn trên đồi Sơn Trà theo ảnh người dùng gửi.

## Đã làm

- `frontend/src/components/map/landmark-grounding.ts` và `landmark-3d-layer.ts` căn trục cầu, hạ chân trụ, xử lý phần chìm, nét đường 2D dưới cầu và hai dốc ở Cầu Trần Thị Lý. Tất cả GLB gốc của cầu được giữ nguyên.
- `landmark-labels.ts`, `landmarks.ts` và `MapView.tsx` dịch nhãn ra khỏi mặt cầu theo góc xoay và độ phóng. Lọc nhãn trùng trên lớp tên đường chính Positron khi mô hình đã sẵn sàng.
- `frontend/public/landmarks/linh-ung-son-tra.glb` có tượng, đài sen, chánh điện, nhà phụ, tháp và đồi minh họa. Tệp nặng 838.576 byte. Chỉ co giãn phần địa hình theo chiều cao, công trình di chuyển theo mặt đồi.
- `scripts/watch-3d-exports.mjs` và `landmarks-synced.json` dùng tệp ghi trong manifest v2. Bỏ ngoại lệ tải bản chi tiết tới 20 MB. Bản cũ vẫn ở máy và được loại riêng khỏi Git qua `.gitignore`.
- Cập nhật `docs/landmarks-3d-spec.md`, `frontend/public/landmarks/README.md` và `.agents/PROJECT.md`.

## Kiểm tra

| Lệnh hoặc cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/landmark-grounding.test.mjs` (Node 24) | Đạt 5/5 với GLB thật. Lần đầu sai giá trị kỳ vọng độ cao giữa cầu Trần Thị Lý, 12,3612 m so với 12,3536 m. Đã sửa phép tính theo thông số nguồn và chạy lại. |
| `tsc --project frontend/tsconfig.json --noEmit --incremental false` và lệnh tương ứng cho backend | Đạt cả hai. Đã xử lý lỗi TS2345 của bộ lọc nhãn bằng kiểm tra kiểu biểu thức Positron. |
| `node scripts/watch-3d-exports.mjs --once` | Đạt, 4 mục từ Studio. Cầu Trần Thị Lý là GLB riêng. |
| `node scripts/check-clean.mjs`, `git diff --check` | Đạt sau khi loại tệp GLB xem riêng 11,63 MB khỏi Git. |
| Chrome headless tại `http://127.0.0.1:3000/vi` | Cả 5 tệp trả HTTP 200. Đã rà soát ảnh phẳng, nghiêng, xoay, cận trụ và các khung nhìn 1400 × 850, 390 × 844, 360 × 740. |

## Chưa xong và giới hạn

Cao độ Sơn Trà là minh họa. Đường bờ căn theo nền OpenFreeMap hiện tại. Chưa đo thực địa, thử trên điện thoại thật hay chạy bản dựng production. Bộ lọc nhãn chỉ áp dụng cho lớp tương thích của Positron.

## Việc tiếp theo cho người sau

Thử trên điện thoại thật, nhất là khi nghiêng sát mặt nước. Nếu thay mô hình, kiểm tra lại hệ trục, tên các nhóm, cao độ và các giao điểm với bờ trước khi phát hành.
