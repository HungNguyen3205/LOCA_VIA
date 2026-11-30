/**
 * RULE-02: khoảng cách tới tọa độ quán <= CHECKIN_RADIUS_METERS (mặc định 50 m, ngưỡng bao gồm).
 * Kiểm tra chính thức chạy trong PostGIS:
 *
 *   SELECT ST_DWithin(
 *     place.location,                                          -- geography(Point, 4326)
 *     ST_SetSRID(ST_MakePoint($lng, $lat), 4326)::geography,
 *     $radius
 *   );
 *
 * Hàm haversine dưới đây chỉ dùng cho test/fallback.
 * RULE-03: KHÔNG lưu lat/lng thô vào bảng check_ins hoặc log.
 */
export const CHECKIN_RADIUS_METERS = Number(process.env.CHECKIN_RADIUS_METERS ?? 50);
export const CHECKIN_MAX_ACCURACY_METERS = Number(process.env.CHECKIN_MAX_ACCURACY_METERS ?? 50);

export function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
