import type { ExpressionSpecification, FilterSpecification, Map } from 'maplibre-gl';

export const comicColors = {
  paper: '#FFF6E0', residential: '#F4D8AE', residentialLight: '#FAE8C8',
  lime: '#8CE64C', water: '#3FC5E8', asphalt: '#2F343D',
  secondaryRoad: '#7D8694', secondaryCurb: '#474D57',
  minorRoad: '#EAE0CB', minorCurb: '#A89E8C',
  ink: '#141414', softInk: '#5E5042', yellow: '#FFE033', pink: '#FF2E7E',
} as const;

/** Giảm ~50% nhà dân thấp (< 14 m) trong khu đông đúc để thoáng mắt và giảm tải GPU, vẫn giữ trọn nhà >= 14 m */
export function comicResidentialThinFilter(heightExpr: ExpressionSpecification): ExpressionSpecification {
  return ['any', ['>=', heightExpr, 14], ['==', ['%', ['to-number', ['id'], 0], 2], 0]];
}

/** 3 ngưỡng phân tầng hiển thị (LOD) cho bản đồ Comic Zine */
export const COMIC_LOD = {
  /** Khi xem toàn cảnh, thẻ món thu nhỏ vẫn bấm được tại vị trí từng quán đại diện. */
  clusterMinZoom: 14,
  /** zoom >= 15.5: bung chi tiết sticker 2.5D lẻ, Comic SFX, tên đường nhánh & Micro-Doodle */
  detailMinZoom: 15.5,
} as const;

export type ComicLodTier = 'overview' | 'cluster' | 'detail';

export function getComicLodTier(zoom: number): ComicLodTier {
  if (zoom < COMIC_LOD.clusterMinZoom) return 'overview';
  if (zoom < COMIC_LOD.detailMinZoom) return 'cluster';
  return 'detail';
}

export const COMIC_NATIVE_ROAD_LAYERS = [
  'highway_path', 'highway_minor',
  'highway_major_casing', 'highway_major_inner', 'highway_major_subtle',
  'highway_motorway_casing', 'highway_motorway_inner', 'highway_motorway_subtle',
  'highway_motorway_bridge_casing', 'highway_motorway_bridge_inner',
  'tunnel_motorway_casing', 'tunnel_motorway_inner',
] as const;

export type ComicRoadTier = 'minor' | 'secondary' | 'major';

/** Quy tắc Scale-Dependent Styling cho nhà dân 2D (< 24 m): thoáng mắt, nét mảnh dịu, chống bệt đen */
export const COMIC_RESIDENTIAL_STYLE = {
  fill: {
    minzoom: 14.5,
    opacity: ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.3, 0.96] as ExpressionSpecification,
  },
  outline: {
    minzoom: 14.8,
    width: ['interpolate', ['linear'], ['zoom'], 14.8, 0.35, 16.8, 0.85] as ExpressionSpecification,
    opacity: ['interpolate', ['linear'], ['zoom'], 14.8, 0, 15.6, 0.7] as ExpressionSpecification,
  },
  shadow: {
    minzoom: 15.2,
    opacity: ['interpolate', ['linear'], ['zoom'], 15.2, 0, 16.0, 0.28] as ExpressionSpecification,
    translate: ['interpolate', ['linear'], ['zoom'], 15.2, ['literal', [1, 1]], 16.0, ['literal', [2.2, 2.2]]] as ExpressionSpecification,
  },
} as const;

