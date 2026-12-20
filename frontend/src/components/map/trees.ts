import type { FilterSpecification, Map } from 'maplibre-gl';
import type { MapTheme } from './map-style';

/**
 * Cây xanh 2.5D cho công viên / mảng xanh (OpenMapTiles: source-layer `park`, `landcover` class wood/grass).
 * Icon cây vẽ bằng canvas ngay trong trình duyệt (không cần file ảnh), đứng thẳng theo màn hình (billboard)
 * nên khi nghiêng bản đồ trông như cây thật:
 * - Hàng cây dọc viền công viên (symbol-placement: line)
 * - Một cụm cây ở giữa mỗi công viên (symbol-placement: point → điểm "sâu" nhất trong vùng)
 * Đổi sáng ↔ tối thì vẽ lại màu cây (updateImage), không tạo lại lớp.
 */

const TREE = 'locavia-tree';
const CLUSTER = 'locavia-tree-cluster';
const PIXEL_RATIO = 2;

const GREEN_FILL = 'locavia-green';
const GREEN: Record<MapTheme, string> = { light: '#d4ebbd', dark: '#22362b' };

const PALETTE: Record<MapTheme, { canopy: string; shade: string; light: string; trunk: string; shadow: string }> = {
  // Tương phản thấp để không cạnh tranh với marker quán
  light: { canopy: '#9fd08a', shade: '#86bf72', light: '#b9dfa6', trunk: '#b08a63', shadow: 'rgba(60,80,40,0.10)' },
  dark: { canopy: '#2c5a3e', shade: '#264e36', light: '#336847', trunk: '#4a3826', shadow: 'rgba(0,0,0,0.18)' },
};

export function applyLocaviaTrees(map: Map, theme: MapTheme) {
  const tree = drawTree(theme, false);
  const cluster = drawTree(theme, true);
  if (map.hasImage(TREE)) {
    map.updateImage(TREE, tree);
    map.updateImage(CLUSTER, cluster);
    if (map.getLayer(GREEN_FILL)) map.setPaintProperty(GREEN_FILL, 'fill-color', GREEN[theme]);
    return;
  }
  map.addImage(TREE, tree, { pixelRatio: PIXEL_RATIO });
  map.addImage(CLUSTER, cluster, { pixelRatio: PIXEL_RATIO });

  const park = map.getStyle().layers?.find((l) => l.id === 'park');
  if (!park || !('source' in park) || typeof park.source !== 'string') return;
  const source = park.source;
  // Cây nằm dưới mọi nhãn chữ / tên đường
  const beforeId = map.getStyle().layers?.find((l) => l.type === 'symbol')?.id;
  // Chỉ trồng cây ở công viên / vườn / rừng – bãi cỏ, đất trống không có cây (giảm mật độ)
  const greenLandcover: FilterSpecification = [
    'any',
    ['match', ['get', 'class'], ['wood', 'forest'], true, false],
    ['match', ['get', 'subclass'], ['park', 'garden', 'recreation_ground'], true, false],
  ];

  // Style gốc không tô landcover cỏ/công viên (Đà Nẵng gắn công viên vào landcover grass/park) → tô xanh dịu
  // ngay trên lớp nền, dưới nước/đường, để cây "đứng" trên bãi cỏ chứ không đứng trên nền be.
  const firstLine = map.getStyle().layers?.find((l) => l.type === 'line')?.id;
  map.addLayer(
    {
      id: GREEN_FILL,
      type: 'fill',
      source,
      'source-layer': 'landcover',
      filter: ['==', ['get', 'class'], 'grass'],
      paint: { 'fill-color': GREEN[theme], 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 14, 0.9] },
    },
    map.getLayer('water') ? 'water' : firstLine,
  );

  const groups: [string, FilterSpecification | undefined][] = [
    ['park', undefined],
    ['landcover', greenLandcover],
  ];
  for (const [sourceLayer, filter] of groups) {
    map.addLayer(
      {
        id: `locavia-trees-edge-${sourceLayer}`,
        type: 'symbol',
        source,
        'source-layer': sourceLayer,
        // Hàng cây viền chỉ hiện khi phóng rất gần, thưa
        minzoom: 16,
        ...(filter ? { filter } : {}),
        layout: {
          'symbol-placement': 'line',
          'symbol-spacing': ['interpolate', ['linear'], ['zoom'], 16, 150, 18, 90],
          'icon-image': TREE,
          'icon-size': ['interpolate', ['linear'], ['zoom'], 16, 0.42, 18, 0.7],
          'icon-anchor': 'bottom',
          'icon-pitch-alignment': 'viewport',
          'icon-rotation-alignment': 'viewport',
          'icon-allow-overlap': false,
          'icon-ignore-placement': true, // không chiếm chỗ của nhãn đường
          'icon-padding': 0,
        },
        paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], 16, 0, 16.5, 0.85] },
      },
      beforeId,
    );
    map.addLayer(
      {
        id: `locavia-trees-center-${sourceLayer}`,
        type: 'symbol',
        source,
        'source-layer': sourceLayer,
        minzoom: 14.5,
        ...(filter ? { filter } : {}),
        layout: {
          'symbol-placement': 'point',
          'icon-image': CLUSTER,
          'icon-size': ['interpolate', ['linear'], ['zoom'], 14.5, 0.4, 16, 0.6, 18, 0.85],
          'icon-anchor': 'bottom',
          'icon-pitch-alignment': 'viewport',
          'icon-rotation-alignment': 'viewport',
          'icon-allow-overlap': false,
          'icon-ignore-placement': true,
        },
        paint: { 'icon-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15, 0.85] },
      },
      beforeId,
    );
  }
}

/** Vẽ một cây (hoặc cụm 3 cây) kiểu minh hoạ: bóng đổ, thân, tán tròn nhiều lớp có điểm sáng */
function drawTree(theme: MapTheme, cluster: boolean): ImageData {
  const c = PALETTE[theme];
  const w = (cluster ? 64 : 32) * PIXEL_RATIO;
  const h = (cluster ? 52 : 40) * PIXEL_RATIO;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(PIXEL_RATIO, PIXEL_RATIO);

  const one = (x: number, base: number, s: number) => {
    // bóng đổ dưới gốc
    ctx.fillStyle = c.shadow;
    ctx.beginPath();
    ctx.ellipse(x, base - 2 * s, 9 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // thân
    ctx.fillStyle = c.trunk;
    ctx.beginPath();
    ctx.roundRect(x - 1.8 * s, base - 13 * s, 3.6 * s, 11 * s, 1.5 * s);
    ctx.fill();
    // tán: lớp tối phía dưới, lớp chính, điểm sáng
    const cy = base - 20 * s;
    ctx.fillStyle = c.shade;
    circle(x - 5 * s, cy + 3 * s, 7 * s);
    circle(x + 5 * s, cy + 3 * s, 7 * s);
    ctx.fillStyle = c.canopy;
    circle(x, cy - 2 * s, 9 * s);
    circle(x - 5 * s, cy + 1 * s, 6.5 * s);
    circle(x + 5 * s, cy + 1 * s, 6.5 * s);
    ctx.fillStyle = c.light;
    circle(x - 3.5 * s, cy - 5 * s, 3.2 * s);
  };
  const circle = (x: number, y: number, r: number) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };

  if (cluster) {
    // cây sau nhỏ hơn, cây trước to hơn → có chiều sâu
    one(20, 40, 0.85);
    one(44, 38, 0.8);
    one(32, 50, 1);
  } else {
    one(16, 39, 0.95);
  }
  return ctx.getImageData(0, 0, w, h);
}
