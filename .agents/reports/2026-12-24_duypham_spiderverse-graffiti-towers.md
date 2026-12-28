# Mặt tiền Spider-Verse / Graffiti Zine cho các tòa nhà cao tầng Đà Nẵng

- **Ngày:** 2026-12-24
- **Người / AI:** duypham / Antigravity
- **Nhánh / commit:** `feature/duy` / chưa commit

## Mục tiêu

In thẳng tên công trình và hình vẽ biểu tượng đặc trưng theo phong cách **Spider-Verse / Graffiti Zine** (chồng màu lệch CMYK, chấm Ben-Day halftone, vệt sơn phun) trực tiếp lên mặt tiền 3D của các tòa nhà cao tầng hiện có trên bản đồ Đà Nẵng mà không cần thêm file `.glb` nặng.

## Đã làm

- **Tạo bộ sinh mặt tiền 3D Spider-Verse / Graffiti Zine** – `frontend/src/components/map/comic-towers.ts`:
  - Trích footprint & chiều cao thực từ OpenFreeMap z14 và đối chiếu tên thật qua OpenStreetMap cho **8 tòa cao tầng biểu tượng** cùng **3 cao ốc văn phòng 3D Thuận Phước** (`thuan-phuoc-offices.glb`):
    1. `TRUNG TÂM HÀNH CHÍNH` (167 m, tháp tròn) – biểu tượng quả bắp vàng & ngôi sao Đà Nẵng (`corn-star`), 2 banner mural uốn cong ôm thân tháp.
    2. `NOVOTEL · SKY 36` (166 m, tháp cong) – biểu tượng đĩa vinyl DJ & sóng nhạc rooftop (`dj-sky`), 2 banner mural uốn cong.
    3. `MELIÁ VINPEARL` (162 m, Bờ Đông) – vương miện vàng Pop-Art & sóng biển (`crown-wave`).
    4. `M LANDMARK` (150 m, 58 Bạch Đằng) – viên kim cương & chữ M Wildstyle (`diamond-m`).
    5. `BLOOMING TOWER` (131 m, Đống Đa – Xuân Diệu) – bông hoa nở Pop-Art & tag `LOCAVIA · ZINE` (`bloom`).
    6. `CROWNE PLAZA` (114 m, Quang Trung) – vương miện graffiti 3 đỉnh + vệt sơn chảy (`crown-spray`).
    7. `VIETINBANK` (107 m, 36 Trần Quốc Toản) – đồng xu & tia sét tài chính (`coin-bolt`).
    8. `INDOCHINA MALL` (74 m, 74 Bạch Đằng) – túi mua sắm & ly cà phê bờ sông (`shop-coffee`).
    9. 3 tòa văn phòng 3D Thuận Phước (`THUẬN PHƯỚC HUB`, `XUÂN DIỆU STUDIO`, `LOCAVIA TOWER`) – mỏ neo ven sông, bình xịt sơn graffiti, tia sét (`decorateThuanPhuocOffices`).
  - Mỗi tòa dựng vỏ kính Comic kèm nắp mái kín, 2 mặt mural `FrontSide` hướng ra ngoài (`rotation.y = atan2(out.x, out.z)` đảm bảo chữ đọc đúng chiều trái → phải ở mọi góc xoay 360°), giữ unlit để chữ Graffiti không bao giờ bị tối bệt.
- **Tích hợp vào Custom WebGL Layer & preset xem nhanh** – `frontend/src/components/map/landmark-3d-layer.ts`, `frontend/src/components/map/comic-3d.ts`, `frontend/src/components/map/MapView.tsx`:
  - Gộp 7 tòa trung tâm vào 1 Scene nhẹ duy nhất (`da-nang-hero-towers`, `minZoom: 13.5`, 0 tải mạng `.glb`), culls theo khung nhìn.
  - Thêm preset xem nhanh `?preview=skyline` hướng thẳng vào cụm cao ốc ven Sông Hàn.
- Bổ sung unit test kiểm tra sinh mural, chữ in tên thật từng tòa, mặt `FrontSide`, nắp mái kín và giữ nguyên vật liệu mural unlit sau `applyComicStyle` – `frontend/test/comic-map.test.mjs`.

## Kiểm tra

| Lệnh / cách kiểm tra | Kết quả |
|---|---|
| `node --test frontend/test/*.test.mjs` | ✅ 15/15 pass |
| `npm run lint` (`backend` + `frontend` `tsc --noEmit`) | ✅ pass |
| `node scripts/check-clean.mjs` | ✅ 339 file, không thấy rác |
| `git diff --check` | ✅ pass |
| `GET http://localhost:3000/vi` & `/vi?preview=skyline` | ✅ HTTP 200 |
| Kiểm tra trực quan 3D trên trình duyệt / xoay 360° | ⚠️ Chờ người dùng mở `?preview=skyline` và xoay 360° kiểm tra tỷ lệ chữ & mural |

## Chưa xong / vấn đề

- Chưa chụp ảnh trực tiếp góc nhìn cụm cao ốc trên trình duyệt và chưa đo VRAM trên điện thoại RAM thấp khi đồng thời hiện cả 8 tháp và 4 cầu.

## Việc tiếp theo cho người sau

- Mở `http://localhost:3000/vi?preview=skyline` và xoay 360° quanh cụm Trung tâm Hành chính – Novotel SKY36 – M Landmark – Meliá Vinpearl để duyệt độ lớn chữ Graffiti và góc ôm mặt tiền.
