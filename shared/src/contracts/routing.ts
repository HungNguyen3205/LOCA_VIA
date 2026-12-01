import type { GeoPoint } from './places';

/** Phương tiện: xe máy (mặc định ở Việt Nam), ô tô, đi bộ */
export type TravelMode = 'motorbike' | 'car' | 'walk';

export interface RouteRequest {
  from: GeoPoint;
  to: GeoPoint;
  mode: TravelMode;
  locale?: 'vi' | 'en';
}

export interface RouteStep {
  instruction: string;
  distanceMeters: number;
}

export interface RouteResponse {
  mode: TravelMode;
  distanceMeters: number;
  durationSeconds: number;
  /** Đường đi dạng [lng, lat][] để vẽ lên bản đồ */
  geometry: [number, number][];
  steps: RouteStep[];
  provider: string;
}