export function comicRoadWidth(tier: ComicRoadTier, curb: boolean): ExpressionSpecification {
  if (tier === 'minor') {
    // Đường nhỏ/hẻm mảnh gọn, viền mỏng (+1.2px) để không lấn át đường chính.
    return curb
      ? ['interpolate', ['exponential', 1.75], ['zoom'], 15.2, 2.2, 16.5, 5.8, 18, 13.5, 20, 44]
      : ['interpolate', ['exponential', 1.75], ['zoom'], 15.2, 1.2, 16.5, 4.2, 18, 11.5, 20, 41];
  }
  if (tier === 'secondary') {
    return curb
      ? ['interpolate', ['exponential', 1.75], ['zoom'], 13.8, 2.8, 14.8, 4.6, 16, 8.8, 18, 22, 20, 72]
      : ['interpolate', ['exponential', 1.75], ['zoom'], 12.8, 1.0, 13, 1.25, 14, 2.2, 16, 6.2, 18, 19, 20, 68];
  }
  // Trục chính (motorway/trunk/primary): zoom 11–13 lòng đường 1.5–3px với casing chỉ +1px tổng hai bên.
  return curb
    ? ['interpolate', ['exponential', 1.75], ['zoom'], 11, 2.5, 13, 4.0, 14.5, 7.0, 16, 12.0, 18, 32, 20, 98]
    : ['interpolate', ['exponential', 1.75], ['zoom'], 11, 1.5, 13, 3.0, 14.5, 5.0, 16, 8.0, 18, 28, 20, 94];
}

export const COMIC_ROAD_TIERS: readonly {
  id: ComicRoadTier;
  classes: readonly string[];
  innerMin: number;
  casingMin: number;
  innerOpacity?: ExpressionSpecification;
  casingOpacity?: ExpressionSpecification;
}[] = [
  {
    id: 'minor',
    classes: ['minor', 'residential', 'service', 'street', 'living_street', 'unclassified', 'track', 'path'],
    innerMin: 15.2,
    casingMin: 15.2,
    innerOpacity: ['interpolate', ['linear'], ['zoom'], 15.2, 0, 16.0, 0.95],
    casingOpacity: ['interpolate', ['linear'], ['zoom'], 15.2, 0, 16.0, 0.78],
  },
  {
    id: 'secondary',
    classes: ['secondary', 'tertiary'],
    innerMin: 12.8,
    casingMin: 13.8,
    innerOpacity: ['interpolate', ['linear'], ['zoom'], 12.8, 0, 13.2, 1],
    casingOpacity: ['interpolate', ['linear'], ['zoom'], 13.8, 0, 14.4, 0.88],
  },
  {
    id: 'major',
    classes: ['motorway', 'trunk', 'primary'],
    innerMin: 0,
    casingMin: 0,
  },
];

export function comicRoadFilter(classes: readonly string[]): FilterSpecification {
  return ['all', ['match', ['geometry-type'], ['LineString', 'MultiLineString'], true, false],
    ['!=', ['get', 'brunnel'], 'tunnel'], ['in', ['get', 'class'], ['literal', classes]]];
}

export function addComicRoads(map: Map, source: string, sourceLayer: string, before?: string) {
  const layout = { 'line-join': 'round', 'line-cap': 'round' } as const;
  const street = { source, 'source-layer': sourceLayer };
  for (const id of COMIC_NATIVE_ROAD_LAYERS) {
    if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'none');
  }
  for (const tier of COMIC_ROAD_TIERS) {
    const data = { ...street, filter: comicRoadFilter(tier.classes) };
    map.addLayer({
      id: `urban-${tier.id}-curb`, type: 'line', ...data, minzoom: tier.casingMin, layout,
      paint: {
        'line-color': tier.id === 'minor' ? comicColors.minorCurb
          : tier.id === 'secondary' ? comicColors.secondaryCurb
            : comicColors.ink,
        'line-width': comicRoadWidth(tier.id, true),
        ...(tier.casingOpacity && { 'line-opacity': tier.casingOpacity }),
      },
    }, before);
    map.addLayer({
      id: `urban-${tier.id}-asphalt`, type: 'line', ...data, minzoom: tier.innerMin, layout,
      paint: {
        'line-color': tier.id === 'minor' ? comicColors.minorRoad
          : tier.id === 'secondary' ? comicColors.secondaryRoad
            : comicColors.asphalt,
        'line-width': comicRoadWidth(tier.id, false),
        ...(tier.innerOpacity && { 'line-opacity': tier.innerOpacity }),
      },
    }, before);
  }
  for (const curb of [true, false]) {
    map.addLayer({
      id: `urban-riverside-${curb ? 'curb' : 'asphalt'}`, type: 'line', source: 'nhu-nguyet-centerline',
      minzoom: 12.8, layout,
      paint: {
        'line-color': curb ? comicColors.ink : comicColors.asphalt,
        'line-width': comicRoadWidth('major', curb),
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 12.8, 0, 13.2, 1],
      },
    }, before);
  }
  for (const { id, data } of [
    { id: 'major', data: { ...street, filter: comicRoadFilter(['motorway', 'trunk', 'primary']) } },
    { id: 'riverside', data: { source: 'nhu-nguyet-centerline' } },
  ]) {
    map.addLayer({
      id: `urban-${id}-centerline`, type: 'line', ...data, minzoom: 14.5,
      layout: { 'line-join': 'round' },
      paint: {
        'line-color': '#FFFFFF',
        'line-opacity': ['interpolate', ['linear'], ['zoom'], 14.5, 0, 15.2, 0.95],
        'line-width': ['interpolate', ['linear'], ['zoom'], 14.5, 0.5, 19, 1.65],
        'line-dasharray': [4, 5],
      },
    }, before);
  }
}

