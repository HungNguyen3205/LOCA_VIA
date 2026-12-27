import { APEC_PARK, EXHIBITION_CENTER, TIEN_SON_BRIDGE } from './comic-pilot';
import { ARCHITECTURE } from './architecture-sites';
import syncedRaw from './landmarks-synced.json';

/**
 * Cột mốc isometric đặt cố định trên bản đồ (thay cho khối nhà 3D tự động – dữ liệu OSM ở Đà Nẵng
 * không đầy đủ nên khối hiện chỗ có chỗ không). Nhóm tự chọn đặt cột mốc ở đâu → luôn đồng đều.
 *
 * - `image`: SVG isometric PROTOTYPE (nhóm thiết kế thay bằng bản hoàn chỉnh) trong public/landmarks/ (chưa có → emoji dự phòng).
 * - `size`: kích thước hiển thị (px) ở zoom 14; to/nhỏ theo mức phóng.
 * - `model3d`: mô hình 3D glTF/GLB thật; được tự động cập nhật hash/bổ sung từ `landmarks-synced.json` (sinh bởi `npm run landmarks:watch`).
 */
/** Cấu hình mô hình 3D glTF/GLB vẽ trực tiếp trên bản đồ qua Custom WebGL Layer */
export interface Landmark3DModel {
  /** Đường dẫn file .glb trong public/landmarks/ */
  url: string;
  /** Vật liệu comic và đường nét đã được tác giả dựng sẵn trong GLB. */
  bakedComic?: boolean;
  /** Số mét ngoài thực tế ứng với 1 đơn vị theo chiều dài (trục X) trong file 3D */
  metersPerUnit: number;
  /** Hệ số tỷ lệ chiều cao (trục Y) so với `metersPerUnit` (mặc định 1) */
  heightScale?: number;
  /** Hệ số tỷ lệ chiều rộng (trục Z) so với `metersPerUnit` (mặc định 1) */
  widthScale?: number;
  /** Góc xoay ngược chiều kim đồng hồ từ hướng Đông (độ), căn trục +X của model khớp hướng công trình */
  rotationDeg: number;
  /** Cao độ đặt chân model so với mặt đất/mặt nước (mét, mặc định 0) */
  altitude?: number;
  /** Mức zoom tối thiểu để hiển thị model 3D (mặc định 12 – đồng bộ với data-far) */
  minZoom?: number;
  /** Hạ thấp khoảng sáng gầm cầu (nén trụ dưới `deckBottomY` về `targetClearanceY` và hạ nguyên khối mặt cầu + tháp) */
  lowerDeck?: {
    deckBottomY: number;
    targetClearanceY: number;
  };
}

export interface Landmark {
  id: string;
  vi: string;
  en: string;
  lat: number;
  lng: number;
  image?: string;
  emoji: string;
  size: number;
  /** Tuỳ chọn: mô hình 3D thật (GLB); tải thành công thì thay icon 2D, chỉ dùng ảnh dự phòng khi có `image` */
  model3d?: Landmark3DModel;
}

export function isMapModel(lm: Landmark): lm is Landmark & { model3d: Landmark3DModel } {
  return Boolean(lm.model3d && (lm.model3d.bakedComic || lm.id.startsWith('cau-') || lm.id === 'hospital-building-3d'));
}

