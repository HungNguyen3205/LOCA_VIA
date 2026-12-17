import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PRICE_BANDS, type ContentStatus, type MealCategory, type PlaceDetail, type PlaceSearchQuery, type PlaceSummary } from '@locavia/shared';
import type { PoolClient } from 'pg';
import { ConfigService } from '@nestjs/config';
import { CollectorService } from '../collector/collector.service';
import { Db } from '../../database/db.service';
import type { CreateAdminPlaceDto, CreateDishIconDto } from './places.dto';

const ICON_KEY_RE = /^[a-z0-9][a-z0-9-]{0,38}$/;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const ICON_FILE_RE = /^[a-z0-9-]+\.(png|webp|svg|jpe?g)$/i;
const MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/svg+xml': 'svg',
};

export interface DishIconRecord {
  key: string;
  vi: string;
  en: string;
  emoji: string;
  icon: string;
  color: string;
  soft: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID.test(s);

const EVIDENCE_JOIN = 'JOIN studio_food_public_evidence e ON e.place_id=p.id';

const COLUMNS = `
  p.id, p.name, p.name_en, p.address, p.district,
  ST_Y(p.location::geometry) AS lat, ST_X(p.location::geometry) AS lng,
  p.dish_type, p.icon_key, p.place_type, p.meal_category, p.signature_dish,
  p.price_min_vnd, p.price_max_vnd, p.opening_hours, p.rating_avg, p.rating_count,
  p.is_demo, p.verified_at, e.characteristics, e.evidence_fields, e.evidence_sources,
  (SELECT ph.url FROM place_photos ph WHERE ph.place_id = p.id ORDER BY ph.id LIMIT 1) AS cover_photo,
  COALESCE((SELECT array_agg(m.name ORDER BY m.is_signature DESC, m.name) FROM menu_items m WHERE m.place_id = p.id AND m.studio_retired_at IS NULL), '{}') AS menu_names`;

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
  meal_category: MealCategory | null;
  signature_dish: string | null;
  price_min_vnd: number | null;
  price_max_vnd: number | null;
  opening_hours: PlaceSummary['openingHours'];
  rating_avg: string | null;
  rating_count: number;
  is_demo: boolean;
  verified_at: Date | null;
  cover_photo: string | null;
  menu_names: string[] | null;
  characteristics: NonNullable<PlaceSummary['localCharacteristics']>;
  evidence_fields: number;
  evidence_sources: number;
  local_score: number | null;
  distance_m?: number | null;
}

/** Nguồn sự thật về giá, giờ mở cửa, tọa độ và trạng thái quán. Public chỉ thấy quán APPROVED. */
@Injectable()
export class PlacesService {
  constructor(private readonly db: Db, private readonly collector: CollectorService, private readonly config: ConfigService) {}

  localRecommendationThreshold() {
    const raw = this.config.get<string>('FOOD_STUDIO_RECOMMEND_MIN_SCORE');
    const score = Number(raw);
    return Number.isInteger(score) && score >= 1 && score <= 100 ? score : 35;
  }

  async findExtractionDuplicates(name: string, address: string | null, client: PoolClient) {
    const normalizedAddress = address?.trim() || null;
    return this.db.query<{ id: string; name: string; address: string; match: 'potential' | 'strong' }>(
      `SELECT id, name, address, CASE
        WHEN $2::text IS NOT NULL AND btrim(regexp_replace(unaccent(lower(address)), '[^a-z0-9]+', ' ', 'g'))
          = btrim(regexp_replace(unaccent(lower($2)), '[^a-z0-9]+', ' ', 'g'))
        THEN 'strong' ELSE 'potential' END AS match
      FROM food_places
      WHERE NOT is_demo AND btrim(regexp_replace(unaccent(lower(name)), '[^a-z0-9]+', ' ', 'g'))
        = btrim(regexp_replace(unaccent(lower($1)), '[^a-z0-9]+', ' ', 'g'))
      ORDER BY match DESC, id LIMIT 8`,
      [name, normalizedAddress], client,
    );
  }