const { paper, ink, water, lime, yellow, pink } = comicColors;
const greenLayers = new Set(['park', 'landcover_wood', 'urban-green-landuse',
  'urban-green-landcover', 'thuan-phuoc-parks']);

/** Vệt highlight uốn lượn màu hồng #FF2E7E và trắng sát hai mép bờ Sông Hàn (không tốn shader) */
export const HAN_RIVER_HIGHLIGHTS = {
  type: 'FeatureCollection' as const,
  features: [
    {
      type: 'Feature' as const,
      properties: { tone: 'pink' },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [108.2289, 16.0635], [108.22845, 16.0658], [108.2281, 16.068],
          [108.22782, 16.0704], [108.22786, 16.0726], [108.22778, 16.0752],
          [108.22788, 16.078], [108.22772, 16.0808],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { tone: 'white' },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [108.22485, 16.0638], [108.22525, 16.0662], [108.22562, 16.0685],
          [108.22555, 16.0712], [108.22558, 16.0738], [108.22512, 16.0768],
          [108.22472, 16.0798], [108.22382, 16.0835], [108.22265, 16.0868],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { tone: 'pink' },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [108.22585, 16.0692], [108.22578, 16.0715], [108.22588, 16.0742], [108.2255, 16.0768],
        ],
      },
    },
    {
      type: 'Feature' as const,
      properties: { tone: 'white' },
      geometry: {
        type: 'LineString' as const,
        coordinates: [
          [108.22782, 16.0685], [108.22755, 16.071], [108.2276, 16.0735], [108.22748, 16.0762],
        ],
      },
    },
  ],
};

function brushLettering(text: string, color: string, border: string, accent: string, size: number) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-be-vietnam');
  const font = `italic 900 ${size * 3}px ${family || 'Arial'}, sans-serif`;
  ctx.font = font;
  const width = ctx.measureText(text).width;
  canvas.width = Math.ceil(width * 0.84 + 72);
  canvas.height = Math.ceil(size * 5.6);
  const y = size * 4.05;

  // Tapered comic brush swipe underneath the lettering.
  ctx.save();
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.moveTo(10, y + size * 0.45);
  ctx.quadraticCurveTo(canvas.width * 0.5, y - size * 0.35, canvas.width - 10, y + size * 0.15);
  ctx.lineTo(canvas.width - 18, y + size * 0.78);
  ctx.quadraticCurveTo(canvas.width * 0.48, y + size * 0.38, 16, y + size * 0.88);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.scale(0.84, 1);
  ctx.font = font;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Hard brush drop shadow + bold ink stroke + crisp comic fill.
  ctx.strokeStyle = accent;
  ctx.lineWidth = 18;
  ctx.strokeText(text, 30, y + 7);
  ctx.strokeStyle = border;
  ctx.lineWidth = 16;
  ctx.strokeText(text, 24, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, 24, y + 2);
  ctx.restore();
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function lettering(text: string, color: string, border: string, size: number) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-be-vietnam');
  const font = `italic 900 ${size * 3}px ${family || 'Arial'}, sans-serif`;
  ctx.font = font;
  const width = ctx.measureText(text).width;
  canvas.width = Math.ceil(width * 0.78 + 44);
  canvas.height = Math.ceil(size * 5);
  ctx.scale(0.78, 1);
  ctx.font = font;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = border;
  // lineWidth 15 @ pixelRatio 3 => crisp 2.5px halo around each letter edge.
  ctx.lineWidth = 15;
  const y = size * 3.75;
  ctx.strokeText(text, 20, y + 4);
  ctx.strokeText(text, 20, y);
  ctx.fillStyle = color;
  ctx.fillText(text, 20, y);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