const BASE_LANDMARKS: Landmark[] = [
  {
    id: 'cong-vien-apec', vi: 'Công viên APEC', en: 'APEC Park',
    ...APEC_PARK, emoji: '🌳', size: 78,
    model3d: {
      url: '/landmarks/cong-vien-apec-da-nang.glb', bakedComic: true,
      metersPerUnit: 1.76, heightScale: 1.26, rotationDeg: -18.5, minZoom: 15,
    },
  },
  {
    id: 'trung-tam-trien-lam', vi: 'Trung tâm Hội chợ Triển lãm Đà Nẵng', en: 'Da Nang Exhibition and Fair Center',
    ...EXHIBITION_CENTER, emoji: '🏛️', size: 92,
    model3d: {
      url: '/landmarks/trung-tam-hoi-cho-trien-lam-da-nang.glb', bakedComic: true,
      metersPerUnit: 2.85, widthScale: 1.36, heightScale: 0.86, rotationDeg: -150, minZoom: 14,
    },
  },
  {
    id: 'cau-vuot-nga-ba-hue', vi: 'Cầu vượt Ngã Ba Huế', en: 'Nga Ba Hue Flyover',
    lng: 108.178836, lat: 16.062031, emoji: '🌉', size: 94,
    // Model -Z points along Điện Biên Phủ. The outer ring spans 75 model units.
    model3d: {
      url: '/landmarks/cau-vuot-nga-ba-hue.glb', bakedComic: true,
      metersPerUnit: 2, heightScale: 0.975, rotationDeg: -51.55, minZoom: 13.5,
    },
  },
  {
    id: 'trung-tam-hanh-chinh', vi: 'Trung tâm Hành chính Đà Nẵng', en: 'Da Nang Administrative Center',
    lng: 108.2229106, lat: 16.07699, image: '/landmarks/nha-cao-tang.svg', emoji: '🏙️', size: 84,
    model3d: {
      url: '/landmarks/danang-city-hall-graffiti-zine.glb', bakedComic: true,
      metersPerUnit: 5.5, heightScale: 1.37, rotationDeg: 6.5, minZoom: 14.5,
    },
  },
  {
    id: 'cung-the-thao-tien-son', vi: 'Cung Thể thao Tiên Sơn', en: 'Tien Son Sports Palace',
    lng: 108.2265612, lat: 16.0367742, image: '/landmarks/cung-tien-son.svg', emoji: '🏟️', size: 84,
    model3d: {
      url: '/landmarks/cung-the-thao-tien-son-danang.glb', bakedComic: true,
      metersPerUnit: 5.84, widthScale: 1.04, heightScale: 0.78, rotationDeg: 186.2, minZoom: 14.5,
    },
  },
  {
    id: 'cau-tien-son', vi: 'Cầu Tiên Sơn', en: 'Tien Son Bridge',
    ...TIEN_SON_BRIDGE, emoji: '🌉', size: 90,
    // Fit the 529 m deck to the two ends of the bridge in the road tiles.
    model3d: {
      url: '/landmarks/cau-tien-son.glb', bakedComic: true,
      metersPerUnit: 0.987, rotationDeg: 12.106, minZoom: 13.5,
    },
  },
  {
    id: 'cau-nguyen-van-troi', vi: 'Cầu Nguyễn Văn Trỗi', en: 'Nguyen Van Troi Bridge',
    lng: 108.2291164, lat: 16.05107585, emoji: '🌉', size: 90,
    model3d: {
      url: '/landmarks/cau-nguyen-van-troi-danang.glb', bakedComic: true,
      metersPerUnit: 2.631, widthScale: 0.44, heightScale: 0.66, rotationDeg: 7.986, minZoom: 13.5,
    },
  },
  {
    id: 'cau-rong',
    vi: 'Cầu Rồng',
    en: 'Dragon Bridge',
    // Cầu Rồng · nhịp dẫn khớp mép nước, đầu rồng hướng về Nguyễn Văn Linh.
    lat: 16.06115,
    lng: 108.2272,
    emoji: '🐉',
    size: 120,
    model3d: {
      url: '/landmarks/cau-rong.glb',
      metersPerUnit: 0.85,
      heightScale: 1.15,
      widthScale: 0.9,
      rotationDeg: 181.9,
      altitude: 0,
      minZoom: 12,
    },
  },
  {
    id: 'cau-song-han',
    vi: 'Cầu sông Hàn',
    en: 'Han River Bridge',
    // Cầu sông Hàn · nhịp quay giữ tỉ lệ, hai nhịp dẫn được căn riêng.
    lat: 16.07215,
    lng: 108.22684,
    emoji: '🌉',
    size: 96,
    model3d: {
      url: '/landmarks/cau-song-han.glb',
      metersPerUnit: 0.83,
      heightScale: 1.15,
      widthScale: 0.95,
      rotationDeg: 7.8,
      altitude: 0,
      minZoom: 12,
    },
  },
  {
    id: 'cau-tran-thi-ly',
    vi: 'Cầu Trần Thị Lý',
    en: 'Tran Thi Ly Bridge',
    // Cầu Trần Thị Lý · bờ xiên và hai đoạn dốc được xử lý sau khi hạ gầm.
    lat: 16.05018,
    lng: 108.2293,
    emoji: '🌉',
    size: 96,
    model3d: {
      url: '/landmarks/cau-tran-thi-ly.glb',
      metersPerUnit: 2.16,
      heightScale: 0.85,
      widthScale: 0.65,
      rotationDeg: 188.1,
      altitude: 0,
      minZoom: 12,
      lowerDeck: {
        deckBottomY: 22,
        targetClearanceY: 5,
      },
    },
  },
  {
    id: 'cau-thuan-phuoc',
    vi: 'Cầu Thuận Phước',
    en: 'Thuan Phuoc Bridge',
    // Cầu Thuận Phước · vị trí đặt là mốc đo, tâm nhịp dịch theo hai bờ.
    lat: 16.09534,
    lng: 108.22096,
    emoji: '🌉',
    size: 108,
    model3d: {
      url: '/landmarks/cau-thuan-phuoc.glb',
      metersPerUnit: 0.48,
      heightScale: 1.45,
      widthScale: 1.65,
      rotationDeg: 27.75,
      altitude: 0,
      minZoom: 12,
    },
  },
  {
    id: 'cho-han', vi: 'Chợ Hàn', en: 'Han Market',
    lng: 108.224245, lat: 16.068279, emoji: '🏬', size: 84,
    // Red arch (+Z) faces Bạch Đằng. The opposite entrance faces Trần Phú.
    model3d: {
      url: '/landmarks/cho-han-da-nang.glb', bakedComic: true,
      metersPerUnit: 3.03, widthScale: 1.38, heightScale: 0.98, rotationDeg: 84, minZoom: 15,
    },
  },
  {
    id: 'cho-con', vi: 'Chợ Cồn', en: 'Con Market',
    lng: 108.21448, lat: 16.06804, emoji: '🏬', size: 84,
    // Curved corner faces the intersection of Hùng Vương and Ông Ích Khiêm.
    model3d: {
      url: '/landmarks/cho-con-da-nang.glb', bakedComic: true,
      metersPerUnit: 5.65, widthScale: 0.72, heightScale: 0.56, rotationDeg: -79, minZoom: 15,
    },
  },
  { id: 'trung-tam', vi: 'Trung tâm Hải Châu', en: 'Hai Chau downtown', lat: 16.0565, lng: 108.2195, image: '/landmarks/nha-cao-tang.svg', emoji: '🏙️', size: 110 },
  { id: 'my-khe', vi: 'Biển Mỹ Khê', en: 'My Khe Beach', lat: 16.0617, lng: 108.2475, image: '/landmarks/bien-my-khe.svg', emoji: '🏖️', size: 90 },
  {
    id: 'linh-ung',
    vi: 'Chùa Linh Ứng',
    en: 'Linh Ung Pagoda',
    lat: 16.09969,
    lng: 108.27702,
    emoji: '🛕',
    size: 96,
    model3d: {
      url: '/landmarks/linh-ung-son-tra.glb',
      // The authored statue, tile details and hillside contours already carry their own shading.
      bakedComic: true,
      metersPerUnit: 1,
      rotationDeg: 0,
      altitude: 0,
      minZoom: 14,
    },
  },
  ...ARCHITECTURE,
];

