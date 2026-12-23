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
  image: string;
  emoji: string;
  size: number;
  /** Tuỳ chọn: mô hình 3D thật (GLB); tải thành công thì thay icon 2D, lỗi tự rơi về `image` */
  model3d?: Landmark3DModel;
}

const BASE_LANDMARKS: Landmark[] = [
  {
    id: 'cau-rong',
    vi: 'Cầu Rồng',
    en: 'Dragon Bridge',
    // Cầu Rồng · nhịp dẫn khớp mép nước, đầu rồng hướng về Nguyễn Văn Linh.
    lat: 16.06115,
    lng: 108.2272,
    image: '/landmarks/cau-rong.svg',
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
    image: '/landmarks/cau-song-han.svg',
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
    image: '/landmarks/cau-tran-thi-ly.svg',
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
    image: '/landmarks/cau-song-han.svg',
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
  { id: 'cho-han', vi: 'Chợ Hàn', en: 'Han Market', lat: 16.0682, lng: 108.2243, image: '/landmarks/cho-han.svg', emoji: '🏬', size: 84 },
  { id: 'trung-tam', vi: 'Trung tâm Hải Châu', en: 'Hai Chau downtown', lat: 16.0565, lng: 108.2195, image: '/landmarks/nha-cao-tang.svg', emoji: '🏙️', size: 110 },
  { id: 'my-khe', vi: 'Biển Mỹ Khê', en: 'My Khe Beach', lat: 16.0617, lng: 108.2475, image: '/landmarks/bien-my-khe.svg', emoji: '🏖️', size: 90 },
  {
    id: 'linh-ung',
    vi: 'Chùa Linh Ứng',
    en: 'Linh Ung Pagoda',
    lat: 16.09969,
    lng: 108.27702,
    image: '/landmarks/linh-ung.svg',
    emoji: '🛕',
    size: 96,
    model3d: {
      url: '/landmarks/linh-ung-son-tra.glb',
      metersPerUnit: 1,
      rotationDeg: 0,
      altitude: 0,
      minZoom: 12,
    },
  },
  { id: 'ngu-hanh-son', vi: 'Ngũ Hành Sơn', en: 'Marble Mountains', lat: 16.0034, lng: 108.2637, image: '/landmarks/ngu-hanh-son.svg', emoji: '⛰️', size: 110 },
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
 * - Cột mốc có sẵn nhưng chưa có `model3d` (vd. Chợ Hàn, Chùa Linh Ứng…) → tự gắn `model3d` từ bản export mới.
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
        image: `/landmarks/${entry.id}.svg`,
        emoji: entry.emoji ?? '🏛️',
        size: entry.size ?? 96,
        model3d: { ...entry.model3d, url: withVersion(entry.model3d.url, entry.hash) },
      }),
    ),
];
