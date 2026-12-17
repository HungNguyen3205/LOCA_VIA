import type { ExpressionSpecification, GeoJSONFeature as MapGeoJSONFeature, GeoJSONSource, Map } from 'maplibre-gl';
import type { Feature, FeatureCollection, Polygon, Position } from 'geojson';

/**
 * Khối nhà 3D cho bản đồ nền OpenFreeMap (schema OpenMapTiles):
 *
 * 1. `locavia-buildings` – nhà THẬT từ OpenStreetMap (source-layer `building`, có `render_height`).
 * 2. `locavia-buildings-fill` – NHÀ PHỐ TỰ SINH dọc hai bên đường ở chỗ OSM thiếu dữ liệu (Đà Nẵng chỗ có chỗ không).
 *    Sinh ngay trong trình duyệt từ dữ liệu đường của tile đang xem → dùng được mọi nơi ở Việt Nam, không cần lưu trữ.
 *    Không đặt lên nhà thật, lòng đường, sông/hồ/biển, công viên; kích thước/chiều cao cố định theo toạ độ
 *    (kéo bản đồ không đổi hình). Chỉ sinh khi zoom ≥ FILL_MIN_ZOOM và trong khung nhìn, tối đa MAX_BOXES khối
 *    (máy yếu một nửa, bật Tiết kiệm dữ liệu thì không sinh). Kéo nhẹ trong vùng đã sinh thì dùng lại, không sinh lại.
 */

const REAL_LAYER = 'locavia-buildings';
const FILL_LAYER = 'locavia-buildings-fill';
const FILL_SOURCE = 'locavia-buildings-fill';
const REAL_MIN_ZOOM = 14.5;
const FILL_MIN_ZOOM = 15;
const MAX_BOXES = 6000;

/** Máy yếu (≤ 4 nhân hoặc ≤ 4 GB RAM) sinh ít nhà hơn; bật Tiết kiệm dữ liệu thì không sinh */
function fillBudget(): number {
  if (typeof navigator === 'undefined') return MAX_BOXES;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return 0;
  if ((nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4) return MAX_BOXES / 2;
  return MAX_BOXES;
}

/** Nửa bề rộng lòng đường (m) theo loại đường */
const ROAD_HALF_WIDTH: Record<string, number> = { trunk: 11, primary: 9, secondary: 7.5, tertiary: 6, minor: 4 };
/** Đường có nhà hai bên (bỏ đường nội bộ, lối đi, đường ray) */
const FRONTAGE_CLASSES = new Set(Object.keys(ROAD_HALF_WIDTH));
/** Không sinh nhà trên các vùng này */
const BLOCKING_LAYERS = ['water', 'park'] as const;
const BLOCKING_LANDCOVER = new Set(['wood', 'grass', 'wetland', 'sand', 'farmland']);
const BLOCKING_LANDUSE = new Set(['cemetery', 'stadium', 'pitch', 'military', 'railway', 'quarry']);

/** Bảng màu pastel cùng tông bản đồ (kem, đào, hồng nhạt, xanh bạc hà nhạt, xanh trời nhạt) */
const FILL_TONES = ['#fbe6c4', '#f8d9b4', '#fae9d2', '#f3dcc6', '#f6d3c0', '#e8ead2', '#e3ecef'];

const CELL = 4; // m – lưới kiểm tra chồng lấn

export function addLocaviaBuildings(map: Map) {
  const base = map.getStyle().layers?.find((l) => l.id === 'building');
  if (!base || !('source' in base) || typeof base.source !== 'string') return; // style không có lớp nhà OpenMapTiles
  const source = base.source;
  map.setLayoutProperty('building', 'visibility', 'none'); // lớp nhà phẳng mặc định
  const beforeId = map.getStyle().layers?.find((l) => l.type === 'symbol')?.id; // nhãn nằm trên khối nhà

  const growIn = (h: ExpressionSpecification, from: number): ExpressionSpecification =>
    ['interpolate', ['linear'], ['zoom'], from, 0, from + 0.6, h];

  map.addLayer(
    {
      id: REAL_LAYER,
      type: 'fill-extrusion',
      source,
      'source-layer': 'building',
      minzoom: REAL_MIN_ZOOM,
      paint: {
        'fill-extrusion-color': [
          'interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 8],
          0, '#f6e2bb', 15, '#f2d3a5', 40, '#ecc6a0', 90, '#dfb9ab',
        ],
        'fill-extrusion-height': growIn(['max', ['coalesce', ['get', 'render_height'], 8], 4], REAL_MIN_ZOOM),
        'fill-extrusion-base': growIn(['coalesce', ['get', 'render_min_height'], 0], REAL_MIN_ZOOM),
        'fill-extrusion-opacity': 0.95,
        'fill-extrusion-vertical-gradient': true,
      },
    },
    beforeId,
  );

  map.addSource(FILL_SOURCE, { type: 'geojson', data: emptyCollection(), tolerance: 0, buffer: 8 });
  map.addLayer(
    {
      id: FILL_LAYER,
      type: 'fill-extrusion',
      source: FILL_SOURCE,
      minzoom: FILL_MIN_ZOOM,
      paint: {
        'fill-extrusion-color': ['match', ['get', 'tone'], ...FILL_TONES.flatMap((c, i) => [i, c]), FILL_TONES[0]] as unknown as ExpressionSpecification,
        'fill-extrusion-height': growIn(['get', 'h'], FILL_MIN_ZOOM),
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0.95,
        'fill-extrusion-vertical-gradient': true,
      },
    },
    beforeId,
  );

  // Vùng đã sinh: kéo bản đồ trong vùng này + zoom gần như cũ + tile đã đủ → dùng lại, không sinh lại
  let done: { w: number; s: number; e: number; n: number; zoom: number; complete: boolean } | null = null;
  let timer = 0;
  const refresh = () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      const src = map.getSource(FILL_SOURCE) as GeoJSONSource | undefined;
      if (!src) return;
      const zoom = map.getZoom();
      if (zoom < FILL_MIN_ZOOM - 0.3) {
        if (done) src.setData(emptyCollection());
        done = null;
        return;
      }
      const b = map.getBounds();
      if (done && done.complete && Math.abs(zoom - done.zoom) < 0.6 &&
          b.getWest() >= done.w && b.getEast() <= done.e && b.getSouth() >= done.s && b.getNorth() <= done.n) return;
      const t0 = performance.now();
      const { data, area } = generateFill(map, source);
      src.setData(data);
      done = { ...area, zoom, complete: map.areTilesLoaded() };
      if (process.env.NODE_ENV !== 'production') lastFillStats = { boxes: data.features.length, ms: Math.round(performance.now() - t0) };
    }, 250);
  };
  map.on('moveend', refresh);
  map.on('idle', () => {
    if (done && !done.complete) refresh(); // lần sinh trước khi tile chưa tải đủ → sinh lại cho đủ
  });
  refresh();
}

