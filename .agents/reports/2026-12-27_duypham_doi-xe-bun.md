# Dời xe bún sát tường vàng

- **Ngày** 27/12/2026
- **Người / AI** Duy Phạm / Codex
- **Nhánh** feature/duy, chưa commit

## Mục tiêu

Nhìn từ Hòa An 3 vào, xe bún nằm bên phải, sát tường vàng của bồn cây sứ.

## Đã làm

- Cập nhật `frontend/public/landmarks/quan-bun-nha-dev.glb`, chuyển xe và mẹ sang phải, căn mái che và bảng hiệu theo xe. Giữ nguyên vị trí ba, bàn ghế và cổng. Mô hình 541.104 byte, 25.216 tam giác.
- Cập nhật `frontend/public/landmarks/README.md` và kiểm tra khoảng cách đến tường, hướng đứng của mẹ, vị trí mái che trong `frontend/test/architecture-sites.test.mjs`.
- Đồng bộ GLB và HTML Locavia bên cạnh file nguồn trong Downloads, chỉnh camera cận cảnh mẹ. Hai tệp gốc giữ nguyên.

## Kiểm tra

| Cách kiểm tra | Kết quả |
|---|---|
| Chrome tại `/vi?preview=quan-bun-nha-dev` | ✅ HTTP 200, xem góc nghiêng và chính diện Hòa An 3 |
| Trang xem 3D ngoại tuyến | ✅ Kiểm tra toàn cảnh, hướng Hòa An 3 và cận cảnh mẹ |
| `node --test frontend/test/*.test.mjs` | ✅ 29/29 |
| `git diff --check`, `node scripts/check-clean.mjs` | ✅ |

## Chưa xong / vấn đề

Khoảng hở từ mép bàn inox tới tường khoảng 12 cm trong mô hình. Chưa đo ngoài thực tế.

## Việc tiếp theo cho người sau

Khi thay mô hình, giữ xe bún bên phải nếu nhìn từ Hòa An 3.
