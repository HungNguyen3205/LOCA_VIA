import type { GeoPoint } from './places';

/** Phương tiện: xe máy (mặc định ở Việt Nam), ô tô, đi bộ */
export type TravelMode = 'motorbike' | 'car' | 'walk';

export interface RouteRequest {
  from: GeoPoint;
  to: GeoPoint;
  mode: TravelMode;
  locale?: 'vi' | 'en';
}

/** Loại thao tác đã rút gọn – frontend dùng để chọn mũi tên */
export type ManeuverKind =
  | 'depart'
  | 'arrive'
  | 'straight'
  | 'slight-left'
  | 'left'
  | 'sharp-left'
  | 'slight-right'
  | 'right'
  | 'sharp-right'
  | 'uturn'
  | 'roundabout'
  | 'merge';

export interface RouteStep {
  /** Câu hiển thị, vd "Rẽ trái vào Đường Duy Tân." */
  instruction: string;
  /** Câu đọc bằng giọng nói trước khi tới chỗ rẽ (nếu nhà cung cấp có) */
  voice?: string;
  kind: ManeuverKind;
  /** Độ dài đoạn đường tính từ chỗ thao tác này tới thao tác kế */
  distanceMeters: number;
  durationSeconds: number;
  /** Vị trí bắt đầu thao tác trong `geometry` (chỉ số điểm) */
  beginIndex: number;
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
