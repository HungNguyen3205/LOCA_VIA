import type { Landmark } from './landmarks';
import type { LandmarkCallout } from './comic-pilot';

interface Site extends Landmark {
  previewZoom: number;
  extent?: [number, number, number, number];
  previewAngle?: { bearing: number; pitch: number };
  model3d: NonNullable<Landmark['model3d']>;
  callout?: LandmarkCallout;
}

// Each detached group is centred on its own site, never on the original
// diorama's square base. Angles are counterclockwise from east (local X).
function site(
  id: string, vi: string, en: string, lng: number, lat: number,
  metersPerUnit: number, rotationDeg: number, minZoom: number, previewZoom: number,
  options: { height?: number; width?: number; label?: string; lift?: number; tone?: LandmarkCallout['tone'] } = {},
): Site {
  return {
    id, vi, en, lng, lat, previewZoom, size: 76, emoji: '🏛️',
    model3d: {
      url: '/landmarks/' + id + '.glb', bakedComic: true, minZoom, metersPerUnit, rotationDeg,
      heightScale: options.height ?? 1, widthScale: options.width ?? 1,
    },
    callout: options.label ? {
      id: 'callout-' + id, label: options.label, lng, lat, tone: options.tone ?? 'landmark',
      dir: 'right', minZoom: minZoom - 0.5, maxZoom: Math.min(18, minZoom + 2.5),
      lift: options.lift ?? 36,
    } : undefined,
  };
}

// OSM junction 1334208579. The cart (+Z) faces Hòa An 3, the open gate (+X) faces Cao Sơn Pháo.
export const DEV_SHOP_SITE = {
  ...site('quan-bun-nha-dev', 'Quán bún nhà Dev', 'Dev Family Noodle Shop', 108.1764045, 16.0579246,
    1, 108, 16.5, 21.32, { label: 'QUÁN BÚN NHÀ DEV', lift: 5 }),
  extent: [108.17626, 16.05779, 108.17655, 16.05806],
  previewAngle: { bearing: -145, pitch: 66 },
} satisfies Site;

