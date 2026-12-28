# Dãy xe cá viên chiên ven sông

- Ngày 2026-12-26
- Duy Phạm / Codex
- Nhánh `feature/duy`

## Mục tiêu

Dựng khoảng mười xe theo mẫu của người dùng trên dải đất giữa đường lớn và lối đi ven sông phía nam Đống Đa.

## Đã làm

- Xuất `nhu-nguyet-carts.glb` từ mẫu 886.364 byte, giữ quầy, mái che, biển, xiên, đèn và bàn ghế. Dùng chung hình học cho 10 xe chia ba cụm và 5 bộ bàn ghế. Tệp mới 135.004 byte, 30.500 tam giác khi vẽ đủ dãy, 7 nhóm vẽ và một nhóm bóng.
- `comic-pilot.ts` và `MapView.tsx` thêm nhãn có thể chạm và cảnh xem thử `/vi?preview=ca-vien-chien`. Tải từ zoom 16,5 trong khu vực. Bố trí minh họa cả ngày, không thêm quán, giá hay lịch bán vào dữ liệu.
- `landmark-3d-layer.ts` và `model-shadows.ts` chỉ đổ bóng cho thân xe và bàn ghế. Không tạo đường hoặc nền giả.

## Kiểm tra

| Kiểm tra | Kết quả |
|---|---|
| Chrome 1280 × 790 và mô phỏng 390 × 844 | Đã xem cả dãy, góc từ trên và sát xe. Ở zoom 16 chưa tải GLB, chạm nhãn mở zoom 20,3 trên máy tính, tải GLB một lần |
| Hiệu năng Chrome ẩn | Khoảng 59,7 FPS trong 40 khung hình yêu cầu vẽ lại liên tục ở góc xem cố định. Không đại diện cho tốc độ khi kéo bản đồ hoặc trên máy thật khác |
| `node --test frontend/test/*.test.mjs` | Lần đầu bài mới lỗi giải mã WebP trong Node. Đã thay bộ nạp ảnh trong kiểm thử, kiểm tra ảnh thật trên Chrome. Chạy lại 19/19 đạt |
| TypeScript frontend, `git diff --check`, `node scripts/check-clean.mjs` | Đạt |

## Chưa xong / vấn đề

Vị trí xe là minh họa theo ảnh. Chưa kiểm tra điện thoại thật.

## Việc tiếp theo cho người sau

Nếu thay mẫu, giữ cấu trúc instancing và kiểm tra khoảng trống cạnh chỗ rẽ phía bắc dãy xe.
