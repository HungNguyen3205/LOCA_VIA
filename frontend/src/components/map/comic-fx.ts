export type LandmarkFxMotion = 'flame' | 'rise' | 'burst' | 'splash' | 'aura';

export interface LandmarkFxSpot {
  id: string;
  /** Khóa i18n trong messages/{vi,en}.json dưới nhánh `map.fx.<messageKey>` */
  messageKey: string;
  /** ID callout nổi tương ứng (nếu có) để bấm trực tiếp vào biển chữ nổi cũng kích hoạt FX */
  calloutId?: string;
  lng: number;
  lat: number;
  /** Bán kính chạm cơ sở (mét) tại zoom 15; tự nới nhẹ khi thu nhỏ */
  radiusM: number;
  /** Thời lượng hiệu ứng 2D (ms, mặc định 2000 ms) */
  durationMs: number;
  /** Kiểu chuyển động CSS thuần 2D */
  motion: LandmarkFxMotion;
  /** Nếu dùng sprite atlas chung landmark-fx-atlas.svg (5 cột × 2 hàng); bỏ trống cho sprite riêng như dragon-fire.svg */
  atlas?: readonly [col: number, row: number];
}

/**
 * Danh mục 9 Easter Egg hiệu ứng truyện tranh 2D siêu nhẹ (0 particle 3D) cho các công trình biểu tượng Đà Nẵng.
 * (Cầu Sông Hàn có thêm Easter Egg xoay nhịp giữa 90° khi bấm 5 lần riêng.)
 */
export const LANDMARK_FX_SPOTS: readonly LandmarkFxSpot[] = [
  {
    id: 'cau-rong-fire',
    messageKey: 'dragonFire',
    calloutId: 'callout-cau-rong',
    lng: 108.2252,
    lat: 16.06109,
    radiusM: 48,
    durationMs: 2000,
    motion: 'flame',
  },
  {
    id: 'cau-tran-thi-ly-sail',
    messageKey: 'tranThiLySail',
    calloutId: 'callout-cau-tran-thi-ly',
    lng: 108.2293,
    lat: 16.05018,
    radiusM: 70,
    durationMs: 2000,
    motion: 'rise',
    atlas: [0, 0],
  },
  {
    id: 'cau-thuan-phuoc-sunset',
    messageKey: 'thuanPhuocSunset',
    calloutId: 'callout-cau-thuan-phuoc',
    lng: 108.22096,
    lat: 16.09534,
    radiusM: 80,
    durationMs: 2000,
    motion: 'aura',
    atlas: [1, 0],
  },
  {
    id: 'trung-tam-hanh-chinh-corn',
    messageKey: 'cityHallCorn',
    lng: 108.22288,
    lat: 16.07698,
    radiusM: 45,
    durationMs: 2000,
    motion: 'burst',
    atlas: [2, 0],
  },
  {
    id: 'cho-han-feast',
    messageKey: 'hanMarketFeast',
    calloutId: 'callout-cho-han',
    lng: 108.224245,
    lat: 16.068279,
    radiusM: 55,
    durationMs: 2000,
    motion: 'burst',
    atlas: [4, 0],
  },
  {
    id: 'bien-my-khe-wave',
    messageKey: 'myKheWave',
    calloutId: 'callout-bien-my-khe',
    lng: 108.2475,
    lat: 16.0617,
    radiusM: 80,
    durationMs: 2000,
    motion: 'splash',
    atlas: [0, 1],
  },
  {
    id: 'cong-vien-bien-dong-pigeons',
    messageKey: 'bienDongPigeons',
    calloutId: 'callout-cong-vien-bien-dong',
    lng: 108.2468,
    lat: 16.0708,
    radiusM: 75,
    durationMs: 2000,
    motion: 'rise',
    atlas: [1, 1],
  },
  {
    id: 'chua-linh-ung-lotus',
    messageKey: 'linhUngLotus',
    calloutId: 'callout-chua-linh-ung',
    lng: 108.27702,
    lat: 16.09969,
    radiusM: 95,
    durationMs: 2000,
    motion: 'aura',
    atlas: [2, 1],
  },
  {
    id: 'ngu-hanh-son-mist',
    messageKey: 'marbleMountainMist',
    calloutId: 'callout-ngu-hanh-son',
    lng: 108.263527,
    lat: 16.0043044,
    radiusM: 110,
    durationMs: 2000,
    motion: 'aura',
    atlas: [3, 1],
  },
];

/** Tìm điểm FX theo ID thẻ công trình nổi (`comic-landmark-callouts`). */
export function findLandmarkFxByCallout(calloutId: string): LandmarkFxSpot | null {
  return LANDMARK_FX_SPOTS.find(s => s.calloutId === calloutId) ?? null;
}

/** Tìm điểm công trình có hiệu ứng Comic 2D gần nhất tại vị trí chạm (ưu tiên điểm gần nhất nếu 2 công trình sát nhau). */
export function findLandmarkFxHit(lngLat: { lng: number; lat: number }, zoom: number): LandmarkFxSpot | null {
  const mPerDegLat = 111_195;
  const zoomScale = Math.max(0.85, Math.min(2.6, 2 ** (15 - zoom)));
  let best: LandmarkFxSpot | null = null;
  let bestDist = Infinity;

  for (const spot of LANDMARK_FX_SPOTS) {
    const mPerDegLng = mPerDegLat * Math.cos((spot.lat * Math.PI) / 180);
    const dist = Math.hypot((lngLat.lng - spot.lng) * mPerDegLng, (lngLat.lat - spot.lat) * mPerDegLat);
    const radius = Math.max(spot.radiusM * 0.8, spot.radiusM * zoomScale);
    if (dist <= radius && dist < bestDist) {
      best = spot;
      bestDist = dist;
    }
  }
  return best;
}