  async search(query: PlaceSearchQuery): Promise<PlaceSummary[]> {
    const params: unknown[] = [];
    const where = ['true'];
    const add = (v: unknown) => {
      params.push(v);
      return `$${params.length}`;
    };

    const score = `studio_local_score(e.characteristics,${add(JSON.stringify(this.collector.getRelevanceWeights()))}::jsonb)`;
    // Tìm không dấu: unaccent ở cả 2 phía, mọi từ đều phải xuất hiện
    const words = (query.q ?? '').trim().split(/\s+/).filter(Boolean).slice(0, 8);
    for (const w of words) {
      const pWord = add(w);
      where.push(
        `(unaccent(lower(concat_ws(' ', p.name, p.name_en, p.address, p.district, p.signature_dish, replace(coalesce(p.dish_type, ''), '-', ' ')))) LIKE '%' || unaccent(lower(${pWord})) || '%'
          OR EXISTS (SELECT 1 FROM menu_items m WHERE m.place_id = p.id AND m.studio_retired_at IS NULL AND unaccent(lower(m.name)) LIKE '%' || unaccent(lower(${pWord})) || '%'))`,
      );
    }
    if (query.dish) where.push(`coalesce(p.icon_key, p.dish_type) = ${add(query.dish)}`);
    if (query.mealCategory) where.push(`p.meal_category = ${add(query.mealCategory)}`);
    if (query.district) where.push(`unaccent(lower(p.district)) = unaccent(lower(${add(query.district)}))`);
    if (query.characteristic) where.push(`${add(query.characteristic)} = ANY(e.characteristics)`);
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
      const point = `ST_SetSRID(ST_MakePoint(${add(query.near.lng)}, ${add(query.near.lat)}),4326)::geography`;
      distance = `ST_Distance(p.location,${point})`;
      if (query.radiusKm != null) where.push(`ST_DWithin(p.location,${point},${add(query.radiusKm * 1000)})`);
    }
    if (query.sort === 'local') {
      where.push(`${score} >= ${add(this.localRecommendationThreshold())}`, `coalesce(e.business_status,'unknown') NOT IN ('temporarily_closed','permanently_closed')`);
    }
    const order = query.sort === 'local' ? 'local_score DESC, distance_m ASC NULLS LAST, e.evidence_sources DESC, p.name ASC'
      : query.sort === 'distance' && query.near ? 'distance_m ASC, p.name ASC'
      : query.sort === 'rating' ? 'p.rating_avg DESC NULLS LAST, p.rating_count DESC'
      : 'p.rating_count DESC, p.name ASC';
    const limit = add(Math.min(query.limit ?? 200, 200));