interface SyncedLandmarkEntry {
  id: string;
  source?: string;
  hash?: string;
  lat?: number;
  lng?: number;
  vi?: string;
  en?: string;
  emoji?: string;
  size?: number;
  model3d: Landmark3DModel;
}

function withVersion(url: string, hash?: string): string {
  if (!hash) return url;
  const base = url.split('?')[0];
  return `${base}?v=${hash}`;
}

function titleFromId(id: string): string {
  return id
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

/** Ánh xạ id từ file export về id chuẩn trong BASE_LANDMARKS để tránh hiện 2 cột mốc trùng nhau */
const SYNC_ID_ALIASES: Record<string, string> = {
  'chua-linh-ung': 'linh-ung',
};

const rawSynced = syncedRaw as Record<string, SyncedLandmarkEntry>;
const syncedMap: Record<string, SyncedLandmarkEntry> = {};
for (const entry of Object.values(rawSynced)) {
  const canonicalId = SYNC_ID_ALIASES[entry.id] ?? entry.id;
  syncedMap[canonicalId] = { ...entry, id: canonicalId };
}
const knownIds = new Set(BASE_LANDMARKS.map((lm) => lm.id));

/**
 * Gộp danh sách cột mốc đã căn tay với `landmarks-synced.json` (tự động cập nhật từ thư mục export 3D):
 * - Cột mốc đã có `model3d` căn tay → giữ nguyên toạ độ/góc xoay đã kiểm chứng, chỉ gắn `?v=<hash>` để trình duyệt tự nạp bản `.glb` mới nhất.
 * - Cột mốc có sẵn nhưng chưa có `model3d` (vd. Biển Mỹ Khê…) → tự gắn `model3d` từ bản export mới.
 * - Cột mốc hoàn toàn mới xuất hiện trong thư mục export → tự thêm lên bản đồ nếu có đủ `lat`/`lng`.
 */
export const LANDMARKS: Landmark[] = [
  ...BASE_LANDMARKS.map((lm) => {
    const synced = syncedMap[lm.id];
    if (!synced) return lm;
    if (lm.model3d) {
      return {
        ...lm,
        model3d: { ...lm.model3d, url: withVersion(lm.model3d.url, synced.model3d.url === lm.model3d.url ? synced.hash : undefined) },
      };
    }
    return {
      ...lm,
      lat: synced.lat ?? lm.lat,
      lng: synced.lng ?? lm.lng,
      model3d: { ...synced.model3d, url: withVersion(synced.model3d.url, synced.hash) },
    };
  }),
  ...Object.values(syncedMap)
    .filter((entry) => !knownIds.has(entry.id) && typeof entry.lat === 'number' && typeof entry.lng === 'number')
    .map(
      (entry): Landmark => ({
        id: entry.id,
        vi: entry.vi ?? titleFromId(entry.id),
        en: entry.en ?? titleFromId(entry.id),
        lat: entry.lat!,
        lng: entry.lng!,
        image: entry.id.startsWith('cau-') ? undefined : `/landmarks/${entry.id}.svg`,
        emoji: entry.emoji ?? '🏛️',
        size: entry.size ?? 96,
        model3d: { ...entry.model3d, url: withVersion(entry.model3d.url, entry.hash) },
      }),
    ),
];
