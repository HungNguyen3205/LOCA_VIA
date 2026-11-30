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
  building: '#f3dfb4',
  buildingTop: '#fff6de',
  roadMajor: '#ffffff',
  roadMinor: '#fdf6e3',
  label: '#7a6a52',
};

/** Tô lại style OpenFreeMap cho cùng tông với icon món ăn; tạo nhà 3D nhạt màu để có cảm giác isometric */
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

  // Nhà 3D nhạt màu – nền phía sau để icon món ăn nổi bật
  if (map.getLayer('building')) map.setLayoutProperty('building', 'visibility', 'none');
  if (!map.getLayer('building-3d')) {
    map.addLayer(
      {
        id: 'building-3d',
        type: 'fill-extrusion',
        source: 'openmaptiles',
        'source-layer': 'building',
        minzoom: 14,
        paint: {
          'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, PALETTE.building, 60, PALETTE.buildingTop],
          'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 6],
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.75,
        },
      },
      'waterway_line_label',
    );
  }
}