/** Chỉ khi dev: số khối nhà tự sinh và thời gian sinh lần gần nhất (kiểm tra hiệu năng) */
export let lastFillStats = { boxes: 0, ms: 0 };
if (typeof window !== 'undefined' && process.env.NODE_ENV !== 'production') {
  Object.defineProperty(window, '__locaviaFillStats', { get: () => lastFillStats, configurable: true });
}

function emptyCollection(): FeatureCollection {
  return { type: 'FeatureCollection', features: [] };
}

/* ------------------------------------------------------------------ */
/*  Sinh nhà phố                                                       */
/* ------------------------------------------------------------------ */

type XY = [number, number];

function generateFill(map: Map, source: string): { data: FeatureCollection; area: { w: number; s: number; e: number; n: number } } {
  const budget = fillBudget();
  const center = map.getCenter();
  const kx = 111_320 * Math.cos((center.lat * Math.PI) / 180);
  const ky = 110_574;
  const toXY = (p: Position): XY => [(p[0] - center.lng) * kx, (p[1] - center.lat) * ky];
  const toLngLat = (p: XY): Position => [p[0] / kx + center.lng, p[1] / ky + center.lat];

  // Chỉ sinh trong khung nhìn (nới 35% để kéo nhẹ không phải sinh lại)
  const b = map.getBounds();
  const padX = (b.getEast() - b.getWest()) * 0.25;
  const padY = (b.getNorth() - b.getSouth()) * 0.25;
  const area = { w: b.getWest() - padX * 0.6, e: b.getEast() + padX * 0.6, s: b.getSouth() - padY * 0.6, n: b.getNorth() + padY * 0.6 };
  const [minX, minY] = toXY([b.getWest() - padX, b.getSouth() - padY]);
  const [maxX, maxY] = toXY([b.getEast() + padX, b.getNorth() + padY]);
  const inView = (p: XY) => p[0] >= minX && p[0] <= maxX && p[1] >= minY && p[1] <= maxY;

  // Lưới chiếm chỗ (mảng số, phủ vùng sinh + 40 m): EMPTY = trống; -1 = nhà thật; -2 = nhiều đường (giao lộ);
  // >= 0 = lòng đường / nhà tự sinh của đường số i. Ngoài lưới coi như trống.
  const EMPTY = -3;
  const gx0 = minX - 40, gy0 = minY - 40;
  const cols = Math.ceil((maxX - minX + 80) / CELL), rows = Math.ceil((maxY - minY + 80) / CELL);
  const grid = new Int32Array(cols * rows).fill(EMPTY);
  const key = (x: number, y: number) => {
    const cx = Math.floor((x - gx0) / CELL), cy = Math.floor((y - gy0) / CELL);
    return cx < 0 || cy < 0 || cx >= cols || cy >= rows ? -1 : cy * cols + cx;
  };
  const set = (p: XY, v: number) => {
    const k = key(p[0], p[1]);
    if (k >= 0) grid[k] = v;
  };
  const mark = (p: XY, owner: number) => {
    const k = key(p[0], p[1]);
    if (k < 0) return;
    const cur = grid[k];
    if (cur === EMPTY) grid[k] = owner;
    else if (cur !== owner && cur !== -1) grid[k] = -2;
  };
  const blockedFor = (p: XY, owner: number) => {
    const k = key(p[0], p[1]);
    if (k < 0) return false;
    const cur = grid[k];
    return cur !== EMPTY && cur !== owner;
  };

  const query = (sourceLayer: string) => map.querySourceFeatures(source, { sourceLayer });

  // 1. Nhà thật → chiếm chỗ theo khung bao (nới 1 m)
  for (const f of query('building')) {
    for (const ring of outerRings(f)) {
      const pts = ring.map(toXY);
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
      if (x1 < minX || x0 > maxX || y1 < minY || y0 > maxY || (x1 - x0) * (y1 - y0) > 250_000) continue;
      for (let x = x0; x <= x1 + CELL; x += CELL) for (let y = y0; y <= y1 + CELL; y += CELL) set([Math.min(x, x1), Math.min(y, y1)], -1);
    }
  }

  // 2. Vùng cấm (nước, công viên, rừng…) → kiểm tra điểm nằm trong đa giác
  const blockers: { box: [number, number, number, number]; rings: XY[][] }[] = [];
  const addBlocker = (f: MapGeoJSONFeature) => {
    const rings = polygonRings(f).map((r) => r.map(toXY));
    if (rings.length === 0) return;
    const all = rings.flat();
    blockers.push({ box: [Math.min(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[0])), Math.max(...all.map((p) => p[1]))], rings });
  };
  for (const layer of BLOCKING_LAYERS) query(layer).forEach(addBlocker);
  query('landcover').filter((f) => BLOCKING_LANDCOVER.has(String(f.properties.class))).forEach(addBlocker);
  query('landuse').filter((f) => BLOCKING_LANDUSE.has(String(f.properties.class))).forEach(addBlocker);
  // Nhớ kết quả theo ô 12 m (nhà sát nhau dùng chung) – tránh tính lại đa giác sông/biển hàng nghìn đỉnh
  const blockerCache = new globalThis.Map<number, boolean>();
  const inBlocker = (p: XY) => {
    const k = Math.floor(p[0] / 12) * 100_003 + Math.floor(p[1] / 12);
    let v = blockerCache.get(k);
    if (v === undefined) {
      v = blockers.some(({ box, rings }) => p[0] >= box[0] && p[0] <= box[2] && p[1] >= box[1] && p[1] <= box[3] && insideRings(p, rings));
      blockerCache.set(k, v);
    }
    return v;
  };
  const nearView = (p: XY) => p[0] >= minX - 40 && p[0] <= maxX + 40 && p[1] >= minY - 40 && p[1] <= maxY + 40;

  // 3. Mọi tuyến đường → chiếm chỗ lòng đường
  const transport = query('transportation');
  const roads: { line: XY[]; half: number; major: boolean; owner: number; dist: number }[] = [];
  transport.forEach((f, i) => {
    const cls = String(f.properties.class);
    const half = ROAD_HALF_WIDTH[cls] ?? 2.5;
    for (const line of lineStrings(f)) {
      const pts = line.map(toXY);
      for (let s = 1; s < pts.length; s++) {
        const [a, c] = [pts[s - 1], pts[s]];
        if (!nearView(a) && !nearView(c)) continue;
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
        const n = Math.max(1, Math.ceil(len / CELL));
        const nx = -(c[1] - a[1]) / (len || 1), ny = (c[0] - a[0]) / (len || 1);
        for (let k = 0; k <= n; k++) {
          const t = k / n;
          const p: XY = [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
          for (let w = -half; w <= half + 0.01; w += Math.max(CELL, half)) mark([p[0] + nx * w, p[1] + ny * w], i);
        }
      }
      const brunnel = String(f.properties.brunnel ?? '');
      if (FRONTAGE_CLASSES.has(cls) && brunnel !== 'bridge' && brunnel !== 'tunnel' && pts.some(nearView)) {
        const mid = pts[Math.floor(pts.length / 2)];
        roads.push({ line: pts, half, major: half >= 7.5, owner: i, dist: Math.hypot(mid[0], mid[1]) });
      }
    }
  });

  // 4. Dãy nhà ống hai bên đường – đường gần tâm màn hình trước (đủ MAX_BOXES thì dừng ở rìa)
  const features: Feature<Polygon>[] = [];
  roads.sort((x, y) => x.dist - y.dist);
  roads.forEach((road) => {
    if (features.length >= budget) return;
    const { line, half, major, owner } = road;
    for (let s = 1; s < line.length && features.length < budget; s++) {
      const a = line[s - 1], c = line[s];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (len < 12) continue;
      const ux = (c[0] - a[0]) / len, uy = (c[1] - a[1]) / len;
      for (const side of [-1, 1]) {
        const nx = -uy * side, ny = ux * side;
        // Chừa 10 m hai đầu đoạn (giao lộ, khúc cua)
        let t = 10;
        while (t < len - 10 && features.length < budget) {
          const anchor: XY = [a[0] + ux * t, a[1] + uy * t];
          const r = hash(Math.round(anchor[0] + center.lng * kx), Math.round(anchor[1] + center.lat * ky), side);
          const width = 4 + r[0] * 3; // nhà ống 4–7 m mặt tiền
          if (t + width > len - 10) break;
          const setback = half + 1.5;
          const skip = r[2] < 0.07; // khoảng trống / kiệt
          // Nhà sâu 9–18 m; vướng kiệt / nhà phía sau thì thử nông dần (khu dân cư nhiều kiệt nhỏ)
          let box: XY[] | null = null;
          let mid: XY = anchor;
          if (!skip) {
            for (const depth of [9 + r[1] * 9, 8, 5.5]) {
              const cand = rect(anchor, ux, uy, nx, ny, width, setback, depth);
              const m: XY = [anchor[0] + ux * width / 2 + nx * (setback + depth / 2), anchor[1] + uy * width / 2 + ny * (setback + depth / 2)];
              if (!inView(m)) break;
              if ([m, cand[2], cand[3]].every((p) => !blockedFor(p, owner))) {
                box = cand;
                mid = m;
                break;
              }
            }
          }
          if (box && !inBlocker(mid)) {
            [mid, box[2], box[3]].forEach((p) => set(p, owner));
            let floors = 1 + Math.floor(r[3] * 4) + (major ? Math.floor(r[4] * 4) : 0);
            if (r[4] > 0.985) floors += 6 + Math.floor(r[3] * 8); // thỉnh thoảng có toà cao
            features.push({
              type: 'Feature',
              properties: { h: floors * 3.4 + 1, tone: Math.floor(r[5] * FILL_TONES.length) },
              geometry: { type: 'Polygon', coordinates: [[...box, box[0]].map(toLngLat)] },
            });
          }
          t += width + (r[2] > 0.9 ? 2.5 : 0.25);
        }
      }
    }
  });
  return { data: { type: 'FeatureCollection', features }, area };
}

