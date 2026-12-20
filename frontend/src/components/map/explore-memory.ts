import type { GeoPoint, MealCategory, PlaceSummary, PriceBand, RelevanceDimension } from '@locavia/shared';
import type { MapCamera } from './MapView';
import type { SheetSnap } from './MobileSheet';

export type MobileView = 'map' | 'list';

/**
 * Trạng thái màn khám phá được giữ khi người dùng rời màn bản đồ (mở chi tiết, chỉ đường, check-in…) rồi quay lại.
 * CHỈ nằm trong bộ nhớ của tab (biến JS) – không ghi localStorage/sessionStorage, không gửi đi (RULE-03:
 * vị trí người dùng không bị lưu). Tải lại trang là mất, đúng như mở ứng dụng mới.
 */
export interface ExploreSnapshot {
  query: string;
  dish: string | null;
  mealCategory: MealCategory | null;
  price: PriceBand | null;
  district: string | null;
  characteristic: RelevanceDimension | null;
  local: boolean;
  selectedId: string | null;
  mobileView: MobileView;
  /** Tablet / máy tính: bảng trái đang mở hay đã thu gọn */
  panelOpen: boolean;
  snap: SheetSnap;
  camera: MapCamera | null;
  userLocation: GeoPoint | null;
  /** Vị trí cuộn: danh sách trong bảng kéo / danh sách toàn màn (điện thoại) / bảng trái (máy tính) */
  scroll: { sheet: number; full: number };
}

let snapshot: ExploreSnapshot | null = null;

export const readExplore = () => snapshot;
export const saveExplore = (s: ExploreSnapshot) => {
  snapshot = s;
};

/** Danh sách quán vừa tải: quay lại trong thời gian ngắn thì dùng lại, không gọi API lần nữa */
const PLACES_TTL = 5 * 60_000;
let placesCache: { local: boolean; at: number; data: PlaceSummary[] } | null = null;

export function cachedPlaces(local: boolean): PlaceSummary[] | null {
  if (!placesCache || placesCache.local !== local || Date.now() - placesCache.at > PLACES_TTL) return null;
  return placesCache.data;
}
export function cachePlaces(local: boolean, data: PlaceSummary[]) {
  placesCache = { local, at: Date.now(), data };
}
