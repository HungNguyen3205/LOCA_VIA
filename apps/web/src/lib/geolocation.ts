/** Lấy vị trí chỉ khi người dùng bấm check-in (không bắt buộc để xem bản đồ) */
export function getCurrentPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }),
  );
}
