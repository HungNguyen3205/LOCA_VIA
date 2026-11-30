/** Chỉ đường bằng Google Maps URL – không cần API key */
export function googleMapsDirectionsUrl(dest: { lat: number; lng: number }) {
  return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`;
}