/** Hình chữ nhật: 2 góc trước (sát đường) rồi 2 góc sau, theo thứ tự vòng */
function rect(anchor: XY, ux: number, uy: number, nx: number, ny: number, width: number, setback: number, depth: number): XY[] {
  const f0: XY = [anchor[0] + nx * setback, anchor[1] + ny * setback];
  const f1: XY = [f0[0] + ux * width, f0[1] + uy * width];
  const b1: XY = [f1[0] + nx * depth, f1[1] + ny * depth];
  const b0: XY = [f0[0] + nx * depth, f0[1] + ny * depth];
  return [f0, f1, b1, b0];
}

/** 6 số giả ngẫu nhiên [0,1) cố định theo toạ độ (kéo bản đồ không đổi hình) */
function hash(x: number, y: number, side: number): number[] {
  let h = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(side + 7, 83492791)) >>> 0;
  const out: number[] = [];
  for (let i = 0; i < 6; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
    out.push(h / 4294967296);
  }
  return out;
}

function lineStrings(f: MapGeoJSONFeature): Position[][] {
  const g = f.geometry;
  if (g.type === 'LineString') return [g.coordinates];
  if (g.type === 'MultiLineString') return g.coordinates;
  return [];
}

function polygonRings(f: MapGeoJSONFeature): Position[][] {
  const g = f.geometry;
  if (g.type === 'Polygon') return g.coordinates;
  if (g.type === 'MultiPolygon') return g.coordinates.flat();
  return [];
}

function outerRings(f: MapGeoJSONFeature): Position[][] {
  const g = f.geometry;
  if (g.type === 'Polygon') return g.coordinates.slice(0, 1);
  if (g.type === 'MultiPolygon') return g.coordinates.map((p) => p[0]);
  return [];
}

/** Even-odd: lỗ trong đa giác (đảo giữa hồ) tự được tính đúng */
function insideRings(p: XY, rings: XY[][]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}
