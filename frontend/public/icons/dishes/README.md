# Icon món ăn isometric

Đặt ảnh món ăn vào thư mục này. Chưa có file nào thì marker hiện emoji thay thế, nên app vẫn chạy.

- Định dạng: **PNG nền trong suốt**, vuông, khoảng **256×256 px**, dưới 80 KB (nén bằng tinypng.com / squoosh.app).
- Phong cách: 3D flat isometric, màu tươi, có đế tròn – giống bộ ảnh mẫu của nhóm. Tạo cả bộ bằng **cùng một câu lệnh mẫu** để đồng bộ.
- Tên file phải khớp `key` trong [`src/components/map/dish-icons.ts`](../../../src/components/map/dish-icons.ts):

| File | Món |
|---|---|
| `mi-quang.png` | Mì Quảng |
| `bun-cha-ca.png` | Bún chả cá |
| `banh-trang-kep.png` | Bánh tráng kẹp |
| `bun-thit-nuong.png` | Bún thịt nướng |
| `banh-xeo.png` | Bánh xèo |
| `hai-san.png` | Hải sản |
| `ca-phe.png` | Cà phê |
| `che.png` | Chè |
| `default.png` | Quán ăn chung (dự phòng) |

Thêm món mới: thêm file PNG + 1 dòng vào `DISHES` trong `dish-icons.ts` (tên tiếng Việt, tiếng Anh, emoji dự phòng).
