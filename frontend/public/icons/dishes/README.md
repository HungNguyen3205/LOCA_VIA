# Icon món ăn isometric

> **Trạng thái hiện tại: bản PROTOTYPE.** Các file `.svg` trong thư mục này do AI vẽ tay bằng mã vector
> (isometric 2.5D, nền trong suốt, không filter, không ảnh/font ngoài) để app có hình đồng bộ ngay.
> Đây **không phải** art 3D cuối cùng. Khi nhóm thiết kế làm bản PNG/WebP chính thức theo đặc tả bên dưới,
> chỉ cần **giữ nguyên tên gốc** (vd. `mi-quang.svg → mi-quang.png`) và đổi phần đuôi file trong code (`icon` trong `DISHES` / `FALLBACK` ở `src/components/map/dish-icons.ts`).
> Code tạo bộ SVG prototype không nằm trong repo; sửa nhỏ thì sửa trực tiếp file SVG.

Ảnh món ăn cho marker bản đồ. Chưa có file nào thì marker hiện emoji thay thế, nên app vẫn chạy.

**Đặc tả cho bản art chính thức (nhóm thiết kế):**

- Định dạng: **PNG nền trong suốt**, vuông, khoảng **256×256 px**, dưới 80 KB (nén bằng tinypng.com / squoosh.app).
- Phong cách: 3D flat isometric, màu tươi, có đế tròn – giống bộ ảnh mẫu của nhóm. Tạo cả bộ bằng **cùng một câu lệnh mẫu** để đồng bộ.
- Tên file phải khớp `key` trong [`src/components/map/dish-icons.ts`](../../../src/components/map/dish-icons.ts):

| File (hiện tại) | Món |
|---|---|
| `mi-quang.svg` | Mì Quảng |
| `bun-cha-ca.svg` | Bún chả cá |
| `banh-trang-kep.svg` | Bánh tráng kẹp |
| `bun-thit-nuong.svg` | Bún thịt nướng |
| `banh-xeo.svg` | Bánh xèo |
| `hai-san.svg` | Hải sản |
| `ca-phe.svg` | Cà phê |
| `che.svg` | Chè |
| `default.svg` | Quán ăn chung (dự phòng) |

Thêm món mới: thêm file ảnh (SVG prototype hoặc PNG chính thức) + 1 dòng vào `DISHES` trong `dish-icons.ts` (tên tiếng Việt, tiếng Anh, emoji dự phòng).
