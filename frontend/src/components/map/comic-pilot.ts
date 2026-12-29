import type { Map as LibreMap, GeoJSONSource } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { PlaceSummary, GeoPoint } from '@locavia/shared';

export function inPilot({ lng, lat }: GeoPoint) {
  return lng >= 108.213 && lng <= 108.225 && lat >= 16.082 && lat <= 16.097;
}

/** Bờ Đông (trục Phạm Văn Đồng – Ngô Quyền – Trần Hưng Đạo – Sơn Trà) đồng bộ theo chuẩn Comic Giai đoạn 1 */
export function inEastBank({ lng, lat }: GeoPoint) {
  return lng >= 108.228 && lng <= 108.252 && lat >= 16.054 && lat <= 16.085;
}

/** Toàn bộ các khu đã đồng bộ sticker 2.5D + Focus Pop chuẩn Comic Zine (Thuận Phước + Bờ Đông Sơn Trà) */
export function inComicZone(point: GeoPoint) {
  return inPilot(point) || inEastBank(point);
}

type Mark = [string, number, number, number?, ('district' | 'zone')?];
function points(marks: Mark[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: marks.map(([icon, lng, lat, angle = 0, tier]) => ({
      type: 'Feature',
      properties: tier ? { icon, angle, tier } : { icon, angle },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    })),
  };
}

/** 1 Sprite Atlas duy nhất (4 icon nét mực 2D) rải dọc vỉa hè Hồ Điều Hòa – Như Nguyệt và Bờ Đông (Phạm Văn Đồng – Ngô Quyền – Trần Hưng Đạo) */
export const PILOT_DOODLES: readonly Mark[] = [
  // Giai đoạn 1: Hồ Điều Hòa & Đường Như Nguyệt
  ['stools', 108.216322, 16.090926], ['tree', 108.21662, 16.09093],
  ['cart', 108.216976, 16.090652], ['tree', 108.216312, 16.090615],
  ['bike', 108.21694, 16.090421], ['tree', 108.216156, 16.090436],
  ['stools', 108.216727, 16.090314], ['stools', 108.21728, 16.09062],
  ['bike', 108.217555, 16.091033], ['bike', 108.21865, 16.09088],
  ['tree', 108.21922, 16.09095], ['cart', 108.218361, 16.091302],
  ['tree', 108.217437, 16.092443], ['tree', 108.217797, 16.092145],
  ['stools', 108.21892, 16.08754], ['cart', 108.22061, 16.08663],
  // Giai đoạn 2: Bờ Đông – Trần Hưng Đạo quanh Cầu Sông Hàn, Phạm Văn Đồng & Ngô Quyền
  ['tree', 108.22895, 16.07335], ['stools', 108.22905, 16.07185],
  ['cart', 108.22915, 16.07065], ['bike', 108.229, 16.0741],
  ['tree', 108.23185, 16.07275], ['stools', 108.2333, 16.07215],
  ['bike', 108.2351, 16.0714], ['cart', 108.2371, 16.07068],
  ['tree', 108.2389, 16.07045], ['bike', 108.23155, 16.0702],
  ['tree', 108.2309, 16.0745], ['stools', 108.2323, 16.0758],
];

/** Stencil tên quận hiện ngay ở ngưỡng toàn cảnh (zoom < 14) */
export const PILOT_DISTRICT_STAMPS: readonly Mark[] = [
  ['HẢI CHÂU', 108.2182, 16.0672, -14, 'district'],
  ['SƠN TRÀ', 108.2348, 16.0742, -12, 'district'],
];

/** Stencil chi tiết từng khu nhỏ bung ra từ ngưỡng zoom >= 15.5 */
export const PILOT_ZONE_STAMPS: readonly Mark[] = [
  ['HẢI CHÂU', 108.216548, 16.091512, -15, 'zone'],
  ['HẺM BÍ MẬT', 108.217604, 16.090842, -13, 'zone'],
  ['KHU ĂN ĐÊM', 108.21818, 16.09131, -18, 'zone'],
];

/** Toàn bộ chữ Graffiti / Stencil nằm bẹt trên mặt đất (tên quận + khu chi tiết) */
export const PILOT_GROUND_STAMPS: readonly Mark[] = [
  ...PILOT_DISTRICT_STAMPS,
  ...PILOT_ZONE_STAMPS,
];

