import type { Map, StyleSpecification } from 'maplibre-gl';

/**
 * Nền bản đồ:
 * - Có NEXT_PUBLIC_MAPTILER_KEY và NEXT_PUBLIC_MAPTILER_STYLE (style tự thiết kế trên MapTiler Customize) → dùng style đó.
 * - Chưa có key → OpenFreeMap "positron" (miễn phí, không cần key) rồi tô lại màu theo artwork isometric.
 */
export function getMapStyle(): string | StyleSpecification {
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  const custom = process.env.NEXT_PUBLIC_MAPTILER_STYLE;
  if (key && custom) return `https://api.maptiler.com/maps/${custom}/style.json?key=${key}`;
  return 'https://tiles.openfreemap.org/styles/positron';
}

const PALETTE = {
  background: '#fbeec4',
  residential: '#f8e4ad',
  park: '#bfe29a',
  wood: '#a9d784',
  water: '#7cc8ef',
  roadMajor: '#ffffff',
  roadMinor: '#fdf6e3',
  label: '#7a6a52',
};

/** Tô lại style OpenFreeMap cho cùng tông với icon món ăn; ẩn lớp nhà (dữ liệu không đồng đều) */
export function applyLocaviaTheme(map: Map) {
  if (process.env.NEXT_PUBLIC_MAPTILER_STYLE) return; // style tự thiết kế thì giữ nguyên

  const set = (id: string, prop: string, value: unknown) => {
    if (map.getLayer(id)) map.setPaintProperty(id, prop, value);
  };
  set('background', 'background-color', PALETTE.background);
  set('landuse_residential', 'fill-color', PALETTE.residential);
  set('park', 'fill-color', PALETTE.park);
  set('landcover_wood', 'fill-color', PALETTE.wood);
  set('water', 'fill-color', PALETTE.water);
  set('waterway', 'line-color', PALETTE.water);

  for (const layer of map.getStyle().layers ?? []) {
    if (layer.type === 'line' && layer.id.startsWith('highway_major')) set(layer.id, 'line-color', PALETTE.roadMajor);
    if (layer.type === 'line' && layer.id.startsWith('highway_motorway')) set(layer.id, 'line-color', PALETTE.roadMajor);
    if (layer.type === 'line' && layer.id === 'highway_minor') set(layer.id, 'line-color', PALETTE.roadMinor);
    if (layer.type === 'symbol') {
      // Giảm nhiễu: ẩn biển số đường, nhãn phụ; nhãn còn lại màu nâu nhạt
      if (/shield|label_other|airport|label_country|label_state/.test(layer.id)) {
        map.setLayoutProperty(layer.id, 'visibility', 'none');
      } else if (map.getLayer(layer.id)) {
        set(layer.id, 'text-color', PALETTE.label);
      }
    }
  }

  // KHÔNG vẽ nhà (phẳng hay 3D): dữ liệu tòa nhà OSM ở Đà Nẵng chỗ có chỗ không → bản đồ loang lổ.
  // Cảm giác isometric đến từ cột mốc vẽ tay (landmarks.ts) đặt cố định, luôn đồng đều.
  if (map.getLayer('building')) map.setLayoutProperty('building', 'visibility', 'none');
}