export const ARCHITECTURE: Site[] = [
  // Bà Nà buildings only. The Golden Bridge remains a single procedural deck.
  site('ba-na-lang-phap', 'Làng Pháp', 'French Village', 107.98794, 15.99698,
    6.3, -22, 14, 17.4, { label: 'LÀNG PHÁP', height: 0.81, lift: 108 }),
  site('ba-na-lau-dai-mat-trang', 'Lâu đài Mặt Trăng', 'Lunar Castle', 107.99212, 15.99305,
    4.45, -144, 14, 17.75, { label: 'LÂU ĐÀI MẶT TRĂNG', height: 0.82, lift: 96 }),
  site('ba-na-nhat-thuc', 'Mái vòm Nhật Thực', 'Eclipse Plaza dome', 107.99099, 15.99428,
    3.4, 44, 14.5, 18.7, { label: 'NHẬT THỰC' }),
  site('ba-na-linh-ung', 'Chùa Linh Ứng Bà Nà', 'Linh Ung Pagoda, Ba Na', 107.9939273, 15.9973264,
    4, 37, 14.5, 19.2, { label: 'LINH ỨNG BÀ NÀ' }),

  site('bao-tang-da-nang', 'Bảo tàng Đà Nẵng', 'Da Nang Museum', 108.223926, 16.07482,
    1.42, 100, 15, 18.55, { label: 'BẢO TÀNG ĐÀ NẴNG', width: 0.85 }),
  site('thanh-dien-hai', 'Thành Điện Hải', 'Dien Hai Citadel', 108.221757, 16.07635,
    2.8, 97, 14.5, 18.05, { label: 'THÀNH ĐIỆN HẢI', height: 0.77 }),
  site('nha-hat-trung-vuong', 'Nhà hát Trưng Vương', 'Trung Vuong Theatre', 108.220754, 16.068995,
    1.16, -4, 15, 18.7, { label: 'NHÀ HÁT TRƯNG VƯƠNG' }),
  site('nha-tho-con-ga', 'Nhà thờ Con Gà', 'Da Nang Cathedral', 108.223058, 16.066683,
    1.45, 85.5, 15, 18.93, { label: 'NHÀ THỜ CON GÀ', width: 1.08 }),
  // Fit the island to the four OSM roundabout arcs. The stairs face Trần Cao Vân.
  {
    ...site('tuong-dai-me-nhu', 'Tượng đài Mẹ Nhu', 'Mother Nhu Monument', 108.1833341, 16.0652597,
      1, -159, 15, 19.92, { label: 'TƯỢNG ĐÀI MẸ NHU', lift: 16 }),
    extent: [108.18316, 16.06509, 108.18351, 16.06543],
    previewAngle: { bearing: 151, pitch: 66 },
  },
  DEV_SHOP_SITE,
  // Wheel hub at OSM node 12319954780, with the station facing the south entrance.
  site('da-nang-downtown', 'Vòng quay Mặt Trời', 'Sun Wheel', 108.2284712, 16.0404681,
    2.47, 6, 14, 17.31),
  site('nha-ga-quoc-te-t2', 'Nhà ga quốc tế T2', 'International Terminal T2', 108.20228, 16.05621,
    2.82, 98, 14, 17.27, { label: 'GA QUỐC TẾ T2', width: 0.86 }),
  site('hai-dang-tien-sa', 'Hải đăng Tiên Sa', 'Tien Sa Lighthouse', 108.322067, 16.1396686,
    1.95, -12, 14.5, 19.04, { label: 'HẢI ĐĂNG TIÊN SA' }),
  site('cau-tinh-yeu', 'Cầu Tình Yêu', 'Love Bridge', 108.229658, 16.063296,
    1, 0, 15.5, 18.9, { label: 'CẦU TÌNH YÊU', tone: 'bridge', lift: 15 }),
  site('ca-chep-hoa-rong', 'Cá Chép Hóa Rồng', 'Dragon Carp Fountain', 108.2298159, 16.062925,
    1.07, -104, 16, 19.7, { label: 'CÁ CHÉP HÓA RỒNG', lift: 16 }),

  // Independent peaks leave the existing streets between them visible.
  site('ngu-hanh-son-thuy', 'Thủy Sơn', 'Thuy Son', 108.263527, 16.0043044, 17, 0, 13.5, 16.8, { height: 0.72 }),
  site('ngu-hanh-son-moc', 'Mộc Sơn', 'Moc Son', 108.2621751, 16.0000029, 13, -12, 14, 17.6),
  site('ngu-hanh-son-hoa', 'Hỏa Sơn', 'Hoa Son', 108.2560076, 15.9984266, 11, 4, 14, 17.8),
  site('ngu-hanh-son-kim', 'Kim Sơn', 'Kim Son', 108.256086, 15.999953, 9.5, -24, 14, 17.7),
  site('ngu-hanh-son-tho', 'Thổ Sơn', 'Tho Son', 108.255928, 16.0047612, 14, 12, 14, 17.7),
];

export const architectureIds = new Set(ARCHITECTURE.map(s => s.id));
export const architectureCallouts = ARCHITECTURE.flatMap(s =>
  s.callout && s.id !== DEV_SHOP_SITE.id ? [s.callout] : []);

export function architectureViews(narrow: boolean) {
  return Object.fromEntries(ARCHITECTURE.map(site => [site.id, {
    center: [site.lng, site.lat] as [number, number],
    zoom: site.previewZoom - (narrow ? 1.12 : 0),
    bearing: site.id === 'cau-tinh-yeu' ? 99 : 19 - site.model3d.rotationDeg,
    pitch: 54,
    ...site.previewAngle,
  }]));
}