    const rows = await this.db.query<PlaceRow>(
      `SELECT ${COLUMNS}, ${score} AS local_score, ${distance} AS distance_m FROM studio_public_food_places p ${EVIDENCE_JOIN} WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ${limit}`,
      params,
    );
    return rows.map(toSummary);
  }

  /** Chi tiết quán công khai: chỉ đọc bản ghi đủ điều kiện xuất bản. */
  async findOne(id: string): Promise<PlaceDetail> {
    const p = isUuid(id)
      ? await this.db.one<PlaceRow & { description: string | null; status: ContentStatus; verification_sources: string[]; price_source: string | null; hours_source: string | null }>(
          `SELECT ${COLUMNS}, p.description, p.status, p.verification_sources, p.price_source, p.hours_source,
           studio_local_score(e.characteristics,$2::jsonb) AS local_score
           FROM studio_public_food_places p ${EVIDENCE_JOIN} WHERE p.id = $1`,
          [id, JSON.stringify(this.collector.getRelevanceWeights())],
        )
      : null;
    if (!p) throw new NotFoundException('PLACE_NOT_FOUND');
    const [menu, photos] = await Promise.all([
      this.db.query<{ name: string; price_vnd: number | null; is_signature: boolean }>(
        `SELECT name, price_vnd, is_signature FROM menu_items WHERE place_id = $1 AND studio_retired_at IS NULL ORDER BY is_signature DESC, name`,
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
    return !!(await this.db.one(`SELECT 1 FROM studio_public_food_places WHERE id = $1`, [id]));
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
      `SELECT p.id, p.name, p.address, p.district,
              ST_Y(p.location::geometry) AS lat, ST_X(p.location::geometry) AS lng,
              p.dish_type AS "dishType", p.meal_category AS "mealCategory", p.signature_dish AS "signatureDish",
              p.price_min_vnd AS "priceMinVnd", p.price_max_vnd AS "priceMaxVnd",
              p.opening_hours AS "openingHours", p.description, p.source,
              p.status, p.is_demo AS "isDemo", p.verified_at AS "verifiedAt", p.updated_at AS "updatedAt",
              COALESCE(
                (SELECT json_agg(
                   json_build_object('name', m.name, 'priceVnd', m.price_vnd, 'isSignature', m.is_signature)
                   ORDER BY m.is_signature DESC, m.name
                 )
                 FROM menu_items m
                 WHERE m.place_id = p.id AND m.studio_retired_at IS NULL),
                '[]'::json
              ) AS menu
       FROM food_places p ${status ? 'WHERE p.status = $1' : ''} ORDER BY p.updated_at DESC LIMIT 200`,
      status ? [status] : [],
    );
  }

  async adminCreate(dto: CreateAdminPlaceDto, adminId: string) {
    const name = dto.name.trim();
    const address = dto.address.trim();
    if (!name || !address) throw new BadRequestException('NAME_AND_ADDRESS_REQUIRED');

    const cleanedMenu = (dto.menuItems ?? [])
      .map((item) => ({
        name: item.name.trim(),
        priceVnd: item.priceVnd ?? null,
        isSignature: Boolean(item.isSignature),
      }))
      .filter((item) => item.name.length > 0);

    const menuPrices = cleanedMenu
      .map((item) => item.priceVnd)
      .filter((price): price is number => typeof price === 'number');

    const priceMinVnd = dto.priceMinVnd ?? (menuPrices.length ? Math.min(...menuPrices) : null);
    const priceMaxVnd = dto.priceMaxVnd ?? (menuPrices.length ? Math.max(...menuPrices) : null);
    if (priceMinVnd != null && priceMaxVnd != null && priceMinVnd > priceMaxVnd) {
      throw new BadRequestException('INVALID_PRICE_RANGE');
    }

    const district = dto.district?.trim() || null;
    const dishType = dto.dishType?.trim() || null;
    const mealCategory: MealCategory = dto.mealCategory ?? 'bua-chinh';
    const placeType = mealCategory === 'quan-nuoc' ? 'ca-phe' : 'quan-an';
    const signatureDish =
      dto.signatureDish?.trim() ||
      cleanedMenu.find((m) => m.isSignature)?.name ||
      cleanedMenu[0]?.name ||
      null;
    const description = dto.description?.trim() || null;
    const hoursStr = dto.openingHoursText?.trim() || null;
    const openingHours = hoursStr
      ? JSON.stringify({
          mon: hoursStr,
          tue: hoursStr,
          wed: hoursStr,
          thu: hoursStr,
          fri: hoursStr,
          sat: hoursStr,
          sun: hoursStr,
        })
      : null;

    const rawSource = dto.sourceUrl?.trim() || '';
    const validSource = /^https?:\/\/[^\s/]+/i.test(rawSource)
      ? rawSource
      : `https://www.openstreetmap.org/?mlat=${dto.lat}&mlon=${dto.lng}#map=18/${dto.lat}/${dto.lng}`;

    return this.db.tx(async (c) => {
      const inserted = await this.db.one<{ id: string; name: string; status: ContentStatus }>(
        `INSERT INTO food_places (
           name, address, district, location, description,
           dish_type, icon_key, place_type, meal_category, signature_dish,
           price_min_vnd, price_max_vnd, opening_hours,
           status, source, is_demo, verified_at, verification_sources
         ) VALUES (
           $1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6,
           $7, $7, $8, $9, $10,
           $11, $12, $13::jsonb,
           'PENDING', 'admin_manual', false, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, $14
         )
         RETURNING id, name, status`,
        [
          name,
          address,
          district,
          dto.lng,
          dto.lat,
          description,
          dishType,
          placeType,
          mealCategory,
          signatureDish,
          priceMinVnd,
          priceMaxVnd,
          openingHours,
          [validSource],
        ],
        c,
      );
      for (const item of cleanedMenu) {
        await this.db.query(
          `INSERT INTO menu_items (place_id, name, price_vnd, is_signature) VALUES ($1, $2, $3, $4)`,
          [inserted!.id, item.name, item.priceVnd, item.isSignature],
          c,
        );
      }
      await this.db.query(
        `INSERT INTO moderation_logs (admin_id, target_type, target_id, action) VALUES ($1, 'place', $2, 'create:PENDING')`,
        [adminId, inserted!.id],
        c,
      );
      return inserted;
    });
  }

  async adminSetStatus(id: string, status: ContentStatus, adminId: string) {
    if (!isUuid(id)) throw new NotFoundException('PLACE_NOT_FOUND');
    return this.db.tx(async (c) => {
      const row = await this.db.one<{ editable: boolean; eligible: boolean | null }>(
        `SELECT p.source IS DISTINCT FROM 'data_studio' AND NOT EXISTS (
           SELECT 1 FROM studio_food_publications s WHERE s.place_id=p.id
         ) AS editable, studio_can_publish_legacy(p) AS eligible FROM food_places p WHERE id=$1 FOR UPDATE OF p`, [id], c,
      );
      if (!row) throw new NotFoundException('PLACE_NOT_FOUND');
      if (!row.editable) throw new ConflictException('USE_FOOD_PUBLICATION_WORKSPACE');
      if (status === 'APPROVED' && !row.eligible) throw new ConflictException('FOOD_PLACE_NOT_ELIGIBLE');
      await this.db.query('UPDATE food_places SET status=$2,updated_at=now() WHERE id=$1', [id,status], c);
      await this.db.query(
        `INSERT INTO moderation_logs (admin_id, target_type, target_id, action) VALUES ($1, 'place', $2, $3)`,
        [adminId, id, `status:${status}`],
        c,
      );
      return { id, status };
    });
  }

  // ===== Custom Dish Icons =====
  dishIconsDir(): string {
    return join(process.cwd(), 'uploads', 'dish-icons');
  }

  dishIconFilePath(filename: string): string {
    if (!ICON_FILE_RE.test(filename)) throw new NotFoundException('ICON_NOT_FOUND');
    const full = join(this.dishIconsDir(), filename);
    if (!existsSync(full)) throw new NotFoundException('ICON_NOT_FOUND');
    return full;
  }

  async listDishIcons(): Promise<DishIconRecord[]> {
    const rows = await this.db.query<{
      key: string;
      name_vi: string;
      name_en: string;
      emoji: string;
      icon_url: string;
      color: string;
      soft: string;
    }>(`SELECT key, name_vi, name_en, emoji, icon_url, color, soft FROM dish_icons ORDER BY created_at ASC`);
    return rows.map((r) => ({
      key: r.key,
      vi: r.name_vi,
      en: r.name_en,
      emoji: r.emoji,
      icon: r.icon_url,
      color: r.color,
      soft: r.soft,
    }));
  }

  async adminUpsertDishIcon(
    dto: CreateDishIconDto,
    file: { mimetype?: string; buffer?: Buffer; size?: number } | undefined,
    adminId: string,
  ): Promise<DishIconRecord> {
    const key = dto.key.trim().toLowerCase();
    if (!ICON_KEY_RE.test(key)) {
      throw new BadRequestException('Mã icon chỉ gồm chữ thường không dấu, số và dấu gạch ngang (vd: tra-sua).');
    }
    const nameVi = dto.nameVi.trim();
    if (!nameVi) throw new BadRequestException('Vui lòng nhập tên món tiếng Việt.');
    const nameEn = dto.nameEn?.trim() || nameVi;
    const emoji = dto.emoji?.trim() || '🍽️';
    const color = dto.color && HEX_COLOR_RE.test(dto.color.trim()) ? dto.color.trim() : '#c2410c';
    const soft = dto.soft && HEX_COLOR_RE.test(dto.soft.trim()) ? dto.soft.trim() : '#ffedd5';

    if (!file?.buffer || !file.mimetype) {
      throw new BadRequestException('Vui lòng chọn file ảnh icon (.png, .webp, .svg hoặc .jpg).');
    }
    const ext = MIME_TO_EXT[file.mimetype.toLowerCase()];
    if (!ext) {
      throw new BadRequestException('Định dạng ảnh không hỗ trợ. Chỉ nhận PNG, WebP, SVG hoặc JPG.');
    }

    const dir = this.dishIconsDir();
    await mkdir(dir, { recursive: true });
    const filename = `${key}.${ext}`;
    await writeFile(join(dir, filename), file.buffer);
    const iconUrl = `/api/places/dish-icons/file/${filename}?v=${Date.now()}`;

    await this.db.query(
      `INSERT INTO dish_icons (key, name_vi, name_en, emoji, icon_url, color, soft, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (key) DO UPDATE SET
         name_vi = EXCLUDED.name_vi,
         name_en = EXCLUDED.name_en,
         emoji = EXCLUDED.emoji,
         icon_url = EXCLUDED.icon_url,
         color = EXCLUDED.color,
         soft = EXCLUDED.soft,
         updated_at = now()`,
      [key, nameVi, nameEn, emoji, iconUrl, color, soft, adminId],
    );

    return { key, vi: nameVi, en: nameEn, emoji, icon: iconUrl, color, soft };
  }

  async adminDeleteDishIcon(key: string): Promise<{ key: string; deleted: boolean }> {
    const cleanKey = key.trim().toLowerCase();
    if (!ICON_KEY_RE.test(cleanKey)) throw new NotFoundException('ICON_NOT_FOUND');
    const row = await this.db.one<{ icon_url: string }>(
      `DELETE FROM dish_icons WHERE key = $1 RETURNING icon_url`,
      [cleanKey],
    );
    if (!row) throw new NotFoundException('ICON_NOT_FOUND');
    const fileMatch = row.icon_url.match(/\/file\/([^?]+)/);
    if (fileMatch && ICON_FILE_RE.test(fileMatch[1])) {
      await unlink(join(this.dishIconsDir(), fileMatch[1])).catch(() => undefined);
    }
    return { key: cleanKey, deleted: true };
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
    mealCategory: r.meal_category,
    signatureDish: r.signature_dish,
    menuNames: r.menu_names ?? [],
    priceMinVnd: r.price_min_vnd,
    priceMaxVnd: r.price_max_vnd,
    openingHours: r.opening_hours,
    ratingAvg: r.rating_avg == null ? null : Number(r.rating_avg),
    ratingCount: r.rating_count,
    coverPhoto: r.cover_photo,
    isDemo: r.is_demo,
    localCharacteristics: r.characteristics,
    foodDiscovery: {
      score: r.local_score, evidenceFields: r.evidence_fields, evidenceSources: r.evidence_sources,
      classification: r.local_score == null ? 'unknown' : r.local_score >= 65 ? 'high' : r.local_score >= 35 ? 'medium' : 'low',
      regionalCuisine: r.characteristics.includes('regionalCuisine') ? 'documented' : 'unknown',
    },
    verifiedAt: r.verified_at ? toDate(r.verified_at) : null,
    ...(r.distance_m != null ? { distanceMeters: Math.round(Number(r.distance_m)) } : {}),
  };
}

function toDate(d: Date | string) {
  if (typeof d === 'string') return d.slice(0, 10);
  // DATE → giữ ngày theo giờ địa phương của server (pg trả Date lúc 00:00 local)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
