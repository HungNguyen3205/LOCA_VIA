import type * as Three from 'three';
import type { LngLatBounds, MercatorCoordinate } from 'maplibre-gl';

type ThreeModule = typeof Three;
type Point = [number, number, number];
type Project = (lngLat: [number, number]) => MercatorCoordinate;

// One OSM way per deck. Opposite carriageways and detached walks can have
// different lengths, widths and even different approaches.
export interface BridgeWay {
  id: number;
  name?: string;
  kind: string;
  width: number;
  lanes?: number;
  oneWay?: boolean;
  path: number[][];
}

export function bridgeExtent({ path }: BridgeWay) {
  const x = path.map(p => p[0]);
  const y = path.map(p => p[1]);
  let length = 0;
  for (let i = 1; i < path.length; i++) {
    length += Math.hypot((x[i] - x[i - 1]) * 106890, (y[i] - y[i - 1]) * 111195);
  }
  const pad = 0.00015;
  return {
    west: Math.min(...x) - pad, east: Math.max(...x) + pad,
    south: Math.min(...y) - pad, north: Math.max(...y) + pad,
    minZoom: length >= 120 ? 14 : length >= 45 ? 15 : length >= 15 ? 16 : 17,
  };
}

// Local frame in metres, Y up. Bake the light and ink into one indexed mesh
// so decks, railings, markings and supports share a single draw call.
export function bridgeGeometry(T: ThreeModule, way: BridgeWay, project: Project) {
  const points = way.path.map(([lng, lat]) => project([lng, lat]));
  const base = points[0];
  const unit = base.meterInMercatorCoordinateUnits();
  const raw = points.map(p => new T.Vector2((p.x - base.x) / unit, (p.y - base.y) / unit));
  // Smooth the few sampled corners of the Golden Bridge without moving the approaches.
  const path = way.kind === 'gold'
    ? new T.SplineCurve(raw).getPoints(48)
    : raw;
  const stations = [0];
  for (let i = 1; i < path.length; i++) {
    stations.push(stations[i - 1] + path[i].distanceTo(path[i - 1]));
  }
  const length = stations[stations.length - 1];
  const half = way.width / 2;
  const road = way.kind === 'road';
  const rail = way.kind === 'rail';
  const gold = way.kind === 'gold';
  const lantern = way.kind === 'lantern';
  const rise = gold ? 14 : lantern ? 7 : Math.min(road ? 10 : 6, length * 0.038);
  const depth = Math.min(1.25, 0.25 + rise * 0.12);
  const ink = 0x191c29, paper = 0xfff5d5, shadow = 0x54566b, stone = 0xb8b6b4;
  const accent = gold ? 0xffc22f : lantern || rail || way.name === 'Cầu Đỏ' ? 0xea4641
    : way.name === 'Cầu Nguyễn Tri Phương' ? 0x28cfe2 : way.name === 'Cầu Hòa Xuân' ? 0xff4382 : 0xffcf41;
  const pos: number[] = [], colors: number[] = [], indices: number[] = [];
  const palette = new Map<number, Three.Color>();
  function face(a: Point, b: Point, c: Point, d: Point, color: number) {
    const start = pos.length / 3;
    pos.push(...a, ...b, ...c, ...d);
    if (!palette.has(color)) palette.set(color, new T.Color(color));
    const { r, g, b: blue } = palette.get(color)!;
    for (let k = 0; k < 4; k++) colors.push(r, g, blue);
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  // Interpolate by arc length, retaining every bend in the original centreline.
  const normals = path.map((_, i) => path[Math.min(i + 1, path.length - 1)].clone()
    .sub(path[Math.max(0, i - 1)]).normalize());
  function section(s: number) {
    let i = 1;
    while (i < stations.length - 1 && stations[i] < s) i++;
    const u = (s - stations[i - 1]) / (stations[i] - stations[i - 1]);
    const p = path[i - 1].clone().lerp(path[i], u);
    const dir = normals[i - 1].clone().lerp(normals[i], u).normalize();
    const t = s / length;
    const y = 0.15 + rise * (4 * t * (1 - t));
    const at = (offset: number, height: number, along = 0): Point =>
      [p.x - dir.y * offset + dir.x * along, y + height, p.y + dir.x * offset + dir.y * along];
    function block(x: number, low: number, high: number, width: number, size: number, color: number, side = shadow) {
      const l = x - width / 2, r = x + width / 2, z = size / 2;
      face(at(l, high, -z), at(r, high, -z), at(r, high, z), at(l, high, z), color);
      for (const sign of [-1, 1]) {
        const edge = sign < 0 ? l : r;
        face(at(edge, low, z), at(edge, high, z), at(edge, high, -z), at(edge, low, -z), side);
        face(at(l, low, sign*z), at(r, low, sign*z), at(r, high, sign*z), at(l, high, sign*z), color);
      }
    }
    return { at, block, y };
  }

  let a = section(0);
  for (let i = 1; i < stations.length; i++) {
    const span = stations[i] - stations[i - 1];
    const count = Math.ceil(span / (lantern || gold ? 3 : 10));
    for (let j = 1; j <= count; j++) {
      const b = section(stations[i - 1] + span * j / count);
      function strip(x: number, y: number, endX: number, endY: number, color: number) {
        face(a.at(x,y), b.at(x,y), b.at(endX,endY), a.at(endX,endY), color);
      }
      strip(-half, 0, half, 0, road ? 0x383c49 : rail ? 0x614d50 : 0xc58853);
      for (const side of [-1, 1]) {
        const edge = side * half;
        if (gold) {
          // Gilded steel fascia, bronze underside and open guardrail.
          strip(edge, -depth, edge, -0.84, 0x482d23);
          strip(edge, -0.84, edge, -0.16, 0xcf8221);
          strip(edge, -0.16, edge, 0, 0xffe993);
          strip(edge, 0, edge - side * 0.64, 0.08, 0xe7a343);
          strip(edge, 0, edge, 0.25, 0x915021);
          strip(edge, 0.6, edge, 0.74, 0xe5a028);
          strip(edge, 1.04, edge, 1.34, 0xffbd22);
          strip(edge, 1.34, edge - side * 0.24, 1.34, 0xfff1a5);
          continue;
        }
        strip(edge, -depth, edge, 0, ink);
        strip(edge, 0, edge - side * Math.min(0.5, half * 0.18), 0.06, paper);
        strip(edge, 0, edge, 0.34, stone);
        strip(edge, 0.34, edge, 0.46, ink);
        const top = rail ? 2.9 : 1.1;
        strip(edge, top - 0.44, edge, top, accent);
        strip(edge, top, edge - side * 0.16, top, ink);
        if (rail) strip(side * 0.62, 0.06, side * 0.45, 0.06, paper);
      }
      a = b;
    }
  }

  const lanes = way.lanes ?? 1;
  for (let s = 4; road && s < length - 1.5; s += 7) {
    const from = section(s - 1.45), to = section(s + 1.45);
    for (let k = 1; k < lanes; k++) {
      const x = (k / lanes - 0.5) * (way.width - 1);
      face(from.at(x - 0.1, 0.09), from.at(x + 0.1, 0.09), to.at(x + 0.1, 0.09), to.at(x - 0.1, 0.09),
        !way.oneWay && k * 2 === lanes ? 0xffde59 : paper);
    }
  }
  const bays = Math.ceil(length / (road ? 36 : 24));
  for (let i = 1; i < bays; i++) {
    if (gold && i > 1 && i < bays - 1) continue;
    const { block, y } = section(i * length / bays);
    block(0, -y, -depth, half * 0.85, 1.55, stone);
    block(0, -depth - 0.65, -depth, half * 1.8, 2.1, paper);
    block(0, -y, -y + 0.45, half * 1.3, 2.6, shadow, ink);
  }
  const step = gold ? 1.45 : lantern ? 2.5 : rail ? 6 : road ? 7 : 4;
  const panels = Math.ceil(length / step);
  for (let i = 0; i <= panels; i++) {
    const s = i * length / panels;
    const { block, at } = section(s);
    for (const sign of [-1, 1]) {
      const x = half * sign;
      block(x, 0, rail ? 3 : gold ? 1.4 : 1.15, 0.18, 0.21, gold ? accent : ink, ink);
      if (rail && i < panels) {
        const next = section((i + 1) * length / panels);
        const h = i % 2 ? 2.6 : 0.4;
        face(at(x,h), at(x,h + 0.26), next.at(x,3.26-h), next.at(x,3-h), accent);
      }
      if (road && i > 0 && i < panels && i % 5 === 2 && (!way.oneWay || sign > 0) && length > 75) {
        block(x, 0, 5.6, 0.16, 0.19, ink, ink);
        block(x - sign * 0.7, 5.45, 5.65, 1.55, 0.22, ink, ink);
        block(x - sign * 1.3, 5.33, 5.53, 0.84, 0.4, 0xffdc59);
      }
      if (lantern && i % 3 === 1) {
        block(x, 1, 2.5, 0.13, 0.13, ink);
        block(x, 2.05, 2.7, 0.46, 0.46, accent, 0x992430);
        block(x, 2.7, 2.8, 0.52, 0.52, ink);
      }
    }
  }

  if (gold) {
    // Timber joints and alternating clusters of flowers on the two parapets.
    for (let s = 0.85; s < length - 0.4; s += 0.85) {
      const { at, block } = section(s);
      face(at(-half, 0.045), at(half, 0.045), at(half, 0.045, 0.05), at(-half, 0.045, 0.05), 0x774422);
      if (Math.floor(s / 5) % 3 === 1) continue;
      for (const sign of [-1, 1]) {
        const x = (half - 0.38) * sign;
        const bloom = 0.49 + Math.sin(s * 6 + sign) * 0.09;
        block(x, 0.13, 0.36, 0.42, 0.86, 0x62773e, 0x324e33);
        block(x, 0.34, bloom, 0.34, 0.55, 0xff8dbe, 0xb74988);
      }
    }
    // The two mirrored wrists open into the palms below the deck. Sections
    // taper and turn inward at each knuckle to give the fingers a curled profile.
    for (const side of [-1, 1]) {
      const { at, y } = section(length * (0.5 + side * 0.158));
      const shades = [0xbeb89f, 0xd7d0b4, 0xeee2c6, 0xe0d8c0, 0xbcb49e, 0xa49e8b,
        0x847e70, 0x706f63, 0x7c7b6e, 0x92907d, 0xa8a58f, 0xb6ae96];
      function stoneForm(rings: number[][], seed: number) {
        const slices = rings.map(([x, h, z, rx, rz], i) => shades.map((_, j) => {
          const angle = Math.PI * j / 6;
          const weathering = 1 + 0.036 * Math.sin(i * 23 + j * 13 + seed);
          return at(x + rx * Math.cos(angle) * weathering, h,
            side * (z + rz * Math.sin(angle) * weathering));
        }));
        for (let i = 1; i < slices.length; i++) {
          const prev = slices[i - 1], curr = slices[i];
          for (let j = 0; j < shades.length; j++) {
            const k = (j + 1) % shades.length;
            const moss = Math.sin(j * 13 + seed * 17 + i * 2) > 0.8 && (i < 3 || seed === 0);
            const shade = shades[side === 1 ? j : shades.length - j - 1];
            const color = moss ? 0x788053 : i === slices.length - 1 ? 0xe5dabe : shade;
            face(prev[j], prev[k], curr[k], curr[j], color);
          }
        }
      }
      stoneForm([[2.7, -y, 2, 5.5, 5], [2.2, -y * 0.7, 1.5, 4.5, 4.6],
        [1, -6.7, 0.6, 4.4, 5.4], [0.3, -4.4, 0, 5.6, 6.6],
        [0.2, -2.8, 0, 5.3, 6.8], [0.2, -1.3, 0, 3.7, 5.4],
        [0.2, -1.2, 0, 0, 0]], 0);
      // The thumb sits forward, on the opposite side of the handrail.
      stoneForm([[-1.4, -5.7, -1.6, 2.8, 2.7], [-3.7, -3, -2.5, 2.1, 2.3],
        [-4.8, -0.5, -3.1, 1.62, 1.85], [-5.1, 1.6, -3.35, 1.5, 1.58],
        [-4.9, 2.9, -3.55, 1.23, 1.39], [-4.55, 3.7, -3.7, 0.88, 1],
        [-4.36, 4, -3.8, 0, 0]], 1);
      for (let n = 0; n < 4; n++) {
        const z = (n - 1.5) * 2.82;
        const h = [6.3, 7.8, 6.9, 4.6][n] + side * 0.33;
        const reach = [5.15, 5.6, 5.45, 5.05][n];
        stoneForm([[2.4, -4.5, z * 0.85, 2.55, 1.95], [4.35, -2, z, 1.95, 1.69],
          [reach, 0.4, z * 1.04, 1.5, 1.45], [reach + 0.23, h * 0.41, z * 1.1, 1.33, 1.29],
          [reach + 0.15, h * 0.59, z * 1.12, 1.37, 1.32],
          [reach - 0.37, h * 0.81, z * 1.14, 1.16, 1.2],
          [reach - 1.06, h, z * 1.15, 1.03, 1.09],
          [reach - 1.5, h + 0.58, z * 1.15, 0.71, 0.83],
          [reach - 1.76, h + 0.83, z * 1.15, 0, 0]], n + 2);
      }
    }
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new T.Uint8BufferAttribute(colors.map(c => Math.round(255 * c)), 3, true));
  geometry.setIndex(indices);
  return geometry;
}

export type DeckExtent = ReturnType<typeof bridgeExtent> & { way: BridgeWay };

export function createRegionalBridges(T: ThreeModule, ways: BridgeWay[], project: Project) {
  const origin = project([108.18, 16.04]);
  const scale = origin.meterInMercatorCoordinateUnits();
  const matrix = new T.Matrix4().makeTranslation(origin.x, origin.y, 0)
    .scale(new T.Vector3(scale, -scale, scale)).multiply(new T.Matrix4().makeRotationX(Math.PI / 2));
  const scene = new T.Scene();
  const material = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
  const candidates = ways.map(way => ({ way, ...bridgeExtent(way) }));
  const cache = new Map<number, Three.Mesh>();
  const visible: DeckExtent[] = [];
  return {
    visible,
    prepare(bounds: LngLatBounds, zoom: number, repaint: () => void) {
      const west = bounds.getWest(), east = bounds.getEast(), south = bounds.getSouth(), north = bounds.getNorth();
      for (const mesh of cache.values()) mesh.visible = false;
      visible.length = 0;
      let built = 0, pending = false;
      if (zoom >= 14) for (const entry of candidates) {
        if (zoom < entry.minZoom || entry.east < west || entry.west > east ||
          entry.north < south || entry.south > north) continue;
        const { way } = entry;
        let mesh = cache.get(way.id);
        if (!mesh) {
          if (built >= 3) { pending = true; continue; }
          built++;
          mesh = new T.Mesh(bridgeGeometry(T, way, project), material);
          const [lng, lat] = way.path[0];
          const anchor = project([lng, lat]);
          mesh.position.set((anchor.x - origin.x) / scale, 0, (anchor.y - origin.y) / scale);
          mesh.scale.setScalar(anchor.meterInMercatorCoordinateUnits() / scale);
          mesh.matrixAutoUpdate = false;
          mesh.updateMatrix();
          scene.add(mesh);
          cache.set(way.id, mesh);
        }
        mesh.visible = true;
        visible.push(entry);
      }
      if (pending) repaint();
      if (cache.size > 48) for (const [id, mesh] of cache) {
        if (mesh.visible) continue;
        scene.remove(mesh);
        mesh.geometry.dispose();
        cache.delete(id);
        if (cache.size <= 48) break;
      }
      return visible.length;
    },
    render(renderer: Three.WebGLRenderer, camera: Three.Camera, mapMatrix: Three.Matrix4) {
      camera.projectionMatrix.multiplyMatrices(mapMatrix, matrix);
      renderer.render(scene, camera);
    },
    dispose() {
      for (const mesh of cache.values()) mesh.geometry.dispose();
      cache.clear();
      scene.clear();
      material.dispose();
    },
  };
}