const COMIC_STREET_ALIASES: Record<string, string> = {
  'Đường Như Nguyệt': 'Đường Như Nguyệt',
  'Như Nguyệt': 'Đường Như Nguyệt',
  'Nhu Nguyet': 'Đường Như Nguyệt',
  'Nhu Nguyet Street': 'Đường Như Nguyệt',
  'Đường Xuân Diệu': 'Đường Xuân Diệu',
  'Xuân Diệu': 'Đường Xuân Diệu',
  'Xuan Dieu': 'Đường Xuân Diệu',
  'Xuan Dieu Street': 'Đường Xuân Diệu',
  'Đường Đống Đa': 'Đường Đống Đa',
  'Đống Đa': 'Đường Đống Đa',
  'Dong Da': 'Đường Đống Đa',
  'Dong Da Street': 'Đường Đống Đa',
  'Đường 3 Tháng 2': 'Đường 3 Tháng 2',
  '3 Tháng 2': 'Đường 3 Tháng 2',
  'Ba Tháng Hai': 'Đường 3 Tháng 2',
  'Đường Phạm Văn Đồng': 'PHẠM VĂN ĐỒNG',
  'Phạm Văn Đồng': 'PHẠM VĂN ĐỒNG',
  'Pham Van Dong': 'PHẠM VĂN ĐỒNG',
  'Pham Van Dong Street': 'PHẠM VĂN ĐỒNG',
  'Đường Ngô Quyền': 'NGÔ QUYỀN',
  'Ngô Quyền': 'NGÔ QUYỀN',
  'Ngo Quyen': 'NGÔ QUYỀN',
  'Ngo Quyen Street': 'NGÔ QUYỀN',
};

