import type { GeoPoint, TravelMode } from '@locavia/shared';

const GOOGLE_MODE: Record<TravelMode, string> = {
  // "two-wheeler" (xe máy) được Google Maps hỗ trợ ở Việt Nam; nơi không hỗ trợ Google tự chuyển về lái xe
  motorbike: 'two-wheeler',
  car: 'driving',
  walk: 'walking',
};

/**
 * Mở Google Maps để dẫn đường từng bước – chỉ là link, không cần API key.
 * Locavia không tự làm dẫn đường thời gian thực (ngoài phạm vi MVP).
 */
export function googleMapsDirectionsUrl(dest: GeoPoint, mode?: TravelMode, origin?: GeoPoint | null) {
  const params = new URLSearchParams({ api: '1', destination: `${dest.lat},${dest.lng}` });
  if (mode) params.set('travelmode', GOOGLE_MODE[mode]);
  if (origin) params.set('origin', `${origin.lat},${origin.lng}`);
  if (mode) params.set('dir_action', 'navigate');
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}