// Map illustration only. Local +X follows the promenade north, +Z faces the river.
export const NHU_NGUYET_CARTS = {
  id: 'nhu-nguyet-carts',
  lng: 108.223573, lat: 16.08226,
  extent: [108.22350, 16.08199, 108.22366, 16.08254] as [number, number, number, number],
  model3d: {
    url: '/landmarks/nhu-nguyet-carts.glb', bakedComic: true,
    metersPerUnit: 1, rotationDeg: 95.65, minZoom: 16.5,
  },
};

// One local card for the entire row, not ten individual restaurant records.
export const CART_PLACE: PlaceSummary = {
  id: 'preview-ca-vien-chien-nhu-nguyet',
  name: 'Cá viên chiên Như Nguyệt',
  nameEn: 'Như Nguyệt Fried Fish Balls',
  address: 'Đường Như Nguyệt, gần đường Đống Đa',
  district: 'Hải Châu',
  location: { lng: NHU_NGUYET_CARTS.lng, lat: NHU_NGUYET_CARTS.lat },
  dishType: 'ca-vien-chien',
  mealCategory: 'an-vat',
  placeType: 'xe-day',
  signatureDish: 'Cá viên chiên',
};

// Midpoint of the two carriageways on OpenFreeMap, distinct from the sports palace.
export const TIEN_SON_BRIDGE = { lng: 108.23568061, lat: 16.03537344 };

// Centres of the pavilion roof and the main exhibition hall, not the park entrances.
export const APEC_PARK = { lng: 108.223248, lat: 16.058079 };
export const EXHIBITION_CENTER = { lng: 108.217306, lat: 16.021915 };

export type LandmarkCalloutTone = 'bridge' | 'landmark' | 'beach' | 'nature';

export interface LandmarkCallout {
  /** Vertical offset in pixels at zoom 16 for taller architectural silhouettes. */
  lift?: number;
  minZoom?: number;
  maxZoom?: number;
  id: string;
  label: string;
  lng: number;
  lat: number;
  tone: LandmarkCalloutTone;
  /** Hướng cong mũi tên vẽ tay chỉ vào công trình */
  dir: 'left' | 'right';
}

/**
 * Thẻ chú thích công trình nổi (3D-pop floating Comic plaque + mũi tên cong vẽ tay)
 * thay cho các icon isometric 2D cũ (Chợ Hàn, Biển Mỹ Khê, Chùa Linh Ứng, Ngũ Hành Sơn...) và gắn nhãn nổi cho các cây cầu.
 */
