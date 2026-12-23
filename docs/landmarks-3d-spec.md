# Đặc tả kỹ thuật mô hình 3D cột mốc bản đồ (Locavia)

Tài liệu này quy định thông số chuẩn để dựng mô hình 3D (bằng code Three.js + `THREE.GLTFExporter` hoặc công cụ 3D khác) xuất ra `.glb` và đưa thẳng vào bản đồ MapLibre của Locavia mà **không cần tinh chỉnh lại tỷ lệ/trục**.

---

## 1. Bối cảnh giao diện & pipeline hiển thị hiện tại

- **Nền bản đồ:** `maplibre-gl` v5 (WebGL) nạp nền vector OpenFreeMap và tô màu pastel trong [`frontend/src/components/map/map-style.ts`](../frontend/src/components/map/map-style.ts). Lớp nhà OSM (`building`) bị ẩn để tránh loang lổ.
- **Bộ hình có sẵn trước đây (26 file `.svg`):** tất cả cột mốc, icon món ăn, icon cửa hàng và hình minh họa `.svg` trong `frontend/public/` đều là **ảnh vector 2D giả isometric** do AI sinh trực tiếp bằng mã `<svg><path .../></svg>` (không dùng Blender/Three.js), gắn dưới dạng HTML `<img>` trên `maplibregl.Marker`.
- **Mô hình 3D thật (`.glb`):** được vẽ trực tiếp lên canvas WebGL của MapLibre bằng Custom WebGL Layer + Three.js (`GLTFLoader`) trong [`frontend/src/components/map/landmark-3d-layer.ts`](../frontend/src/components/map/landmark-3d-layer.ts). Khi file `.glb` tải thành công, marker tự ẩn icon SVG 2D dự phòng và chỉ giữ lại nhãn tên cột mốc; nếu tải lỗi sẽ tự rơi về SVG 2D.
- **Camera bản đồ & chế độ xoay 360°** ([`MapView.tsx`](../frontend/src/components/map/MapView.tsx)):
  - Zoom mặc định: **`13.4`** · Ẩn mô hình 3D khi **`zoom < 12`** · Cận cảnh: **`15 – 17`**.
  - Góc nhìn mặc định: **`pitch: 40°`**, **`bearing: -12°`**.
  - Chế độ **xoay `360°`**: người dùng kéo trực tiếp để xoay **`bearing: 0° – 360°`** và nghiêng **`pitch: 0° – 68°`** (hoặc tự quay `18°/giây`). Vì vậy mọi mặt của mô hình (trước, sau, hai bên, mặt trên) đều sẽ được nhìn thấy.

---

## 2. Quy ước định dạng, đơn vị & hệ trục (bắt buộc)

### Định dạng xuất
- **File:** `.glb` (glTF 2.0 binary, xuất từ `THREE.GLTFExporter({ binary: true })`).
- **Không đặt camera, light hay background** bên trong scene xuất ra (bản đồ đã cấu hình hệ thống ánh sáng chung).
- **Tên file & thư mục:** đặt tại `frontend/public/landmarks/<id>.glb`, trùng `<id>` trong [`landmarks.ts`](../frontend/src/components/map/landmarks.ts) (ví dụ: `cau-rong.glb`, `cau-tran-thi-ly.glb`, `cho-han.glb`).

### Đơn vị chuẩn
- **`1 unit trong Three.js = 1 mét ngoài thực tế`** → khi khai báo trong `landmarks.ts` chỉ cần đặt `metersPerUnit: 1` (không cần `heightScale`, `widthScale`, hay `lowerDeck`).

### Hệ trục (glTF Y-up)
Khớp trực tiếp với phép biến đổi trong `landmark-3d-layer.ts` (`Mercator ← Rz(rotationDeg) · Rx(+90°) · localScale`):

