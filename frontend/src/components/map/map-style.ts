import type { Map, StyleSpecification } from 'maplibre-gl';

/**
 * Nền bản đồ:
 * - Có NEXT_PUBLIC_MAPTILER_KEY và NEXT_PUBLIC_MAPTILER_STYLE (style tự thiết kế trên MapTiler Customize) → dùng style đó.
 * - Chưa có key → OpenFreeMap "positron" (miễn phí, không cần key) rồi tô lại theo bảng màu Locavia (sáng / tối).
 */
export function getMapStyle(): string | StyleSpecification {
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  const custom = process.env.NEXT_PUBLIC_MAPTILER_STYLE;
  if (key && custom) return `https://api.maptiler.com/maps/${custom}/style.json?key=${key}`;
  return 'https://tiles.openfreemap.org/styles/positron';
}

export type MapTheme = 'light' | 'dark';

/**
 * Bảng màu: nền ngà nhạt, đường trắng có viền ấm mảnh, công viên/nước rõ nhưng dịu → quán (marker màu) nổi bật.
 * Bản tối: xanh đen ấm, chữ sáng, không dùng đen tuyền.
 */
const PALETTES = {
  light: {
    background: '#f8f3e8',
    residential: '#f5eedd',
    park: '#d4ebbd',
    wood: '#c6e3ab',
    water: '#a9daf2',
    roadMajor: '#ffffff',
    roadCasing: '#eadfc8',
    roadMinor: '#ffffff',
    path: '#efe6d3',
    building: '#ede3cf',
    buildingOutline: '#e0d2b6',
    label: '#6f5f4b',
    labelStrong: '#4f4232',
    labelWater: '#4a88ad',
    halo: '#fffdf8',
  },
  dark: {
    background: '#1d222c',
    residential: '#212734',
    park: '#22362b',
    wood: '#20372a',
    water: '#173247',
    roadMajor: '#3b4354',
    roadCasing: '#2a303d',
    roadMinor: '#2e3543',
    path: '#272d39',
    building: '#272e3b',
    buildingOutline: '#313a4a',
    label: '#aeb6c4',
    labelStrong: '#dfe4ec',
    labelWater: '#7fb2d4',
    halo: '#1d222c',
  },
} as const;

/** Màu nền khung chứa bản đồ khi tile chưa tải xong (tránh chớp trắng) */
export const MAP_BACKGROUND: Record<MapTheme, string> = {
  light: PALETTES.light.background,
  dark: PALETTES.dark.background,
};

/** Tô lại style OpenFreeMap theo bảng màu Locavia. Gọi lại được bất cứ lúc nào để đổi sáng ↔ tối. */
export function applyLocaviaTheme(map: Map, theme: MapTheme = 'light') {
  if (process.env.NEXT_PUBLIC_MAPTILER_STYLE) return; // style tự thiết kế thì giữ nguyên
  const c = PALETTES[theme];

  const paint = (id: string, prop: string, value: unknown) => {
    if (map.getLayer(id)) map.setPaintProperty(id, prop, value);
  };
  const hide = (id: string) => {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
  };

  paint('background', 'background-color', c.background);
  paint('landuse_residential', 'fill-color', c.residential);
  paint('park', 'fill-color', c.park);
  paint('landcover_wood', 'fill-color', c.wood);
  paint('water', 'fill-color', c.water);
  paint('waterway', 'line-color', c.water);
  paint('highway_path', 'line-color', c.path);
  paint('road_pier', 'line-color', c.roadMinor);
  paint('road_area_pier', 'fill-color', c.roadMinor);
  paint('locavia-buildings', 'fill-color', c.building);
  paint('locavia-buildings', 'fill-outline-color', c.buildingOutline);

  for (const layer of map.getStyle().layers ?? []) {
    const id = layer.id;
    if (layer.type === 'line') {
      if (/^(tunnel_)?highway_(major|motorway)(_bridge)?_casing$/.test(id) || id === 'tunnel_motorway_casing') paint(id, 'line-color', c.roadCasing);
      else if (/^(tunnel_)?highway_(major|motorway)/.test(id) || /^tunnel_motorway_inner$/.test(id)) paint(id, 'line-color', c.roadMajor);
      else if (id === 'highway_minor') paint(id, 'line-color', c.roadMinor);
      continue;
    }
    if (layer.type !== 'symbol') continue;

    // Giảm nhiễu: ẩn biển số đường, sân bay, nhãn quốc gia/tỉnh, tên đường mòn
    if (/shield|label_other|airport|label_country|label_state|highway-name-path/.test(id)) {
      hide(id);
      continue;
    }
    // Tên kiệt/hẻm chỉ hiện khi phóng thật gần (trước đây hiện từ zoom 15, rất rối)
    if (id === 'highway-name-minor') map.setLayerZoomRange(id, 16.5, 24);

    const water = /water/.test(id);
    const strong = /label_city|label_town|highway-name-major/.test(id);
    paint(id, 'text-color', water ? c.labelWater : strong ? c.labelStrong : c.label);
    // Viền chữ mềm cùng màu nền → chữ nổi rõ trên đường và mảng nhà, nhìn "app" hơn
    paint(id, 'text-halo-color', c.halo);
    paint(id, 'text-halo-width', water ? 1 : 1.6);
    paint(id, 'text-halo-blur', 0.5);
  }
}
