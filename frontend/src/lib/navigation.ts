import type { GeoPoint, RouteResponse, TravelMode } from '@locavia/shared';

/**
 * Tính toán dẫn đường từng bước – chạy hoàn toàn trong trình duyệt (vị trí không gửi đi đâu,
 * trừ khi phải tính lại đường).
 */

/** Lệch khỏi đường quá ngưỡng này (mét, cộng thêm sai số GPS) → tính lại đường */
export const OFF_ROUTE_METERS = 40;
/** Tới gần quán trong bán kính này → coi như tới nơi, gợi ý check-in (RULE-02: 50 m) */
export const ARRIVE_METERS = 50;
/** Đọc trước chỗ rẽ bao nhiêu mét */
export const ANNOUNCE_METERS: Record<TravelMode, number> = { motorbike: 120, car: 180, walk: 30 };

/** Đánh giá vị trí thực trước khi xử lý đoạn đường gần nhất, nhất là khi GPS nhảy qua đích. */
export function classifyFix(accuracy: number, toDestination: number, offRoute: number) {
  if (!Number.isFinite(accuracy) || accuracy > 60) return 'lowAccuracy';
  if (toDestination <= ARRIVE_METERS) return 'arrived';
  if (offRoute > OFF_ROUTE_METERS + Math.min(accuracy, 30)) return 'offRoute';
  return 'onRoute';
}

type LngLat = [number, number];

/** Chiếu phẳng quanh 1 điểm (đủ chính xác trong vài km) → mét */
function toXY([lng, lat]: LngLat, lat0: number): [number, number] {
  const k = 111_320;
  return [lng * k * Math.cos((lat0 * Math.PI) / 180), lat * k];
}

export interface PreparedRoute {
  route: RouteResponse;
  /** Quãng đường cộng dồn tới từng điểm của geometry (mét) */
  cum: number[];
  total: number;
  lat0: number;
}

export function prepareRoute(route: RouteResponse): PreparedRoute {
  const g = route.geometry;
  const lat0 = g[0]?.[1] ?? 16;
  const cum = [0];
  for (let i = 1; i < g.length; i++) {
    const [ax, ay] = toXY(g[i - 1], lat0);
    const [bx, by] = toXY(g[i], lat0);
    cum.push(cum[i - 1] + Math.hypot(bx - ax, by - ay));
  }
  return { route, cum, total: cum[cum.length - 1] ?? 0, lat0 };
}

export interface NavProgress {
  /** Điểm trên đường gần vị trí nhất */
  snapped: LngLat;
  /** Khoảng cách từ vị trí tới đường (mét) */
  offRoute: number;
  /** Đã đi được bao nhiêu mét dọc đường */
  along: number;
  /** Chỉ số đoạn thẳng đang đi trên geometry */
  segment: number;
  /** Hướng của đoạn đường đang đi (độ, 0 = bắc) */
  bearing: number;
  /** Chỉ số thao tác SẮP TỚI trong route.steps */
  nextStep: number;
  distanceToNext: number;
  remainingMeters: number;
  remainingSeconds: number;
}

/**
 * Chiếu vị trí lên đường. `hint` = đoạn lần trước để ưu tiên tìm phía trước
 * (tránh nhảy sang nhánh đường đi ngược chiều ở chỗ quay đầu).
 */
export function progressOn(p: PreparedRoute, pos: GeoPoint, hint = 0): NavProgress {
  const g = p.route.geometry;
  const [px, py] = toXY([pos.lng, pos.lat], p.lat0);
  let best = { d: Infinity, seg: 0, t: 0 };
  const start = Math.max(0, hint - 2);
  for (let pass = 0; pass < 2; pass++) {
    const from = pass === 0 ? start : 0;
    const to = pass === 0 ? g.length - 1 : start;
    for (let i = from; i < to; i++) {
      const [ax, ay] = toXY(g[i], p.lat0);
      const [bx, by] = toXY(g[i + 1], p.lat0);
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
      const d = Math.hypot(ax + t * dx - px, ay + t * dy - py);
      if (d < best.d) best = { d, seg: i, t };
    }
    // Chỉ quay lại tìm phía sau khi phía trước quá xa
    if (best.d <= OFF_ROUTE_METERS) break;
  }

  const a = g[best.seg] ?? g[0];
  const b = g[best.seg + 1] ?? a;
  const snapped: LngLat = [a[0] + (b[0] - a[0]) * best.t, a[1] + (b[1] - a[1]) * best.t];
  const along = (p.cum[best.seg] ?? 0) + ((p.cum[best.seg + 1] ?? 0) - (p.cum[best.seg] ?? 0)) * best.t;

  const steps = p.route.steps;
  let nextStep = steps.length - 1;
  for (let i = 0; i < steps.length; i++) {
    if ((p.cum[steps[i].beginIndex] ?? 0) > along + 1) {
      nextStep = i;
      break;
    }
  }
  const nextAt = p.cum[steps[nextStep]?.beginIndex ?? g.length - 1] ?? p.total;
  const distanceToNext = Math.max(0, nextAt - along);

  // Thời gian còn lại: phần còn lại của bước đang đi (tỉ lệ) + các bước sau
  let remainingSeconds = 0;
  const cur = Math.max(0, nextStep - 1);
  const curStep = steps[cur];
  if (curStep && curStep.distanceMeters > 0) {
    remainingSeconds += curStep.durationSeconds * Math.min(1, distanceToNext / curStep.distanceMeters);
  }
  for (let i = nextStep; i < steps.length; i++) remainingSeconds += steps[i].durationSeconds;

  return {
    snapped,
    offRoute: best.d,
    along,
    segment: best.seg,
    bearing: bearingOf(a, b),
    nextStep,
    distanceToNext,
    remainingMeters: Math.max(0, p.total - along),
    remainingSeconds,
  };
}

function bearingOf(a: LngLat, b: LngLat) {
  const toRad = Math.PI / 180;
  const y = Math.sin((b[0] - a[0]) * toRad) * Math.cos(b[1] * toRad);
  const x = Math.cos(a[1] * toRad) * Math.sin(b[1] * toRad) - Math.sin(a[1] * toRad) * Math.cos(b[1] * toRad) * Math.cos((b[0] - a[0]) * toRad);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Tách đường thành phần đã đi / còn lại để tô màu khác nhau */
export function splitAt(p: PreparedRoute, prog: Pick<NavProgress, 'segment' | 'snapped'>): { done: LngLat[]; rest: LngLat[] } {
  const g = p.route.geometry;
  return {
    done: [...g.slice(0, prog.segment + 1), prog.snapped],
    rest: [prog.snapped, ...g.slice(prog.segment + 1)],
  };
}

/** Điểm cách đầu đường `meters` mét – dùng cho chế độ giả lập khi dev */
export function pointAlong(p: PreparedRoute, meters: number): GeoPoint {
  const g = p.route.geometry;
  const m = Math.max(0, Math.min(p.total, meters));
  let i = 0;
  while (i < p.cum.length - 2 && p.cum[i + 1] < m) i++;
  const seg = p.cum[i + 1] - p.cum[i] || 1;
  const t = (m - p.cum[i]) / seg;
  const a = g[i];
  const b = g[i + 1] ?? a;
  return { lng: a[0] + (b[0] - a[0]) * t, lat: a[1] + (b[1] - a[1]) * t };
}

/** Tốc độ giả lập (m/s) */
export const SIM_SPEED: Record<TravelMode, number> = { motorbike: 9, car: 11, walk: 1.6 };
