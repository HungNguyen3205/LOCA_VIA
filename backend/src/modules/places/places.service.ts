import { Injectable, NotFoundException } from '@nestjs/common';
import { PRICE_BANDS, type ContentStatus, type PlaceDetail, type PlaceSearchQuery, type PlaceSummary } from '@locavia/shared';
import { Db } from '../../database/db.service';

/** Quán demo (is_demo) chỉ trả ra khi dev. Production: KHÔNG BAO GIỜ, kể cả khi đặt biến môi trường. */
export function showDemoPlaces() {
  return process.env.NODE_ENV !== 'production' && process.env.SHOW_DEMO_PLACES !== 'false';
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

const COLUMNS = `
  p.id, p.name, p.name_en, p.address, p.district,
  ST_Y(p.location::geometry) AS lat, ST_X(p.location::geometry) AS lng,
  p.dish_type, p.icon_key, p.place_type, p.signature_dish,
  p.price_min_vnd, p.price_max_vnd, p.opening_hours, p.rating_avg, p.rating_count,
  p.is_demo, p.verified_at,
  (SELECT ph.url FROM place_photos ph WHERE ph.place_id = p.id ORDER BY ph.id LIMIT 1) AS cover_photo`;

interface PlaceRow {
  id: string;
  name: string;
  name_en: string | null;
  address: string;
  district: string | null;
  lat: number;
  lng: number;
  dish_type: string | null;
  icon_key: string | null;
  place_type: string | null;
  signature_dish: string | null;
  price_min_vnd: number | null;
  price_max_vnd: number | null;
  opening_hours: PlaceSummary['openingHours'];
  rating_avg: string | null;
  rating_count: number;
  is_demo: boolean;
  verified_at: Date | null;
  cover_photo: string | null;
  distance_m?: number | null;
}

/** Nguồn sự thật về giá, giờ mở cửa, tọa độ và trạng thái quán. Public chỉ thấy quán APPROVED. */
@Injectable()
export class PlacesService {
  constructor(private readonly db: Db) {}

  async search(query: PlaceSearchQuery): Promise<PlaceSummary[]> {
    const params: unknown[] = [showDemoPlaces()];
    const where = [`p.status = 'APPROVED'`, `($1 OR NOT p.is_demo)`];
    const add = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };

    // Tìm không dấu: unaccent ở cả 2 phía, mọi từ đều phải xuất hiện
    const words = (query.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
    for (const w of words) {
      where.push(
        `unaccent(lower(concat_ws(' ', p.name, p.name_en, p.address, p.district, p.signature_dish, replace(coalesce(p.dish_type, ''), '-', ' ')))) LIKE '%' || unaccent(lower(${add(w)})) || '%'`,
      );
    }
    if (query.dish) where.push(`coalesce(p.icon_key, p.dish_type) = ${add(query.dish)}`);
    if (query.district) where.push(`p.district = ${add(query.district)}`);
    if (query.price) {
      // Khoảng giá quán GIAO với khoảng lọc; quán chưa có giá không khớp (giống matchesPrice ở shared)
      const b = PRICE_BANDS[query.price];
      where.push(
        `coalesce(p.price_min_vnd, p.price_max_vnd) IS NOT NULL AND coalesce(p.price_min_vnd, p.price_max_vnd) < ${add(b.max)} AND coalesce(p.price_max_vnd, p.price_min_vnd) >= ${add(b.min)}`,
      );
    }

    if (query.minPriceVnd != null) where.push(`coalesce(p.price_max_vnd, p.price_min_vnd) >= ${add(query.minPriceVnd)}`);
    if (query.maxPriceVnd != null) where.push(`coalesce(p.price_min_vnd, p.price_max_vnd) <= ${add(query.maxPriceVnd)}`);

    let distance = 'NULL::float8';
    if (query.near) {
      distance = `ST_Distance(p.location, ST_SetSRID(ST_MakePoint(${add(query.near.lng)}, ${add(query.near.lat)}), 4326)::geography)`;
    }
    const order =
      query.sort === 'distance' && query.near
        ? 'distance_m ASC'
        : query.sort === 'rating'
          ? 'p.rating_avg DESC NULLS LAST, p.rating_count DESC'
          : 'p.is_demo ASC, p.rating_count DESC, p.name ASC';
    const limit = add(Math.min(query.limit ?? 200, 200));

    const rows = await this.db.query<PlaceRow>(
      `SELECT ${COLUMNS}, ${distance} AS distance_m FROM food_places p WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit}`,
      params,
    );
    return rows.map(toSummary);
  }

  /** Chi tiết quán công khai: 404 nếu không tồn tại, chưa duyệt, bị ẩn hoặc là demo khi production */
  async findOne(id: string): Promise<PlaceDetail> {
    const p = isUuid(id)
      ? await this.db.one<PlaceRow & { description: string | null; status: ContentStatus; verification_sources: string[]; price_source: string | null; hours_source: string | null }>(
          `SELECT ${COLUMNS}, p.description, p.status, p.verification_sources, p.price_source, p.hours_source
           FROM food_places p WHERE p.id = $1 AND p.status = 'APPROVED' AND ($2 OR NOT p.is_demo)`,
          [id, showDemoPlaces()],
        )
      : null;
    if (!p) throw new NotFoundException('PLACE_NOT_FOUND');
    const [menu, photos] = await Promise.all([
      this.db.query<{ name: string; price_vnd: number | null; is_signature: boolean }>(
        `SELECT name, price_vnd, is_signature FROM menu_items WHERE place_id = $1 ORDER BY is_signature DESC, name`,
        [id],
      ),
      this.db.query<{ url: string }>(`SELECT url FROM place_photos WHERE place_id = $1 ORDER BY id`, [id]),
    ]);
    return {
      ...toSummary(p),
      description: p.description,
      status: p.status,
      sources: p.verification_sources ?? [],
      priceSource: p.price_source,
      hoursSource: p.hours_source,
      menu: menu.map((m) => ({ name: m.name, priceVnd: m.price_vnd, isSignature: m.is_signature })),
      photos: photos.map((x) => x.url),
    };
  }

  /** Dùng nội bộ (check-in): quán công khai được phép check-in? */
  async isCheckinable(id: string): Promise<boolean> {
    if (!isUuid(id)) return false;
    return !!(await this.db.one(`SELECT 1 FROM food_places WHERE id = $1 AND status = 'APPROVED' AND ($2 OR NOT is_demo)`, [id, showDemoPlaces()]));
  }

  /** RULE-04: điểm trung bình chỉ tính từ feedback APPROVED */
  async recomputeRating(placeId: string, client?: Parameters<Db['query']>[2]) {
    await this.db.query(
      `UPDATE food_places p SET
         rating_avg = s.avg, rating_count = s.cnt, updated_at = now()
       FROM (SELECT round(avg(rating)::numeric, 1) AS avg, count(*)::int AS cnt FROM feedback WHERE place_id = $1 AND status = 'APPROVED') s
       WHERE p.id = $1`,
      [placeId],
      client,
    );
  }

  // ===== Admin =====
  async adminList(status?: string) {
    return this.db.query(
      `SELECT p.id, p.name, p.address, p.status, p.is_demo AS "isDemo", p.verified_at AS "verifiedAt", p.updated_at AS "updatedAt"
       FROM food_places p ${status ? 'WHERE p.status = $1' : ''} ORDER BY p.updated_at DESC LIMIT 200`,
      status ? [status] : [],
    );
  }

  async adminSetStatus(id: string, status: ContentStatus, adminId: string) {
    if (!isUuid(id)) throw new NotFoundException('PLACE_NOT_FOUND');
    return this.db.tx(async (c) => {
      const row = await this.db.one(`UPDATE food_places SET status = $2, updated_at = now() WHERE id = $1 RETURNING id`, [id, status], c);
      if (!row) throw new NotFoundException('PLACE_NOT_FOUND');
      await this.db.query(
        `INSERT INTO moderation_logs (admin_id, target_type, target_id, action) VALUES ($1, 'place', $2, $3)`,
        [adminId, id, `status:${status}`],
        c,
      );
      return { id, status };
    });
  }
}

function toSummary(r: PlaceRow): PlaceSummary {
  return {
    id: r.id,
    name: r.name,
    nameEn: r.name_en,
    address: r.address,
    district: r.district,
    location: { lat: Number(r.lat), lng: Number(r.lng) },
    dishType: r.dish_type,
    iconKey: r.icon_key,
    placeType: r.place_type,
    signatureDish: r.signature_dish,
    priceMinVnd: r.price_min_vnd,
    priceMaxVnd: r.price_max_vnd,
    openingHours: r.opening_hours,
    ratingAvg: r.rating_avg == null ? null : Number(r.rating_avg),
    ratingCount: r.rating_count,
    coverPhoto: r.cover_photo,
    isDemo: r.is_demo,
    verifiedAt: r.verified_at ? toDate(r.verified_at) : null,
    ...(r.distance_m != null ? { distanceMeters: Math.round(Number(r.distance_m)) } : {}),
  };
}

function toDate(d: Date | string) {
  if (typeof d === 'string') return d.slice(0, 10);
  // DATE → giữ ngày theo giờ địa phương của server (pg trả Date lúc 00:00 local)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