| Trục trong Three.js | Hướng trên bản đồ (khi `rotationDeg = 0°`) | Ý nghĩa với cây cầu |
|---|---|---|
| **`+X`** | **Đông** (East) | Đầu cầu bờ Đông (Sơn Trà / Ngũ Hành Sơn) |
| **`-X`** | **Tây** (West) | Đầu cầu bờ Tây (Hải Châu) |
| **`+Y`** | **Lên trời** (Up, tính bằng mét) | Độ cao công trình |
| **`+Z`** | **Nam** (South) | Mép phía Nam của mặt cầu |
| **`-Z`** | **Bắc** (North) | Mép phía Bắc của mặt cầu |

- Tham số `rotationDeg` trong `landmarks.ts` xoay trục **`+X`** **ngược chiều kim đồng hồ** từ hướng Đông lên hướng Bắc (ví dụ `+8.1°` = hướng Đông hơi chếch lên Bắc).

### Gốc toạ độ `(0, 0, 0)`
- **`x = 0, z = 0`**: nằm đúng **tâm mặt bằng** của công trình (điểm đặt `lat, lng`).
- **`y = 0`**: **đáy chân đế tiếp xúc mặt đất / mặt nước**.
- **Tuyệt đối không để đỉnh nào có `y < 0`**: lớp sông/đất 2D của MapLibre không ghi vào depth buffer, nên mọi phần nằm dưới `y = 0` vẫn bị vẽ đè lên trên mặt nước.

---

## 3. Kích thước hiển thị trên bản đồ

Các số đo bên dưới đã tính tỉ lệ hiển thị và phép căn bờ trong `landmark-grounding.ts`. Dùng tên tệp, tâm và góc xoay trong `landmarks.ts` để đối chiếu. Nếu đổi tệp gốc hoặc nền bản đồ thì phải đo lại các giao điểm trước khi căn. Không áp dụng phép căn hai lần cho một GLB đã rút ngắn.

| Công trình | Tệp | Mốc (lat, lng) | Góc | Dài X | Rộng Z | Cao | Cách đặt |
|---|---|---|---|---|---|---|---|
| **Cầu Trần Thị Lý** (`cau-tran-thi-ly`) | `cau-tran-thi-ly.glb` | `16.05018, 108.22930` | `188.1°` | 520,13 m theo tim | 33,70 m | Mặt đường giữa nhịp cao 12,35 m | Mặt cầu theo bờ xiên, hai đoạn dốc xuống còn 0,35 m so với nền. |
| **Cầu Rồng** (`cau-rong`) | `cau-rong.glb` | `16.06115, 108.22720` | `181.9°` *(quay `+X` về bờ Tây)* | 573,11 m | 29,07 m | Đỉnh vòm khoảng 38 m | Giữ thân, đầu và đuôi rồng. Chỉ thu hai đoạn dẫn. |
| **Cầu sông Hàn** (`cau-song-han`) | `cau-song-han.glb` | `16.07215, 108.22684` | `+7.8°` | 348,40 m | 18,92 m | Đỉnh tháp khoảng 56 m | Giữ nguyên tỉ lệ của nhịp quay. |
| **Cầu Thuận Phước** (`cau-thuan-phuoc`) | `cau-thuan-phuoc.glb` | `16.09534, 108.22096` | **`+27.75°`** *(trục thẳng SW → NE trên OSM)* | 636,15 m | 14,26 m mặt đường | Đỉnh tháp khoảng 54 m | Dịch tâm nhịp về phía tây nam khoảng 55 m. |
| **Chùa Linh Ứng** (`linh-ung`) | `linh-ung-son-tra.glb` | `16.09969, 108.27702` | `0°` | 305,48 m | 363,33 m | Tượng 67 m | Tượng, đài sen, các điện và tháp. Mặt đồi nâng từ 10,4 m lên 26 m theo mức zoom. |
| **Chợ Hàn** (`cho-han`) | `cho-han.glb` | `16.06835, 108.22428` | `+8.0°` | **95 m** *(Đông–Tây)* | **62 m** *(Bắc–Nam)* | **18–24 m** *(2 tầng + mái vòm + biển mặt tiền)* | Mặt tiền chính quay về **`+X`** (nhìn ra đường Bạch Đằng & sông Hàn) |
| **Trung tâm Hải Châu** (`trung-tam`) | `nha-cao-tang.glb` | `16.05650, 108.21950` | `0°` | **150 m** | **150 m** | **60–110 m** *(cụm 3–5 khối cao thấp xen kẽ)* | Gọn trong 1 ô phố trung tâm |
| **Ngũ Hành Sơn** (`ngu-hanh-son`) | `ngu-hanh-son.glb` | `16.00402, 108.26277` | `0°` | **280–320 m** | **220–260 m** | **90–120 m** *(cụm 3–5 ngọn đá vôi)* | Dàn trên đất liền, tránh tràn sang biển phía `+X` |
| **Biển Mỹ Khê** (`my-khe`) | `bien-my-khe.glb` *(tuỳ chọn)* | `16.06170, 108.24750` | `0°` | **80 m** | **60 m** | **18–25 m** *(dù, chòi cứu hộ, hàng dừa cách điệu)* | Có thể giữ SVG 2D nếu chưa cần 3D |

