# Icon cửa hàng isometric (hiện khi phóng gần)

Khi phóng bản đồ tới zoom ≥ 16, marker quán đổi từ bong bóng món sang **icon cửa hàng** (giống màn 2 trong ảnh mẫu), bong bóng món thu nhỏ nằm phía trên. Chưa có file thì hiện emoji.

- Định dạng: **PNG nền trong suốt**, vuông **192×192 px**, dưới 60 KB.
- Phong cách: isometric, cùng bộ với icon món và cột mốc.
- Khai báo trong `STORES` ở [`src/components/map/dish-icons.ts`](../../../src/components/map/dish-icons.ts):

| File | Loại | Đang dùng cho món |
|---|---|---|
| `quan-an.png` | Quán ăn có mái hiên, biển hiệu | Mì Quảng, bún, bánh xèo, hải sản… |
| `ca-phe.png` | Quán cà phê nhỏ, ô dù | Cà phê |
| `xe-day.png` | Xe đẩy / gánh hàng rong | Bánh tráng kẹp, chè |

Hiện loại cửa hàng được suy ra từ món. Sau này nên thêm cột `place_type` cho bảng `food_places` để mỗi quán tự chọn.
