# Icon cửa hàng isometric (hiện khi phóng gần)

> **Trạng thái hiện tại: bản PROTOTYPE.** Các file `.svg` trong thư mục này do AI vẽ tay bằng mã vector
> (isometric 2.5D, nền trong suốt, không filter, không ảnh/font ngoài) để app có hình đồng bộ ngay.
> Đây **không phải** art 3D cuối cùng. Khi nhóm thiết kế làm bản PNG/WebP chính thức theo đặc tả bên dưới,
> chỉ cần **giữ nguyên tên gốc** (vd. `quan-an.svg → quan-an.png`) và đổi phần đuôi file trong code (`STORES` ở `src/components/map/dish-icons.ts`).
> Code tạo bộ SVG prototype không nằm trong repo; sửa nhỏ thì sửa trực tiếp file SVG.

Khi phóng bản đồ tới zoom ≥ 16, marker quán đổi từ bong bóng món sang **icon cửa hàng** (giống màn 2 trong ảnh mẫu), bong bóng món thu nhỏ nằm phía trên. Chưa có file thì hiện emoji.

**Đặc tả cho bản art chính thức (nhóm thiết kế):**

- Định dạng: **PNG nền trong suốt**, vuông **192×192 px**, dưới 60 KB.
- Phong cách: isometric, cùng bộ với icon món và cột mốc.
- Khai báo trong `STORES` ở [`src/components/map/dish-icons.ts`](../../../src/components/map/dish-icons.ts):

| File (hiện tại) | Loại | Đang dùng cho món |
|---|---|---|
| `quan-an.svg` | Quán ăn có mái hiên, biển hiệu | Mì Quảng, bún, bánh xèo, hải sản… |
| `ca-phe.svg` | Quán cà phê nhỏ, ô dù | Cà phê |
| `xe-day.svg` | Xe đẩy / gánh hàng rong | Bánh tráng kẹp, chè |

Hiện loại cửa hàng được suy ra từ món. Sau này nên thêm cột `place_type` cho bảng `food_places` để mỗi quán tự chọn.
