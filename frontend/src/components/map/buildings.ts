import type { Map } from 'maplibre-gl';

/**
 * Lớp nhà cho bản đồ nền OpenFreeMap (schema OpenMapTiles): chỉ vẽ nền nhà THẬT từ OpenStreetMap,
 * dạng mảng phẳng màu kem rất nhạt + viền mảnh (kiểu Apple/Google Maps) – không dựng khối 3D,
 * không sinh nhà giả. Bản đồ gọn, đường và quán nổi bật; điểm nhấn 3D để dành cho mô hình cột mốc.
 */

const LAYER = 'locavia-buildings';
const MIN_ZOOM = 15;

export function addLocaviaBuildings(map: Map) {
  const base = map.getStyle().layers?.find((l) => l.id === 'building');
  if (!base || !('source' in base) || typeof base.source !== 'string') return; // style không có lớp nhà OpenMapTiles
  map.setLayoutProperty('building', 'visibility', 'none'); // thay bằng lớp bên dưới

  map.addLayer(
    {
      id: LAYER,
      type: 'fill',
      source: base.source,
      'source-layer': 'building',
      minzoom: MIN_ZOOM,
      paint: {
        'fill-color': '#f3e3c3',
        'fill-outline-color': '#e6d0a8',
        // Hiện dần khi phóng to thay vì bật ra đột ngột
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], MIN_ZOOM, 0, MIN_ZOOM + 1, 0.9],
      },
    },
    'building', // giữ đúng thứ tự lớp: dưới đường và nhãn
  );
}
