import type { GeoPoint } from '@locavia/shared';

/** Khoảng cách đường chim bay (mét). Khoảng cách theo đường đi thật sẽ có ở Đợt 2 (API chỉ đường). */
export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
}

/**
 * Ước tính thời gian đi xe máy trong phố: đường thật dài hơn đường chim bay ~1.3 lần, tốc độ ~22 km/h.
 * Chỉ là ước lượng – hiển thị kèm chữ "khoảng".
 */
export function estimateMotorbikeMinutes(straightMeters: number): number {
  const roadMeters = straightMeters * 1.3;
  return Math.max(1, Math.round(roadMeters / ((22 * 1000) / 60)));
}
