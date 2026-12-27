# Tượng đài Mẹ Nhu ở Thanh Khê

- **Ngày** 27/12/2026
- **Người / AI** Duy Phạm / Codex
- **Nhánh** feature/duy, chưa commit

## Mục tiêu

Dựng tượng đài theo ảnh người dùng và đặt giữa vòng xuyến Điện Biên Phủ – Trần Cao Vân – Huỳnh Ngọc Huệ.

## Đã làm

- Tạo `frontend/public/landmarks/tuong-dai-me-nhu.glb` với tượng màu đồng, phù điêu, bệ đá, bậc thang, cờ và bốn bồn hoa. Có 10.653 tam giác, 4 nhóm vật liệu, 286.744 byte, không cần tệp ảnh ngoài.
- Đăng ký vị trí, nhãn và góc xem trong `architecture-sites.ts`. Tải từ zoom 15 khi vào vùng vòng xuyến. Giữ nguyên đường hiện hữu.
- Ghi thông số và nguồn đối chiếu ở `frontend/public/landmarks/README.md`. Bổ sung kiểm tra hình học, hướng và khoảng cách đến đường trong `frontend/test/architecture-sites.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| Chrome tại `/vi?preview=tuong-dai-me-nhu` | ✅ GLB trả HTTP 200. Đã xem góc chính diện, từ trên cao, hướng theo ảnh người dùng và khung điện thoại 390 × 844 giả lập |
| `tsc -p frontend/tsconfig.json --noEmit --incremental false` | ✅ |
| `node --test frontend/test/*.test.mjs` | ✅ 30/30 |
| `git diff --check`, `node scripts/check-clean.mjs` | ✅ |

## Chưa xong / vấn đề

Khuôn mặt, phù điêu và cảnh quan được cách điệu theo ảnh. Căn giữa các cung đường nên tâm đế cách ghim tượng OSM khoảng 2,1 m. Chưa thử trên điện thoại thật.

## Việc tiếp theo cho người sau

Kiểm tra góc xoay, nhãn và độ mượt trên điện thoại thật khi qua vòng xuyến từ đường Điện Biên Phủ.