function addLabels(map: Map) {
  // Labels for the main pilot & East Bank axes follow their own transportation_name features.
  const streets = [
    'Đường Như Nguyệt', 'Đường Xuân Diệu', 'Đường 3 Tháng 2', 'Đường Đống Đa',
    'PHẠM VĂN ĐỒNG', 'NGÔ QUYỀN',
  ];
  const streetAliases = Object.keys(COMIC_STREET_ALIASES);
  const nameExpr: ExpressionSpecification = ['coalesce', ['get', 'name:vi'], ['get', 'name'], ''];
  const iconMatchExpr = [
    'match', nameExpr,
    ...Object.entries(COMIC_STREET_ALIASES).flat(),
    '',
  ] as unknown as ExpressionSpecification;
  const layers = map.getStyle().layers;
  const names = layers.find(l => l.id === 'highway-name-minor');
  if (names?.type !== 'symbol') return;
  const before = layers.find(l => l.type === 'symbol')?.id;
  for (const street of streets) {
    map.addImage(street, lettering(street.toUpperCase(), yellow, ink, 18), { pixelRatio: 3 });
  }
  map.addLayer({
    id: 'comic-streets', type: 'symbol', source: names.source, 'source-layer': names['source-layer'],
    minzoom: 14.0, filter: ['in', nameExpr, ['literal', streetAliases]],
    layout: { 'symbol-placement': 'line-center', 'icon-image': iconMatchExpr,
      'icon-padding': 14, 'icon-size': ['interpolate',['linear'],['zoom'],14.0,0.52,15.5,0.72,17.5,1],
      'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'viewport', 'icon-keep-upright': true },
  }, before);
  for (const layer of layers) {
    if (layer.type !== 'symbol') continue;
    // Ẩn nhãn thành phố xám mặc định ("Da Nang") tránh đè lên thẻ công trình Chợ Hàn / Cầu Sông Hàn
    if (/^label_(city|town|village)|^place_(city|town|village)/i.test(layer.id)) {
      map.setLayoutProperty(layer.id, 'visibility', 'none');
      continue;
    }
    if (layer.id === 'waterway_line_label') {
      const filter = map.getFilter(layer.id) as ExpressionSpecification | undefined;
      map.setFilter(layer.id, ['all', filter ?? true, ['!', ['in', ['get','name'], ['literal', ['Sông Hàn','Hàn','Han River']]]]]);
    }
    if (layer['source-layer'] !== 'transportation_name' || layer.id.includes('shield')) continue;
    const original = map.getFilter(layer.id);
    map.setFilter(layer.id, ['all', (original ?? true) as ExpressionSpecification, ['!', ['in', nameExpr, ['literal', streetAliases]]]]);
    if (layer.id === names.id || layer.id === 'highway-name-path') {
      map.setLayerZoomRange(layer.id, COMIC_LOD.detailMinZoom, 24);
      map.setLayoutProperty(layer.id, 'text-size', ['interpolate', ['linear'], ['zoom'], 15.5, 9, 18, 12]);
      map.setLayoutProperty(layer.id, 'symbol-spacing', 380);
    }
    map.setPaintProperty(layer.id, 'text-color', paper);
    map.setPaintProperty(layer.id, 'text-halo-color', ink);
    map.setPaintProperty(layer.id, 'text-halo-width', 1.3);
  }
  map.addImage('comic-pond', lettering('HỒ ĐIỀU HÒA', '#fffef5', '#167296', 15), { pixelRatio: 3 });
  map.addImage('comic-river', brushLettering('SÔNG HÀN', paper, ink, '#0E5B7D', 24), { pixelRatio: 3 });
  // Tách 3 đoạn mặt nước thoáng giữa các cây cầu để chữ SÔNG HÀN không bao giờ đè lên Cầu Rồng hay Cầu Sông Hàn.
  map.addSource('comic-water-labels', { type: 'geojson', data: {
    type: 'FeatureCollection', features: [
      { type: 'Feature', properties: { icon: 'comic-pond' },
        geometry: { type: 'Point', coordinates: [108.21659, 16.09061] } },
      { type: 'Feature', properties: { icon: 'comic-river' },
        geometry: { type: 'LineString', coordinates: [[108.2273, 16.0532], [108.2272, 16.0582]] } },
      { type: 'Feature', properties: { icon: 'comic-river' },
        geometry: { type: 'LineString', coordinates: [[108.2271, 16.0642], [108.227, 16.0692]] } },
      { type: 'Feature', properties: { icon: 'comic-river' },
        geometry: { type: 'LineString', coordinates: [[108.2265, 16.0762], [108.2254, 16.0842], [108.2226, 16.0888]] } },
    ],
  } });
  map.addLayer({ id: 'comic-pond-label', type: 'symbol', source: 'comic-water-labels', minzoom: 15.2,
    filter: ['==',['get','icon'],'comic-pond'], layout: { 'icon-image': 'comic-pond',
      'icon-padding': 14, 'icon-size': ['interpolate',['linear'],['zoom'],15.2,0.54,16.5,0.78,17.8,1.12] } }, before);
  map.addLayer({ id: 'comic-han-label', type: 'symbol', source: 'comic-water-labels', minzoom: 12.8,
    filter: ['==',['get','icon'],'comic-river'], layout: { 'icon-image': 'comic-river',
      'symbol-placement': 'line-center', 'icon-keep-upright': true, 'icon-padding': 10,
      'icon-size': ['interpolate', ['linear'], ['zoom'], 12.8, 0.56, 14.5, 0.78, 16.5, 1],
      'icon-rotation-alignment': 'map', 'icon-pitch-alignment': 'viewport' } }, before);
}

// Measure frames during uninterrupted camera movement only. An idle map
// doesn't draw continuously, so measuring from page load would penalise it.
export function autoLite(map: Map) {
  let start = 0, lastMove = -Infinity, frames = 0;
  let dirty = false;
  function moved() {
    // A 360° drag uses a series of jumpTo calls, each with its own moveend.
    const now = performance.now();
    if (now - lastMove > 300 || document.hidden) {
      start = now;
      frames = 0;
    }
    lastMove = now;
    dirty = true;
  }
  function sample() {
    if (!dirty || document.hidden) return;
    dirty = false;
    frames++;
    const elapsed = lastMove - start;
    if (elapsed < 2000) return;
    const fps = frames * 1000 / elapsed;
    start = lastMove;
    frames = 0;
    if (fps >= 30) return;
    map.off('render', sample);
    map.off('move', moved);
    map.getContainer().dataset.lite = 'true';
    if (map.getPixelRatio() > 1) map.setPixelRatio(1);
  }
  map.on('move', moved);
  map.on('render', sample);
}

function addParkDots(map: Map) {
  const image = new Image(16, 16);
  let removed = false;
  map.once('remove', () => { removed = true; });
  image.onload = () => {
    if (removed) return;
    map.addImage('comic-park-dots', image);
    // Bake the green base and dots into a single repeat, so parks draw once.
    const pathTile = new ImageData(16, 16);
    for (let i = 0; i < pathTile.data.length; i += 4) pathTile.data.set([255, 246, 224, 255], i);
    map.addImage('comic-park-path', pathTile);
    for (const id of greenLayers) {
      if (!map.getLayer(id)) continue;
      map.setPaintProperty(id, 'fill-pattern', id === 'thuan-phuoc-parks'
        ? ['match', ['get', 'surface'], 'path', 'comic-park-path', 'comic-park-dots']
        : 'comic-park-dots');
    }
  };
  image.src = '/landmarks/park-halftone.svg';
}

const MAJOR_ROAD_COLOR: ExpressionSpecification = [
  'interpolate', ['linear'], ['zoom'],
  13.5, '#FFFDF5',
  14.0, '#FFFDF5',
  14.8, comicColors.asphalt,
];

const SECONDARY_ROAD_COLOR: ExpressionSpecification = [
  'interpolate', ['linear'], ['zoom'],
  13.5, '#EFE3C8',
  14.2, '#A9B0BA',
  15.4, comicColors.secondaryRoad,
];

const MINOR_ROAD_COLOR: ExpressionSpecification = [
  'interpolate', ['linear'], ['zoom'],
  15.2, '#F2E9D5',
  16.5, comicColors.minorRoad,
];

const WATER_OUTLINE_WIDTH: ExpressionSpecification = [
  'interpolate', ['linear'], ['zoom'],
  12, 0.8,
  14.0, 0.8,
  14.5, 1.5,
];

/** Swap only the base map paints. Rebuilding the style would drop the GLB layers. */
export function applyNightPalette(map: Map) {
  const restore: Array<() => void> = [];
  let removed = false;
  const onRemove = () => { removed = true; };
  map.on('remove', onRemove);
  function paint(id: string, property: string, value: string | number) {
    const original = map.getPaintProperty(id, property);
    map.setPaintProperty(id, property, value);
    restore.push(() => map.setPaintProperty(id, property, original ?? null));
  }
  for (const { id, type } of map.getStyle().layers) {
    if (type === 'background') paint(id, 'background-color', '#212536');
    if (type === 'fill') {
      if (id === 'water') paint(id, 'fill-color', '#155574');
      if (id === 'landuse_residential') paint(id, 'fill-color', '#292E43');
      if (id.endsWith('residential-fill')) paint(id, 'fill-color', '#72566A');
      if (greenLayers.has(id)) paint(id, 'fill-opacity', 0.5);
    }
    if (type === 'line') {
      if (id === 'waterway') paint(id, 'line-color', '#155574');
      if (id.endsWith('-asphalt')) paint(id, 'line-color',
        id.includes('minor') ? '#53566F' : id.includes('secondary') ? '#827895' : '#AD8192');
    }
  }
  return () => {
    if (removed) return;
    map.off('remove', onRemove);
    restore.forEach(reset => reset());
  };
}

export function applyComicTheme(map: Map) {
  addParkDots(map);
  autoLite(map);
  for (const layer of map.getStyle().layers) {
    const id = layer.id;
    if (layer.type === 'background') map.setPaintProperty(id, 'background-color', paper);
    if (layer.type === 'fill') {
      if (id === 'water') map.setPaintProperty(id, 'fill-color', water);
      if (id === 'landuse_residential') map.setPaintProperty(id, 'fill-color', paper);
      if (id === 'thuan-phuoc-bank-edge') map.setPaintProperty(id, 'fill-color', '#ffdb89');
      if (greenLayers.has(id)) {
        map.setPaintProperty(id, 'fill-color', ['match',['get','surface'],'path',paper,lime]);
        map.setPaintProperty(id, 'fill-outline-color', '#455127');
      }
    }
    if (layer.type === 'line') {
      if (id === 'waterway') map.setPaintProperty(id, 'line-color', water);
      if (id === 'urban-minor-curb') {
        map.setPaintProperty(id, 'line-color', comicColors.minorCurb);
      } else if (id === 'urban-secondary-curb') {
        map.setPaintProperty(id, 'line-color', comicColors.secondaryCurb);
      } else if (id.endsWith('-curb')) {
        map.setPaintProperty(id, 'line-color', ink);
      }
      if (id === 'urban-major-asphalt' || id === 'urban-riverside-asphalt') {
        map.setPaintProperty(id, 'line-color', MAJOR_ROAD_COLOR);
      } else if (id === 'urban-secondary-asphalt') {
        map.setPaintProperty(id, 'line-color', SECONDARY_ROAD_COLOR);
      } else if (id === 'urban-minor-asphalt') {
        map.setPaintProperty(id, 'line-color', MINOR_ROAD_COLOR);
      } else if (id.endsWith('-asphalt')) {
        map.setPaintProperty(id, 'line-color', comicColors.asphalt);
      }
      // Hide all dashed road/rail centerlines completely below zoom 14.5.
      if (layer.paint && 'line-dasharray' in layer.paint && !id.startsWith('boundary_')) {
        map.setLayerZoomRange(id, Math.max(layer.minzoom ?? 0, 14.5), layer.maxzoom ?? 24);
      }
      if (id === 'railway') {
        map.setLayerZoomRange(id, Math.max(layer.minzoom ?? 0, 14.5), layer.maxzoom ?? 24);
      }
    }
  }
  const river = map.getStyle().layers.find(layer => layer.id === 'water');
  if (river?.type === 'fill' && map.getLayer('waterway')) {
    const data = { source: river.source, 'source-layer': river['source-layer'], ...(river.filter && { filter: river.filter }) };
    // Pattern SVG nét sóng gợn mực đen rất thưa trên nền nước #3FC5E8 (không tốn shader).
    const waveSvg = new Image(256, 256);
    let removed = false;
    map.once('remove', () => { removed = true; });
    waveSvg.onload = () => {
      if (removed || !map.getLayer('waterway')) return;
      map.addImage('river-print', waveSvg, { pixelRatio: 2 });
      if (!map.getLayer('comic-wave-print')) {
        map.addLayer({
          id: 'comic-wave-print',
          type: 'fill',
          ...data,
          minzoom: 10,
          paint: { 'fill-pattern': 'river-print' },
        }, map.getLayer('comic-han-highlights') ? 'comic-han-highlights' : 'waterway');
      }
    };
    waveSvg.src = '/landmarks/han-river-waves.svg';

    map.addSource('han-river-highlights', { type: 'geojson', data: HAN_RIVER_HIGHLIGHTS });
    map.addLayer({
      id: 'comic-han-highlights',
      type: 'line',
      source: 'han-river-highlights',
      minzoom: 12,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': ['match', ['get', 'tone'], 'pink', pink, '#FFFFFF'],
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 1.4, 14.5, 2.6, 17, 4.4],
        'line-opacity': ['match', ['get', 'tone'], 'pink', 0.88, 0.92],
      },
    }, 'waterway');
    map.addLayer({ id: 'comic-bank', type: 'line', ...data, minzoom: 10,
      paint: { 'line-color': ink, 'line-width': WATER_OUTLINE_WIDTH } }, 'waterway');
    map.addLayer({ id: 'comic-water-highlight', type: 'line', ...data, minzoom: 15,
      paint: { 'line-color': '#cffff5', 'line-width': 1.4, 'line-offset': 3 } }, 'waterway');
  }
  addLabels(map);
}
