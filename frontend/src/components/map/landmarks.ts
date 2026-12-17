import { api } from '@/lib/api/client';

/**
 * Cột mốc trên bản đồ (cầu, chùa, chợ…) – lưu trong bảng `landmarks` của DB, nạp từ `data/seed/landmarks.json`.
 * Bản đồ chỉ hỏi cột mốc trong khung nhìn: GET /api/landmarks?bbox=minLng,minLat,maxLng,maxLat.
 *
 * - `image`: ảnh SVG/PNG isometric trong public/landmarks/ (null hoặc lỗi → emoji dự phòng).
 * - `size`: kích thước ảnh (px) ở zoom 14; to/nhỏ theo mức phóng.
 * - `model3d`: mô hình GLB tỉ lệ thật (1 đơn vị = 1 m, trục Y hướng lên). Từ `minZoom` bản đồ vẽ 3D
 *   (landmark-3d-layer.ts) và ẩn ảnh, chỉ giữ nhãn.
 */
export interface Landmark3D {
  url: string;
  /** Tâm mô hình (có thể khác điểm đặt nhãn) */
  lat: number;
  lng: number;
  /** Xoay quanh trục đứng, độ, dương = ngược chiều kim đồng hồ khi nhìn từ trên xuống */
  rotationDeg: number;
  altitude: number;
  minZoom: number;
}

export interface Landmark {
  id: string;
  vi: string;
  en: string;
  lat: number;
  lng: number;
  image: string | null;
  emoji: string;
  size: number;
  model3d: Landmark3D | null;
}

/** Chỉ hỏi cột mốc khi đã phóng đủ gần (nhìn xa thì cột mốc vốn bị ẩn) */
export const LANDMARK_FETCH_MIN_ZOOM = 11.5;

export function fetchLandmarks(bbox: [number, number, number, number], signal?: AbortSignal) {
  const q = bbox.map((n) => n.toFixed(5)).join(',');
  return api<Landmark[]>(`/landmarks?bbox=${q}`, { signal });
}