const regionalCallouts: readonly LandmarkCallout[] = [
  { id: 'callout-cau-hoa-xuan', label: 'CẦU HÒA XUÂN', lng: 108.2230469, lat: 16.0243192, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-nguyen-tri-phuong', label: 'CẦU NGUYỄN TRI PHƯƠNG', lng: 108.2140395, lat: 16.0152686, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-cam-le', label: 'CẦU CẨM LỆ', lng: 108.2068146, lat: 16.0091424, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-do', label: 'CẦU ĐỎ', lng: 108.1910459, lat: 15.9993519, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-nam-o', label: 'CẦU NAM Ô', lng: 108.122666, lat: 16.121548, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-khue-dong', label: 'CẦU KHUÊ ĐÔNG', lng: 108.2293825, lat: 16.0013264, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-trung-luong', label: 'CẦU TRUNG LƯƠNG', lng: 108.2351655, lat: 16.0151304, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-hoa-phuoc', label: 'CẦU HÒA PHƯỚC', lng: 108.2171061, lat: 15.9690138, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-vang', label: 'CẦU VÀNG', lng: 107.9964184, lat: 15.9950878, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-cu-de', label: 'CẦU CU ĐÊ', lng: 108.0293268, lat: 16.1370286, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-vuot-hoa-cam', label: 'CẦU VƯỢT HÒA CẦM', lng: 108.1928778, lat: 16.0142003, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-co-co', label: 'CẦU CỔ CÒ', lng: 108.265941, lat: 15.9834959, tone: 'bridge', dir: 'left' },
];
const regionalIcons = regionalCallouts.map(c => c.id);
export const REGIONAL_BRIDGE_LABELS = new Set(regionalCallouts.map(c => c.label));

export const COMIC_LANDMARK_CALLOUTS: readonly LandmarkCallout[] = [
  { id: 'callout-apec', label: 'CÔNG VIÊN APEC', ...APEC_PARK, tone: 'nature', dir: 'left' },
  { id: 'callout-trien-lam', label: 'HỘI CHỢ TRIỂN LÃM', ...EXHIBITION_CENTER, tone: 'landmark', dir: 'right' },
  { id: 'callout-nga-ba-hue', label: 'CẦU VƯỢT NGÃ BA HUẾ', lng: 108.178836, lat: 16.062031, tone: 'bridge', dir: 'right' },
  ...regionalCallouts,
  { id: 'callout-cau-tien-son', label: 'CẦU TIÊN SƠN', ...TIEN_SON_BRIDGE, tone: 'bridge', dir: 'left' },
  { id: 'callout-nguyen-van-troi', label: 'CẦU NGUYỄN VĂN TRỖI', lng: 108.2291164, lat: 16.05107585, tone: 'bridge', dir: 'right' },
  { id: 'callout-tien-son', label: 'CUNG TIÊN SƠN', lng: 108.2265612, lat: 16.0367742, tone: 'landmark', dir: 'left' },
  { id: 'callout-cau-rong', label: 'CẦU RỒNG', lng: 108.2272, lat: 16.06115, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-song-han', label: 'CẦU SÔNG HÀN', lng: 108.22684, lat: 16.07215, tone: 'bridge', dir: 'right' },
  { id: 'callout-cau-tran-thi-ly', label: 'CẦU TRẦN THỊ LÝ', lng: 108.2293, lat: 16.05018, tone: 'bridge', dir: 'left' },
  { id: 'callout-cau-thuan-phuoc', label: 'CẦU THUẬN PHƯỚC', lng: 108.22096, lat: 16.09534, tone: 'bridge', dir: 'left' },
  { id: 'callout-cho-han', label: 'CHỢ HÀN', lng: 108.224245, lat: 16.068279, tone: 'landmark', dir: 'left' },
  { id: 'callout-cho-con', label: 'CHỢ CỒN', lng: 108.21448, lat: 16.06804, tone: 'landmark', dir: 'right' },
  { id: 'callout-bien-my-khe', label: 'BIỂN MỸ KHÊ', lng: 108.2475, lat: 16.0617, tone: 'beach', dir: 'right' },
  { id: 'callout-cong-vien-bien-dong', label: 'CÔNG VIÊN BIỂN ĐÔNG', lng: 108.2468, lat: 16.0708, tone: 'beach', dir: 'right' },
  { id: 'callout-chua-linh-ung', label: 'CHÙA LINH ỨNG', lng: 108.27702, lat: 16.09969, tone: 'landmark', dir: 'right' },
  { id: 'callout-ngu-hanh-son', label: 'NGŨ HÀNH SƠN', lng: 108.263527, lat: 16.0043044, minZoom: 12, maxZoom: 16, lift: 135, tone: 'nature', dir: 'right' },
];

/** Từ tượng thanh Comic SFX trang trí trên các ô phố dân cư có cụm quán ăn (nhường chỗ khi có cụm quán thật gần hơn 95 m) */
export const PILOT_AMBIENT_SFX: readonly Mark[] = [
  ['XÈO XÈO!', 108.21655, 16.08945, -10],
  ['THƠM NỨC!', 108.21852, 16.09038, 8],
  ['RỘP RỘP!', 108.21762, 16.08858, -8],
  ['XÌ XỤP!', 108.21868, 16.08848, 9],
  // Bờ Đông: Phạm Văn Đồng – Ngô Quyền
  ['THƠM NỨC!', 108.2364, 16.0714, -7],
  ['XÈO XÈO!', 108.2328, 16.0695, 8],
  // Lõi trung tâm Hải Châu (zoom >= 15.5)
  ['XÌ XỤP!', 108.2202, 16.0732, -9],
  ['RỘP RỘP!', 108.2215, 16.0645, 7],
];

/** Cụm sticker minh họa ẩm thực Bờ Đông (Hải sản, Bánh xèo, Chè) – trang trí bản đồ, tự ẩn khi có quán thật trong bán kính 110 m */
export const EAST_BANK_STICKERS: readonly Mark[] = [
  ['hai-san', 108.2342, 16.0719],
  ['hai-san', 108.2386, 16.0706],
  ['banh-xeo', 108.2323, 16.0706],
  ['banh-xeo', 108.2335, 16.0734],
  ['che', 108.2314, 16.0738],
  ['che', 108.2298, 16.0713],
];

const effects: Record<string, string> = {
  'banh-xeo': 'XÈO XÈO!',
  'bun-thit-nuong': 'THƠM NỨC!',
  'banh-trang-kep': 'RỘP RỘP!',
  'mi-quang': 'XÌ XỤP!',
  'bun-cha-ca': 'XÌ XỤP!',
  'hai-san': 'THƠM NỨC!',
};

const SFX_TILTS = [-10, 8, -8, 10] as const;

function approxMeters(aLng: number, aLat: number, bLng: number, bLat: number) {
  return Math.hypot((aLng - bLng) * 106_900, (aLat - bLat) * 111_200);
}

export function foodSoundMarks(places: PlaceSummary[]) {
  // One print per neighbourhood of nearby eateries; decorative residential-block SFX fill
  // uncovered pilot & East Bank blocks without inventing eatery records.
  const local = places.filter(p => inComicZone(p.location)).sort((a, b) => a.id.localeCompare(b.id));
  const used = new Set<string>();
  const marks: Mark[] = [];
  for (const p of local) {
    const word = effects[p.iconKey ?? p.dishType ?? ''];
    if (!word || used.has(p.id)) continue;
    const neighbours = local.filter(q => approxMeters(q.location.lng, q.location.lat, p.location.lng, p.location.lat) < 90);
    if (neighbours.length < 2) continue;
    neighbours.forEach(q => used.add(q.id));
    marks.push([word, p.location.lng, p.location.lat, SFX_TILTS[marks.length % SFX_TILTS.length]]);
  }
  for (const ambient of PILOT_AMBIENT_SFX) {
    const covered = marks.some(([, lng, lat]) => approxMeters(lng, lat, ambient[1], ambient[2]) < 95);
    if (!covered) marks.push(ambient);
  }
  return points(marks);
}

/** Trả GeoJSON cụm sticker trang trí Bờ Đông (Hải sản, Bánh xèo, Chè), tự nhường chỗ cho quán thật gần < 110 m. */
export function eastBankStickerMarks(places: PlaceSummary[]) {
  const realEast = places.filter(p => inEastBank(p.location));
  const marks = EAST_BANK_STICKERS.filter(([, lng, lat]) =>
    !realEast.some(p => approxMeters(p.location.lng, p.location.lat, lng, lat) < 110));
  return points(marks);
}

// At overview scale a single tap should still identify a real restaurant. Group
// overlapping thumbnails in screen space so pitch and rotation are accounted for.
export function buildComicLodItems(
  places: PlaceSummary[],
  zoom: number,
  project: (location: GeoPoint) => { x: number; y: number },
  viewport: { width: number; height: number },
) {
  const compact = zoom < 15.5;
  const width = viewport.width < 600 ? 80 : 94;
  const height = viewport.width < 600 ? 68 : 82;
  const items: { place: PlaceSummary; x: number; y: number }[] = [];
  for (const place of places) {
    const { x, y } = project(place.location);
    if (x < -width || y < 0 || x > viewport.width + width || y > viewport.height + height) continue;
    if (compact && items.some(item => Math.abs(x - item.x) < width && Math.abs(y - item.y) < height)) continue;
    items.push({ place, x, y });
  }
  return items.map(item => item.place);
}

const GEN_Z_CAPTIONS_VI = [
  'VIEW SÔNG CHILL!',
  'QUÁN HẺM NGON ĐIÊN!',
  'NGON XỈU UP XỈU DOWN!',
  'CHUẨN GU ĐÀ NẴNG!',
] as const;

const GEN_Z_CAPTIONS_EN = [
  'CHILL RIVER VIEW!',
  'HIDDEN ALLEY GEM!',
  'CRAZY GOOD BITE!',
  'PURE DA NANG VIBE!',
] as const;

const DISH_CAPTIONS: Record<string, { vi: string; en: string }> = {
  'banh-xeo': { vi: 'GIÒN RỤM ĐỈNH NÓC!', en: 'CRISPY PERFECTION!' },
  'banh-trang-kep': { vi: 'RỘP RỘP CUỐN ĐIÊN!', en: 'ADDICTIVE CRUNCH!' },
  'mi-quang': { vi: 'XÌ XỤP HẾT NƯỚC CHẤM!', en: 'SLURP-WORTHY BOWL!' },
  'bun-cha-ca': { vi: 'NƯỚC DÙNG NGỌT LỊM!', en: 'RICH BROTH HIT!' },
  'bun-thit-nuong': { vi: 'THƠM NỨC CẢ PHỐ!', en: 'SMOKY GRILL HIT!' },
  'hai-san': { vi: 'HẢI SẢN TƯƠI ĐỈNH!', en: 'FRESH SEAFOOD HIT!' },
  'ca-phe': { vi: 'CHILL HẾT NẤC!', en: 'PURE CHILL VIBES!' },
  'che': { vi: 'MÁT LẠNH GIẢI NHIỆT!', en: 'SWEET COOL DOWN!' },
};

function hashText(input: string) {
  let h = 0;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) >>> 0;
  return h;
}

/** Câu pop ngắn phong cách truyện tranh Gen Z cho khung nổ gai Focus Pop (ưu tiên vị trí bờ sông / hẻm / Sơn Trà / loại món) */
export function pilotPopCaption(
  place: Pick<PlaceSummary, 'id' | 'address' | 'dishType' | 'iconKey' | 'location'>,
  locale: 'vi' | 'en',
): string {
  const key = place.iconKey ?? place.dishType ?? '';
  if (inEastBank(place.location) && key === 'hai-san') {
    return locale === 'vi' ? 'HẢI SẢN SƠN TRÀ ĐỈNH!' : 'TOP SON TRA SEAFOOD!';
  }
  if (place.location.lng >= 108.2185 && place.location.lng <= 108.2305) {
    return locale === 'vi' ? 'VIEW SÔNG CHILL!' : 'CHILL RIVER VIEW!';
  }
  if (/\b(kiệt|hẻm|ngõ|k\d+)/i.test(place.address ?? '')) {
    return locale === 'vi' ? 'QUÁN HẺM NGON ĐIÊN!' : 'HIDDEN ALLEY GEM!';
  }
  if (key && Object.hasOwn(DISH_CAPTIONS, key)) {
    return DISH_CAPTIONS[key][locale];
  }
  const pool = locale === 'vi' ? GEN_Z_CAPTIONS_VI : GEN_Z_CAPTIONS_EN;
  return pool[hashText(place.id) % pool.length];
}

function print(words: string[], arrow: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = arrow ? 368 : 272;
  canvas.height = words.length > 1 ? 150 : 104;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.transform(1, -0.075, -0.12, 1, 0, 0);
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-be-vietnam') || 'Arial';
  ctx.font = '900 ' + (words.length > 1 ? 46 : 52) + 'px ' + family + ', sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const maxWidth = canvas.width - (arrow ? 80 : 28);
  for (const [i, word] of words.entries()) {
    const y = (i - (words.length - 1) / 2) * 44;
    if (arrow) {
      // Stencil nổi nhẹ khỏi mặt nền với bóng lệch mực + viền giấy sáng
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#FFF6E0';
      ctx.strokeText(word, 14, y, maxWidth);
      ctx.fillStyle = 'rgba(20, 20, 20, 0.24)';
      ctx.fillText(word, 18, y + 5, maxWidth);
      ctx.fillStyle = '#18141E';
      ctx.fillText(word, 14, y, maxWidth);
    } else {
      // Comic SFX: hard black ink drop shadow + thick ink contour + vibrant yellow fill + pop accent.
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#141414';
      ctx.strokeText(word, 5, y + 5, maxWidth);
      ctx.strokeText(word, 0, y, maxWidth);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#FF2E7E';
      ctx.strokeText(word, 0, y, maxWidth);
      ctx.fillStyle = '#FFE033';
      ctx.fillText(word, 0, y, maxWidth);
    }
  }
  if (arrow) {
    ctx.strokeStyle = '#141414';
    ctx.fillStyle = '#141414';
    ctx.lineWidth = 5;
    const x = -canvas.width / 2 + 12;
    ctx.beginPath();
    ctx.moveTo(x + 42, -14);
    ctx.quadraticCurveTo(x + 32, 10, x, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 2, 12);
    ctx.lineTo(x + 13, 1);
    ctx.lineTo(x + 9, 12);
    ctx.lineTo(x + 15, 21);
    ctx.fill();
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

const CALLOUT_THEMES: Record<LandmarkCalloutTone, { bg: string; stripe: string; text: string }> = {
  bridge: { bg: '#FFE033', stripe: '#FF2E7E', text: '#141414' },
  landmark: { bg: '#FFF6E0', stripe: '#FF2E7E', text: '#141414' },
  beach: { bg: '#FFF6E0', stripe: '#3FC5E8', text: '#141414' },
  nature: { bg: '#FFF6E0', stripe: '#8CE64C', text: '#141414' },
};

/**
 * Vẽ thẻ công trình nổi 3D-pop phong cách Comic Zine:
 * biển chữ nghiêng nhẹ có bóng cứng đen lệch + dải nhấn màu + mũi tên cong vẽ tay chỉ xuống chấm neo trên mặt đất.
 */
function drawLandmarkCallout(callout: LandmarkCallout) {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-be-vietnam') || 'Arial';
  const font = `italic 900 30px ${family}, sans-serif`;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  ctx.font = font;
  const textW = Math.ceil(ctx.measureText(callout.label).width);
  const padX = 22;
  const stripeW = 14;
  const boxW = Math.max(150, textW + padX * 2 + stripeW);
  const boxH = 54;
  const arrowH = 44;
  canvas.width = boxW + 52;
  canvas.height = boxH + arrowH + 26;

  const theme = CALLOUT_THEMES[callout.tone];
  const anchorX = canvas.width / 2;
  const anchorY = canvas.height - 10;
  const boxX = (canvas.width - boxW) / 2 + (callout.dir === 'left' ? -8 : 8);
  const boxY = 10;

  // 1. Bóng tiếp xúc mờ sát mặt bản đồ ngay chân mũi tên -> tạo hiệu ứng biển chữ bay nổi lên hẳn.
  ctx.save();
  ctx.fillStyle = 'rgba(20, 20, 20, 0.24)';
  ctx.beginPath();
  ctx.ellipse(anchorX, anchorY, 16, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. Chấm neo công trình + mũi tên cong vẽ tay chỉ từ biển nổi xuống đúng vị trí công trình.
  const startX = callout.dir === 'left' ? boxX + boxW * 0.42 : boxX + boxW * 0.58;
  const startY = boxY + boxH - 2;
  const ctrlX = callout.dir === 'left' ? anchorX - 24 : anchorX + 24;
  const ctrlY = startY + arrowH * 0.56;

  ctx.strokeStyle = '#FFF6E0';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, anchorX, anchorY - 7);
  ctx.stroke();

  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(startX, startY);
  ctx.quadraticCurveTo(ctrlX, ctrlY, anchorX, anchorY - 7);
  ctx.stroke();

  // Đầu mũi tên vẽ tay
  ctx.fillStyle = '#141414';
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY - 2);
  ctx.lineTo(anchorX - 9, anchorY - 16);
  ctx.lineTo(anchorX + 9, anchorY - 16);
  ctx.closePath();
  ctx.fill();

  // Chấm tròn màu nổi tại điểm neo công trình
  ctx.fillStyle = theme.stripe;
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(anchorX, anchorY, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // 3. Biển chữ Comic nổi 3D (nghiêng nhẹ -2.5° + bóng cứng lệch +6/+7px)
  ctx.save();
  ctx.translate(boxX + boxW / 2, boxY + boxH / 2);
  ctx.rotate(callout.dir === 'left' ? -0.04 : 0.04);
  const bx = -boxW / 2;
  const by = -boxH / 2;

  // Bóng khối cứng đen tạo độ dày nổi
  ctx.fillStyle = '#141414';
  ctx.fillRect(bx + 7, by + 7, boxW, boxH);

  // Mặt thẻ chính + dải màu nhấn bên trái
  ctx.fillStyle = theme.bg;
  ctx.fillRect(bx, by, boxW, boxH);
  ctx.fillStyle = theme.stripe;
  ctx.fillRect(bx, by, stripeW, boxH);

  // Vạch sáng trắng phía trên tạo cảm giác thẻ nhựa/giấy nổi
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(bx + stripeW + 3, by + 3, boxW - stripeW - 6, 6);

  // Đường ngăn dải màu & viền mực đen dày
  ctx.strokeStyle = '#141414';
  ctx.lineWidth = 4;
  ctx.strokeRect(bx, by, boxW, boxH);
  ctx.beginPath();
  ctx.moveTo(bx + stripeW, by);
  ctx.lineTo(bx + stripeW, by + boxH);
  ctx.stroke();

  // Chữ in hoa Comic sắc nét
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.text;
  ctx.fillText(callout.label, stripeW / 2, 2, boxW - stripeW - 18);
  ctx.restore();

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

const EAST_BANK_STICKER_KEYS = ['hai-san', 'banh-xeo', 'che'] as const;

export function addPilotArt(map: LibreMap, places: PlaceSummary[], sites: readonly LandmarkCallout[] = []) {
  const before = map.getLayer('comic-streets') ? 'comic-streets' : undefined;
  for (const words of [['HẢI CHÂU'], ['HẺM', 'BÍ MẬT'], ['KHU', 'ĂN ĐÊM'], ['SƠN TRÀ']]) {
    map.addImage(words.join(' '), print(words, true), { pixelRatio: 2 });
  }
  for (const effect of new Set(Object.values(effects))) {
    map.addImage(effect, print([effect], false), { pixelRatio: 2 });
  }
  map.addSource('pilot-lettering', { type: 'geojson', data: points([...PILOT_GROUND_STAMPS]) });
  // Ngưỡng 1 (zoom < 14 trở lên): Stencil tên quận HẢI CHÂU, SƠN TRÀ luôn rõ trên nền bản đồ thoáng.
  map.addLayer({
    id: 'pilot-district-stencils',
    type: 'symbol',
    source: 'pilot-lettering',
    filter: ['==', ['get', 'tier'], 'district'],
    minzoom: 11.5,
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-rotate': ['get', 'angle'],
      'icon-padding': 4,
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 11.5, 0.42, 13.5, 0.56, 15.5, 0.72, 17.5, 0.94],
    },
    paint: {
      'icon-opacity': ['interpolate', ['linear'], ['zoom'], 11.5, 0, 12.2, 0.94],
    },
  }, before);

  // Ngưỡng 3 (zoom >= 15.5): Stencil khu chi tiết (HẺM BÍ MẬT, KHU ĂN ĐÊM...)
  map.addLayer({
    id: 'pilot-ground-prints',
    type: 'symbol',
    source: 'pilot-lettering',
    filter: ['==', ['get', 'tier'], 'zone'],
    minzoom: 15.5,
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-rotate': ['get', 'angle'],
      'icon-padding': 2,
      'icon-rotation-alignment': 'map',
      'icon-pitch-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 15.5, 0.52, 17.3, 0.87, 19, 1.15],
    },
    paint: {
      'icon-opacity': ['interpolate', ['linear'], ['zoom'], 15.5, 0, 15.9, 0.96],
    },
  }, before);

  // Ngưỡng 3 (zoom >= 15.5): Từ tượng thanh Comic SFX (ẩn hoàn toàn dưới zoom 15.5)
  map.addSource('pilot-food-sounds', { type: 'geojson', data: foodSoundMarks(places) });
  map.addLayer({
    id: 'pilot-food-sounds',
    type: 'symbol',
    source: 'pilot-food-sounds',
    minzoom: 15.5,
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-rotate': ['get', 'angle'],
      'icon-size': ['interpolate', ['linear'], ['zoom'], 15.5, 0.54, 16.8, 0.76, 18.5, 0.95],
      'icon-offset': [0, -18],
      'icon-padding': 10,
    },
    paint: {
      'icon-opacity': ['interpolate', ['linear'], ['zoom'], 15.5, 0, 15.9, 1],
    },
  }, before);

  // Thẻ công trình nổi 3D-pop (đứng dựng hướng camera + mũi tên cong chỉ xuống vị trí công trình).
  const callouts = [...COMIC_LANDMARK_CALLOUTS, ...sites];
  for (const callout of callouts) {
    map.addImage(callout.id, drawLandmarkCallout(callout), { pixelRatio: 2 });
  }
  map.addSource('comic-landmark-callouts', {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: callouts.map(c => ({
        type: 'Feature',
        properties: {
          icon: c.id, tone: c.tone, from: c.minZoom ?? 11.5, until: c.maxZoom ?? 24,
          offset16: [0, -(c.lift ?? 0)], offset18: [0, -3 * (c.lift ?? 0)],
        },
        geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
      })),
    },
  });
  map.addLayer({
    id: 'comic-landmark-callouts',
    type: 'symbol',
    source: 'comic-landmark-callouts',
    minzoom: 11.5,
    // Keep labels off the market signs and Quan Âm statue at street level.
    filter: ['match', ['get', 'icon'],
      regionalIcons, ['all', ['>=', ['zoom'], 13], ['<', ['zoom'], 19.5]],
      'callout-cau-tien-son', ['<', ['zoom'], 18],
      'callout-apec', ['all', ['>=', ['zoom'], 14], ['<', ['zoom'], 17]],
      'callout-trien-lam', ['all', ['>=', ['zoom'], 13], ['<', ['zoom'], 16]],
      'callout-cho-con', ['all', ['>=', ['zoom'], 14], ['<', ['zoom'], 16]],
      ['callout-cho-han', 'callout-chua-linh-ung'], ['<', ['zoom'], 16],
      ['all', ['>=', ['zoom'], ['get', 'from']], ['<', ['zoom'], ['get', 'until']]],
    ],
    layout: {
      'icon-image': ['get', 'icon'],
      'icon-anchor': 'bottom',
      'icon-pitch-alignment': 'viewport',
      'icon-rotation-alignment': 'viewport',
      'icon-offset': ['interpolate', ['linear'], ['zoom'],
        13, ['literal', [0, 0]],
        16, ['match', ['get', 'icon'],
          ['callout-nga-ba-hue', 'callout-tien-son'], ['literal', [0, -70]],
          regionalIcons, ['literal', [0, -22]],
          'callout-apec', ['literal', [0, -51]],
          'callout-trien-lam', ['literal', [0, -57]],
          'callout-chua-linh-ung', ['literal', [0, -116]],
          ['callout-nguyen-van-troi', 'callout-cau-tien-son'], ['literal', [0, -22]], ['array', 'number', 2, ['get', 'offset16']]],
        18, ['match', ['get', 'icon'],
          ['callout-nga-ba-hue', 'callout-tien-son'], ['literal', [0, -190]],
          regionalIcons, ['literal', [0, -82]],
          'callout-apec', ['literal', [0, -155]],
          'callout-cau-tien-son', ['literal', [0, -98]],
          'callout-nguyen-van-troi', ['literal', [0, -50]], ['array', 'number', 2, ['get', 'offset18']]],
      ],
      'icon-padding': 6,
      'icon-allow-overlap': false,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 11.5, 0.52, 13.5, 0.72, 15.5, 0.9, 17.5, 1.05],
    },
    paint: {
      'icon-opacity': ['interpolate', ['linear'], ['zoom'], 11.5, 0, 12.1, 1, 17.2, 1,
        18, ['match', ['get', 'icon'], 'callout-cau-tien-son', 0, 1]],
    },
  });

  let removed = false;
  map.once('remove', () => { removed = true; });

  // 1 Sprite Atlas duy nhất từ Giai đoạn 1 dùng chung cho cả Hồ Điều Hòa & Bờ Đông (bung ra từ zoom >= 15.5).
  const atlas = new Image();
  atlas.onload = () => {
    if (removed) return;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(atlas, 0, 0);
    ['stools', 'tree', 'bike', 'cart'].forEach((name, i) =>
      map.addImage('doodle-' + name, ctx.getImageData(i * 64, 0, 64, 64), { pixelRatio: 2 }));
    map.addSource('pilot-doodles', { type: 'geojson', data: points([...PILOT_DOODLES]) });
    map.addLayer({
      id: 'pilot-doodles',
      type: 'symbol',
      source: 'pilot-doodles',
      minzoom: 15.5,
      layout: {
        'icon-image': ['concat', 'doodle-', ['get', 'icon']],
        'icon-anchor': 'bottom',
        'icon-padding': 1,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 15.5, 0.44, 16.8, 0.64, 18, 0.86, 19, 1.08],
      },
      paint: {
        'icon-opacity': ['interpolate', ['linear'], ['zoom'], 15.5, 0, 15.9, 1],
      },
    }, 'pilot-ground-prints');
  };
  atlas.src = '/landmarks/thuan-phuoc-doodles.svg';

  // Cụm sticker Hải sản, Bánh xèo, Chè Bờ Đông dùng bộ 2.5D .webp <= 192x192 từ Giai đoạn 1 (chỉ bung từ zoom >= 15.5).
  let loadedStickers = 0;
  for (const key of EAST_BANK_STICKER_KEYS) {
    const img = new Image();
    img.onload = () => {
      if (removed) return;
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 8, 6, 112, 112);
      map.addImage('east-sticker-' + key, ctx.getImageData(0, 0, 128, 128), { pixelRatio: 2 });
      loadedStickers++;
      if (loadedStickers === EAST_BANK_STICKER_KEYS.length && !map.getLayer('east-bank-dish-stickers')) {
        map.addSource('east-bank-dish-stickers', { type: 'geojson', data: eastBankStickerMarks(places) });
        map.addLayer({
          id: 'east-bank-dish-stickers',
          type: 'symbol',
          source: 'east-bank-dish-stickers',
          minzoom: 15.5,
          layout: {
            'icon-image': ['concat', 'east-sticker-', ['get', 'icon']],
            'icon-anchor': 'bottom',
            'icon-padding': 4,
            'icon-size': ['interpolate', ['linear'], ['zoom'], 15.5, 0.64, 16.8, 0.82, 18, 0.98],
          },
          paint: {
            'icon-opacity': ['interpolate', ['linear'], ['zoom'], 15.5, 0, 15.9, 1],
          },
        }, before);
      }
    };
    img.src = `/icons/dishes/comic/${key}.webp`;
  }
}

export function updatePilotSounds(map: LibreMap, places: PlaceSummary[]) {
  map.getSource<GeoJSONSource>('pilot-food-sounds')?.setData(foodSoundMarks(places));
  map.getSource<GeoJSONSource>('east-bank-dish-stickers')?.setData(eastBankStickerMarks(places));
}