Đường bờ lấy theo lớp nước ở zoom 14 của [OpenFreeMap](https://openfreemap.org/quick_start/) từ [OpenStreetMap](https://www.openstreetmap.org/copyright). Hai mố vào đất khoảng 4 m. Hạ trụ 1,15–1,60 m và loại các mặt chìm để nền phẳng của MapLibre không vẽ móng trên sông. Lớp nhãn chỉ loại đúng tên cầu đã tải 3D thành công khi nhãn riêng hiện. Tên đường dẫn và đường ven sông vẫn do nền bản đồ hiển thị.

Đồi Sơn Trà là mô hình cục bộ minh họa. Hai nhóm `SonTraRelief` và `LinhUngArchitecture` cùng thay đổi cao độ trong khoảng zoom 12,5–15,5. Giữ nguyên tỉ lệ tượng và nhà. Bản đang dùng nặng 838.576 byte, có 28.133 tam giác. Tệp toàn cảnh cũ chỉ còn dùng để xem riêng.

Chạy `node --test frontend/test/landmark-grounding.test.mjs` với Node.js 24 để kiểm tra năm tệp đang dùng.

---

## 4. Quy tắc tỷ lệ để hiển thị đẹp trên góc nhìn bản đồ

1. **Độ cao mặt cầu sát mặt nước:**
   - Gầm dầm cầu nên ở **`y = 8 – 10 m`**, mặt đường ở **`y = 11 – 13 m`**.
   - Nếu dựng trụ quá cao (`> 20 m`), khi nhìn ở `pitch: 40°` mặt cầu bị nâng lệch lên phía Bắc so với nét đường trắng trên nền bản đồ và tạo cảm giác cầu "lơ lửng".
2. **Căn mố theo mép nước**
   - Căn đầu cầu theo lớp mặt nước và giữ khoảng nối trên đất khoảng 4 m. Các đoạn dẫn dài trên đất do đường 2D hiển thị.
   - Nên vát dốc nhẹ hai đầu mố cầu (chạm `y = 0`) để nối liền mặt đường phẳng khi xoay `360°`.
3. **Độ dày chi tiết mảnh:**
   - Ở zoom mặc định `13.4 – 14.5`, chi tiết đường kính `< 0.5 m` dễ bị vỡ răng cưa trên điện thoại. Dây văng, lan can, khung vòm nên làm dày **`0.8 – 1.5 m`**.
4. **Công trình điểm (chợ, chùa, toà nhà, núi):**
   - Nên có **đế/sân phẳng cao `0.5 – 1.5 m`** tại `y = 0` để bám chắc xuống nền bản đồ.
   - Có thể phóng nhẹ chiều cao **`1.1× – 1.3×`** thực tế để nổi khối rõ ở zoom `13.4` (riêng cầu phải giữ đúng chiều dài theo khoảng cách 2 bờ sông).

---

## 5. Ánh sáng, vật liệu & bảng màu đồng bộ Locavia

### Hệ thống ánh sáng sẵn có (`landmark-3d-layer.ts`)
Renderer dùng `THREE.SRGBColorSpace`, **không nạp HDR `envMap`**, với 3 đèn cố định:
- `HemisphereLight(0xfff9ec, 0x9ec5e6, 1.5)` — ánh sáng trời vàng kem + phản xạ xanh mặt sông.
- `DirectionalLight(0xfff2d6, 2.1)` tại `(160, 260, 140)` — nắng chính ấm.
- `DirectionalLight(0xd9ecff, 0.7)` tại `(-140, 110, -120)` — ánh sáng phụ làm mềm vùng tối.

### Quy chuẩn vật liệu Three.js
- Dùng **`THREE.MeshStandardMaterial`** màu phẳng (không cần texture ảnh) để file cực nhẹ và đồng bộ phong cách mô hình đất sét / giấy mỹ thuật.
- **`metalness: 0.0`** (tối đa `0.15`) · **`roughness: 0.80 – 0.90`**.
- **Tránh `metalness > 0.3`**: vì scene không có `envMap`, vật liệu kim loại cao sẽ phản xạ màu đen và bị xỉn tối.
- Giữ mặt hướng đúng ra ngoài (CCW), hạn chế bật `side: THREE.DoubleSide` trừ các chi tiết lá/tấm thật mỏng.

### Bảng màu tham chiếu (khớp `map-style.ts` & `globals.css`)

| Nhóm | Mã màu Hex | Dùng cho |
|---|---|---|
| Nền bản đồ *(tham khảo để chọn màu tương phản)* | `#fbeec4` đất · `#7cc8ef` sông · `#bfe29a` cây · `#ffffff` đường | Tránh trùng màu quá nhạt khiến công trình chìm vào nền |
| Điểm nhấn ấm thương hiệu | `#ee6846` / `#e8572a` (cam san hô) · `#ffc349` / `#ffb72b` (vàng nắng) | Tháp cầu, rồng vàng, dây văng, mái ngói nổi bật |
| Mặt đường & kết cấu | `#3b465e` (nhựa đường xám xanh) · `#fff1d8` (vạch kẻ) · `#ffca62` (dải phân cách) | Mặt cầu, làn xe |
| Vật liệu trung tính ấm | `#fff0ce` (kem sáng) · `#d8c9aa` (vỉa hè) · `#c9c4bc` (bê tông) · `#989da3` (đế trụ) | Lan can, trụ cầu, tường công trình, bậc thềm |
| Thiên nhiên | `#6dbb3c` / `#4f9a2a` (tán cây) · `#b8b2a6` / `#9c9689` (đá vôi) | Cây quanh chùa/chợ, Ngũ Hành Sơn |

---

## 6. Ngưỡng hiệu năng & kiểm tra file `.glb`

| Hạng mục | Khuyến nghị | Giới hạn cứng |
|---|---|---|
| Dung lượng mỗi file `.glb` | **`50 – 300 KB`** | `< 500 KB` (`scripts/check-clean.mjs` chặn file `> 1 MB`) |
| Số tam giác (triangles) | **`1.500 – 8.000`** / công trình | `< 15.000` |
| Số mesh (draw calls) | **`8 – 25` mesh** (gộp các khối cùng vật liệu bằng `mergeGeometries`) | `< 40` mesh |
| Texture ảnh nhúng | **`0`** (ưu tiên màu PBR phẳng) | Nếu thật sự cần, tối đa `512×512` WebP |

### Lệnh kiểm tra nhanh file `.glb` sau khi xuất
Chạy từ thư mục gốc repo (thay đường dẫn file tương ứng) để xác minh kích thước, `min.y >= 0`, số mesh và số tam giác:

```powershell
node -e "
const fs = require('fs');
const p = 'frontend/public/landmarks/cau-rong.glb';
const buf = fs.readFileSync(p);
const gltf = JSON.parse(buf.toString('utf8', 20, 20 + buf.readUInt32LE(12)));
let tris = 0, min = [1e9,1e9,1e9], max = [-1e9,-1e9,-1e9];
for (const m of gltf.meshes || []) for (const pr of m.primitives || []) {
  if (pr.indices != null) tris += gltf.accessors[pr.indices].count / 3;
  const a = gltf.accessors[pr.attributes.POSITION];
  for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], a.min[i]); max[i] = Math.max(max[i], a.max[i]); }
}
console.log({
  sizeKB: +(buf.length / 1024).toFixed(1),
  meshes: (gltf.meshes || []).length,
  tris: Math.round(tris),
  min: min.map(v => +v.toFixed(2)),
  max: max.map(v => +v.toFixed(2)),
  sizeXYZ: [0,1,2].map(i => +(max[i] - min[i]).toFixed(2)),
});
"
```

---

## 7. Cách gắn mô hình `.glb` mới vào bản đồ

### Cách tự động (khuyên dùng khi xuất từ `3D-Asset-Studio`)
Chạy lệnh theo dõi thư mục `C:\3D-Asset-Studio\storage\exports` (đổi đường dẫn qua biến `ASSETS_3D_EXPORT_DIR` nếu cần):

```powershell
npm run landmarks:watch   # theo dõi liên tục, tự copy .glb mới nhất & cập nhật bản đồ live
npm run landmarks:sync    # chỉ đồng bộ 1 lần rồi thoát
```

Script [`scripts/watch-3d-exports.mjs`](../scripts/watch-3d-exports.mjs) sẽ:
- Tự chọn phiên bản mới nhất (`-v2 > -v1`, so `mtime`) của mỗi `placement.id`, bỏ qua file `> 1 MB` (như `*-chi-tiet.glb`) và kiểm tra header `glTF`.
- Copy file `.glb` vào `frontend/public/landmarks/` và ghi [`landmarks-synced.json`](../frontend/src/components/map/landmarks-synced.json) kèm `hash` (`?v=<hash>`) để trình duyệt tự nạp lại bản mới ngay (không bị cache cũ).
- Giữ nguyên toạ độ/góc xoay đã căn tay cho các cột mốc có sẵn `model3d` trong `landmarks.ts`, đồng thời tự động gắn `model3d` cho cột mốc chưa có 3D hoặc thêm cột mốc mới có đủ `lat`/`lng`.

### Cách khai báo thủ công trong [`frontend/src/components/map/landmarks.ts`](../frontend/src/components/map/landmarks.ts)

```ts
{
  id: 'cau-rong',
  vi: 'Cầu Rồng',
  en: 'Dragon Bridge',
  lat: 16.06117,
  lng: 108.2279,
  image: '/landmarks/cau-rong.svg', // giữ làm fallback nếu lỗi WebGL/mạng
  emoji: '🐉',
  size: 120,
  model3d: {
    url: '/landmarks/cau-rong.glb',
    metersPerUnit: 1,       // dựng đúng 1 unit = 1 mét
    rotationDeg: 1.9,       // xoay trục +X khớp hướng cầu
    altitude: 0,
    minZoom: 12,
    // Tuỳ chọn (chỉ dùng khi cần chỉnh lại file cũ không theo tỷ lệ 1:1):
    // heightScale: 1,
    // widthScale: 1,
    // lowerDeck: { deckBottomY: 22, targetClearanceY: 5 },
  },
}
```

3. Chạy kiểm tra trước khi commit:
   ```powershell
   npm run lint
   npm run check:clean
   ```
   Sau đó mở `http://localhost:3000/vi`, bật nút **`360°`** góc phải dưới để xoay kiểm tra cả 4 phía và chế độ nhìn phẳng.
