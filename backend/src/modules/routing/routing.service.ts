import { BadGatewayException, Injectable, Logger, UnprocessableEntityException } from '@nestjs/common';
import type { ManeuverKind, RouteRequest, RouteResponse, TravelMode } from '@locavia/shared';

/**
 * Tính đường đi bằng Valhalla (mã nguồn mở, có chế độ xe máy `motor_scooter`).
 * - Mặc định: máy chủ công khai của cộng đồng OSM (miễn phí, không cần key, CHỈ hợp cho dev/thử nghiệm
 *   theo chính sách sử dụng hợp lý). Production: đặt VALHALLA_URL tới máy chủ tự cài hoặc dịch vụ trả phí.
 * - RULE-03: không ghi toạ độ vào log; cache chỉ giữ trong RAM, toạ độ làm tròn, tự hết hạn.
 */
const COSTING: Record<TravelMode, string> = { motorbike: 'motor_scooter', car: 'auto', walk: 'pedestrian' };
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_MAX = 500;

interface ValhallaManeuver {
  type: number;
  instruction: string;
  verbal_pre_transition_instruction?: string;
  length: number; // km
  time: number; // giây
  begin_shape_index: number;
}

/** Mã thao tác của Valhalla → loại rút gọn (https://valhalla.github.io/valhalla/api/turn-by-turn/api-reference/) */
function maneuverKind(type: number): ManeuverKind {
  if (type >= 1 && type <= 3) return 'depart';
  if (type >= 4 && type <= 6) return 'arrive';
  switch (type) {
    case 9: case 18: case 20: case 23: return 'slight-right';
    case 10: return 'right';
    case 11: return 'sharp-right';
    case 12: case 13: return 'uturn';
    case 14: return 'sharp-left';
    case 15: return 'left';
    case 16: case 19: case 21: case 24: return 'slight-left';
    case 26: case 27: return 'roundabout';
    case 25: case 37: case 38: return 'merge';
    default: return 'straight';
  }
}
interface ValhallaResponse {
  trip?: {
    summary: { length: number; time: number };
    legs: { shape: string; maneuvers: ValhallaManeuver[] }[];
  };
  error?: string;
  error_code?: number;
}

@Injectable()
export class RoutingService {
  private readonly logger = new Logger(RoutingService.name);
  private readonly baseUrl = (process.env.VALHALLA_URL || 'https://valhalla1.openstreetmap.de').replace(/\/$/, '');
  private readonly cache = new Map<string, { at: number; value: RouteResponse }>();

  async route(req: RouteRequest): Promise<RouteResponse> {
    const key = cacheKey(req);
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value;

    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/route`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': 'Locavia/0.1 (food map MVP)' },
        body: JSON.stringify({
          locations: [
            { lat: req.from.lat, lon: req.from.lng },
            { lat: req.to.lat, lon: req.to.lng },
          ],
          costing: COSTING[req.mode],
          directions_options: { units: 'kilometers', language: req.locale === 'en' ? 'en-US' : 'vi-VN' },
        }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (e) {
      this.logger.warn(`Routing provider unreachable: ${(e as Error).name}`); // không log toạ độ
      throw new BadGatewayException('ROUTING_UNAVAILABLE');
    }

    const data = (await res.json().catch(() => ({}))) as ValhallaResponse;
    if (!res.ok || !data.trip) {
      // 442/171: không tìm được đường giữa 2 điểm (vd quá xa, ngoài vùng dữ liệu)
      if (res.status === 400) throw new UnprocessableEntityException('NO_ROUTE');
      this.logger.warn(`Routing provider error status=${res.status} code=${data.error_code ?? '-'}`);
      throw new BadGatewayException('ROUTING_UNAVAILABLE');
    }

    const leg = data.trip.legs[0];
    const value: RouteResponse = {
      mode: req.mode,
      distanceMeters: Math.round(data.trip.summary.length * 1000),
      durationSeconds: Math.round(data.trip.summary.time),
      geometry: decodePolyline6(leg.shape),
      steps: leg.maneuvers.map((m) => ({
        instruction: m.instruction,
        voice: m.verbal_pre_transition_instruction,
        kind: maneuverKind(m.type),
        distanceMeters: Math.round(m.length * 1000),
        durationSeconds: Math.round(m.time),
        beginIndex: m.begin_shape_index,
      })),
      provider: 'valhalla',
    };

    if (this.cache.size >= CACHE_MAX) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, { at: Date.now(), value });
    return value;
  }
}

/** Chỉ làm tròn điểm đi. Hai quán sát nhau có thể có lối vào trên hai đường khác nhau. */
function cacheKey({ from, to, mode, locale }: RouteRequest) {
  const r = (n: number) => n.toFixed(4);
  return `${mode}:${locale ?? 'vi'}:${r(from.lat)},${r(from.lng)}>${to.lat},${to.lng}`;
}

/** Giải mã polyline độ chính xác 6 (định dạng của Valhalla) → [lng, lat][] */
export function decodePolyline6(str: string): [number, number][] {
  const coords: [number, number][] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  while (index < str.length) {
    for (const which of [0, 1]) {
      let result = 0;
      let shift = 0;
      let b: number;
      do {
        b = str.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const delta = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += delta;
      else lng += delta;
    }
    coords.push([lng / 1e6, lat / 1e6]);
  }
  return coords;
}
