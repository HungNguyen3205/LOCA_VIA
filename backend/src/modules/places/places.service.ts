import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PRICE_BANDS, normalizeVi, type ContentStatus, type MealCategory, type PlaceDetail, type PlaceSearchQuery, type PlaceSummary } from '@locavia/shared';
import type { PoolClient } from 'pg';
import { ConfigService } from '@nestjs/config';
import { CollectorService } from '../collector/collector.service';
import { Db } from '../../database/db.service';
import type { ConfirmImportPlacesDto, CreateAdminPlaceDto, CreateDishIconDto } from './places.dto';
import { parsePlacesFile, type ImportPreviewRow } from './place-file-parser';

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
  p.is_demo, p.is_local, p.verified_at, e.characteristics, e.evidence_fields, e.evidence_sources,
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
  is_local: boolean;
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
    const hasCaWord = words.some((w) => normalizeVi(w) === 'ca');
    for (const w of words) {
      const pWord = add(w);
      const cleanHay = hasCaWord
        ? `unaccent(lower(concat_ws(' ', p.name, p.name_en, p.address, p.district, p.signature_dish, replace(coalesce(p.dish_type, ''), '-', ' '))))`
        : `regexp_replace(unaccent(lower(concat_ws(' ', p.name, p.name_en, p.address, p.district, p.signature_dish, replace(coalesce(p.dish_type, ''), '-', ' ')))), '(^| )ca com(?= |$)', ' ', 'g')`;
      const cleanMenu = hasCaWord
        ? `unaccent(lower(m.name))`
        : `regexp_replace(unaccent(lower(m.name)), '(^| )ca com(?= |$)', ' ', 'g')`;
      where.push(
        `(${cleanHay} LIKE '%' || unaccent(lower(${pWord})) || '%'
          OR EXISTS (SELECT 1 FROM menu_items m WHERE m.place_id = p.id AND m.studio_retired_at IS NULL AND ${cleanMenu} LIKE '%' || unaccent(lower(${pWord})) || '%'))`,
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
    const offset = add(query.offset ?? 0);

    const rows = await this.db.query<PlaceRow>(
      `SELECT ${COLUMNS}, ${score} AS local_score, ${distance} AS distance_m FROM studio_public_food_places p ${EVIDENCE_JOIN} WHERE ${where.join(' AND ')} ORDER BY ${order}, p.id ASC LIMIT ${limit} OFFSET ${offset}`,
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
      this.db.query<{ name: string; price_vnd: number | null; is_signature: boolean; item_type: 'main' | 'side' }>(
        `SELECT name, price_vnd, is_signature, item_type FROM menu_items WHERE place_id = $1 AND studio_retired_at IS NULL ORDER BY (item_type = 'side') ASC, is_signature DESC, name`,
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
      menu: menu.map((m) => ({
        name: m.name,
        priceVnd: m.price_vnd,
        isSignature: m.is_signature,
        itemType: m.item_type ?? 'main',
      })),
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
              p.status, p.is_demo AS "isDemo", p.is_local AS "isLocal", p.verified_at AS "verifiedAt",
              p.created_at AS "createdAt", p.updated_at AS "updatedAt",
              COALESCE(
                (SELECT json_agg(
                   json_build_object('name', m.name, 'priceVnd', m.price_vnd, 'isSignature', m.is_signature, 'itemType', m.item_type)
                   ORDER BY (m.item_type = 'side') ASC, m.is_signature DESC, m.name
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
        itemType: (item.itemType === 'side' ? 'side' : 'main') as 'main' | 'side',
      }))
      .filter((item) => item.name.length > 0);

    const mainMenu = cleanedMenu.filter((m) => m.itemType !== 'side');
    const mainPrices = mainMenu.map((item) => item.priceVnd).filter((price): price is number => typeof price === 'number');
    const allPrices = cleanedMenu.map((item) => item.priceVnd).filter((price): price is number => typeof price === 'number');
    const menuPrices = mainPrices.length ? mainPrices : allPrices;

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
      mainMenu.find((m) => m.isSignature)?.name ||
      mainMenu[0]?.name ||
      cleanedMenu.find((m) => m.isSignature)?.name ||
      cleanedMenu[0]?.name ||
      null;
    const description = dto.description?.trim() || null;
    const hoursStr = dto.openingHoursText?.trim() || null;
    if (!hoursStr) {
      throw new BadRequestException('Vui lòng nhập Giờ mở cửa.');
    }
    if (priceMinVnd == null || priceMaxVnd == null) {
      throw new BadRequestException('Vui lòng nhập đầy đủ Giá từ và Giá đến.');
    }
    const openingHours = JSON.stringify({
      mon: hoursStr,
      tue: hoursStr,
      wed: hoursStr,
      thu: hoursStr,
      fri: hoursStr,
      sat: hoursStr,
      sun: hoursStr,
    });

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
           status, source, is_demo, is_local, verified_at, verification_sources
         ) VALUES (
           $1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6,
           $7, $7, $8, $9, $10,
           $11, $12, $13::jsonb,
           'PENDING', 'admin_manual', false, $15, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, $14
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
          Boolean(dto.isLocal),
        ],
        c,
      );
      for (const item of cleanedMenu) {
        await this.db.query(
          `INSERT INTO menu_items (place_id, name, price_vnd, is_signature, item_type) VALUES ($1, $2, $3, $4, $5)`,
          [inserted!.id, item.name, item.priceVnd, item.isSignature, item.itemType],
          c,
        );
      }
      await this.db.query(
        `INSERT INTO moderation_logs (admin_id, target_type, target_id, action) VALUES ($1, 'place', $2, 'create:PENDING')`,
        [adminId, inserted!.id],
        c,
      );
      await this.db.query(
        `INSERT INTO import_jobs (file_name, created_by, total_rows, ok_rows, errors)
         VALUES ($1, $2, 1, 1, '[]'::jsonb)`,
        [`Nhập tay: ${name}`, adminId],
        c,
      );
      return inserted;
    });
  }

  async adminSetStatus(id: string, status: ContentStatus, adminId: string) {
    if (!isUuid(id)) throw new NotFoundException('PLACE_NOT_FOUND');
    return this.db.tx(async (c) => {
      const row = await this.db.one<{
        editable: boolean;
        eligible: boolean | null;
        is_demo: boolean;
        name: string;
        address: string;
        has_basics: boolean;
        lat: number | null;
        lng: number | null;
        has_source: boolean;
      }>(
        `SELECT p.source IS DISTINCT FROM 'data_studio' AND NOT EXISTS (
           SELECT 1 FROM studio_food_publications s WHERE s.place_id=p.id
         ) AS editable,
         studio_can_publish_legacy(p) AS eligible,
         p.is_demo,
         p.name,
         p.address,
         (nullif(btrim(p.name),'') IS NOT NULL
           AND nullif(btrim(p.address),'') IS NOT NULL
           AND NOT (ST_X(p.location::geometry)=0 AND ST_Y(p.location::geometry)=0)) AS has_basics,
         ST_Y(p.location::geometry) AS lat,
         ST_X(p.location::geometry) AS lng,
         EXISTS (SELECT 1 FROM unnest(COALESCE(p.verification_sources, '{}'::text[])) url WHERE url ~ '^https?://[^[:space:]/]+') AS has_source
         FROM food_places p WHERE id=$1 FOR UPDATE OF p`,
        [id],
        c,
      );
      if (!row) throw new NotFoundException('PLACE_NOT_FOUND');
      if (!row.editable) throw new ConflictException('USE_FOOD_PUBLICATION_WORKSPACE');
      if (status === 'APPROVED') {
        if (row.is_demo || !row.has_basics || row.lat == null || row.lng == null) {
          throw new ConflictException('FOOD_PLACE_NOT_ELIGIBLE');
        }
        const approvedOthers = await this.db.query<{ id: string; name: string; address: string; near: boolean }>(
          `SELECT id, name, address,
                  ST_DWithin(location, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, 80) AS near
           FROM food_places
           WHERE NOT is_demo AND status = 'APPROVED' AND id <> $1`,
          [id, row.lng, row.lat],
          c,
        );
        const normName = normalizeVi(row.name);
        const normAddr = normalizeVi(row.address);
        const dupApproved = approvedOthers.find(
          (o) => normalizeVi(o.name) === normName && (normalizeVi(o.address) === normAddr || o.near),
        );
        if (dupApproved) {
          throw new ConflictException(
            `Quán "${dupApproved.name}" đã có trên bản đồ (trùng tên và địa chỉ/vị trí). Hãy Từ chối hoặc Ẩn bản trùng này.`,
          );
        }
        const fallbackSource = `https://www.openstreetmap.org/?mlat=${row.lat}&mlon=${row.lng}#map=18/${row.lat}/${row.lng}`;
        await this.db.query(
          `UPDATE food_places
           SET status = 'APPROVED',
               verified_at = COALESCE(verified_at, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),
               verification_sources = CASE WHEN $2::boolean THEN verification_sources ELSE ARRAY[$3::text] END,
               updated_at = now()
           WHERE id = $1`,
          [id, row.has_source, fallbackSource],
          c,
        );
      } else {
        await this.db.query('UPDATE food_places SET status=$2,updated_at=now() WHERE id=$1', [id, status], c);
      }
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

  // ===== Batch Import File to Moderation Queue (PENDING) =====
  async adminPreviewImportFile(file: { originalname?: string; buffer?: Buffer } | undefined) {
    if (!file?.buffer || !file.originalname) {
      throw new BadRequestException('Vui lòng chọn tệp .csv hoặc .json hợp lệ.');
    }
    let parsedRows: ReturnType<typeof parsePlacesFile>;
    try {
      parsedRows = parsePlacesFile(file.originalname, file.buffer);
    } catch (err) {
      throw new BadRequestException(err instanceof Error ? err.message : 'Không đọc được nội dung tệp.');
    }
    if (parsedRows.length === 0) {
      throw new BadRequestException('Tệp không có dòng dữ liệu quán ăn nào.');
    }

    const existing = await this.db.query<{ id: string; name: string; address: string; status: string }>(
      `SELECT id, name, address, status FROM food_places WHERE NOT is_demo AND status <> 'REJECTED'`,
    );
    const byNameAddr = new Map<string, { id: string; name: string; address: string; status: string }>();
    const byName = new Map<string, { id: string; name: string; address: string; status: string }>();
    for (const row of existing) {
      const n = normalizeVi(row.name);
      const a = normalizeVi(row.address);
      byNameAddr.set(`${n}|${a}`, row);
      if (!byName.has(n)) byName.set(n, row);
    }

    const seenInFile = new Set<string>();
    const rows: ImportPreviewRow[] = parsedRows.map((item) => {
      const candidateName = item.place?.name || item.draft.name || item.rawName;
      const candidateAddr = item.place?.address || item.draft.address || item.rawAddress;
      const keyName = candidateName ? normalizeVi(candidateName) : '';
      const keyPair = keyName ? `${keyName}|${normalizeVi(candidateAddr)}` : '';

      if (keyName) {
        const dupDb = byNameAddr.get(keyPair) ?? byName.get(keyName) ?? null;
        if (dupDb) {
          return {
            rowNumber: item.rowNumber,
            status: 'duplicate',
            errors: [`Trùng với quán đã có: ${dupDb.name} (${dupDb.status})`],
            duplicateOf: dupDb,
            place: item.place,
            draft: item.draft,
            rawName: item.rawName,
            rawAddress: item.rawAddress,
          };
        }
        if (seenInFile.has(keyPair)) {
          return {
            rowNumber: item.rowNumber,
            status: 'duplicate',
            errors: ['Trùng lặp với một dòng trước đó trong cùng tệp'],
            duplicateOf: null,
            place: item.place,
            draft: item.draft,
            rawName: item.rawName,
            rawAddress: item.rawAddress,
          };
        }
      }

      if (item.errors.length > 0 || !item.place) {
        if (keyPair) seenInFile.add(keyPair);
        return {
          rowNumber: item.rowNumber,
          status: 'error',
          errors: item.errors,
          duplicateOf: null,
          place: null,
          draft: item.draft,
          rawName: item.rawName,
          rawAddress: item.rawAddress,
        };
      }

      seenInFile.add(keyPair);
      return {
        rowNumber: item.rowNumber,
        status: 'valid',
        errors: [],
        duplicateOf: null,
        place: item.place,
        draft: item.draft,
        rawName: item.rawName,
        rawAddress: item.rawAddress,
      };
    });

    return {
      fileName: file.originalname,
      totalRows: rows.length,
      validCount: rows.filter((r) => r.status === 'valid').length,
      duplicateCount: rows.filter((r) => r.status === 'duplicate').length,
      errorCount: rows.filter((r) => r.status === 'error').length,
      rows,
    };
  }

  async adminConfirmImportFile(dto: ConfirmImportPlacesDto, adminId: string) {
    if (!dto.items.length) {
      throw new BadRequestException('Không có quán hợp lệ nào để đưa vào Kiểm duyệt.');
    }

    return this.db.tx(async (c) => {
      const created: { id: string; name: string }[] = [];
      const errors: { index: number; name: string; reason: string }[] = [];
      let skippedCount = 0;

      const existing = await this.db.query<{ id: string; name: string; address: string; status: string }>(
        `SELECT id, name, address, status FROM food_places WHERE NOT is_demo AND status <> 'REJECTED'`,
        [],
        c,
      );
      const seenNameAddr = new Set<string>(existing.map((r) => `${normalizeVi(r.name)}|${normalizeVi(r.address)}`));
      const seenNames = new Set<string>(existing.map((r) => normalizeVi(r.name)));

      for (let idx = 0; idx < dto.items.length; idx++) {
        const item = dto.items[idx];
        const name = item.name.trim();
        const address = item.address.trim();
        if (!name || !address) {
          errors.push({ index: idx + 1, name, reason: 'Thiếu tên hoặc địa chỉ' });
          continue;
        }
        const normName = normalizeVi(name);
        const normPair = `${normName}|${normalizeVi(address)}`;
        if (seenNameAddr.has(normPair) || seenNames.has(normName)) {
          skippedCount++;
          errors.push({ index: idx + 1, name, reason: 'Trùng với quán đã có trong hệ thống' });
          continue;
        }
        seenNameAddr.add(normPair);
        seenNames.add(normName);
        const cleanedMenu = (item.menuItems ?? [])
          .map((m) => ({
            name: m.name.trim(),
            priceVnd: m.priceVnd ?? null,
            isSignature: Boolean(m.isSignature),
            itemType: (m.itemType === 'side' ? 'side' : 'main') as 'main' | 'side',
          }))
          .filter((m) => m.name.length > 0);
        const mainMenu = cleanedMenu.filter((m) => m.itemType !== 'side');
        const mainPrices = mainMenu.map((m) => m.priceVnd).filter((p): p is number => typeof p === 'number');
        const allPrices = cleanedMenu.map((m) => m.priceVnd).filter((p): p is number => typeof p === 'number');
        const menuPrices = mainPrices.length ? mainPrices : allPrices;
        const priceMinVnd = item.priceMinVnd ?? (menuPrices.length ? Math.min(...menuPrices) : null);
        const priceMaxVnd = item.priceMaxVnd ?? (menuPrices.length ? Math.max(...menuPrices) : null);
        const mealCategory: MealCategory = item.mealCategory ?? 'bua-chinh';
        const placeType = mealCategory === 'quan-nuoc' ? 'ca-phe' : 'quan-an';
        const dishType = item.dishType?.trim() || null;
        const signatureDish =
          item.signatureDish?.trim() ||
          mainMenu.find((m) => m.isSignature)?.name ||
          mainMenu[0]?.name ||
          cleanedMenu.find((m) => m.isSignature)?.name ||
          cleanedMenu[0]?.name ||
          null;
        const hoursStr = item.openingHoursText?.trim() || null;
        const openingHours = hoursStr
          ? JSON.stringify({ mon: hoursStr, tue: hoursStr, wed: hoursStr, thu: hoursStr, fri: hoursStr, sat: hoursStr, sun: hoursStr })
          : null;
        const rawSource = item.sourceUrl?.trim() || '';
        const validSource = /^https?:\/\/[^\s/]+/i.test(rawSource)
          ? rawSource
          : `https://www.openstreetmap.org/?mlat=${item.lat}&mlon=${item.lng}#map=18/${item.lat}/${item.lng}`;

        const inserted = await this.db.one<{ id: string; name: string }>(
          `INSERT INTO food_places (
             name, address, district, location, description,
             dish_type, icon_key, place_type, meal_category, signature_dish,
             price_min_vnd, price_max_vnd, opening_hours,
             status, source, is_demo, is_local, verified_at, verification_sources
           ) VALUES (
             $1, $2, $3, ST_SetSRID(ST_MakePoint($4, $5), 4326)::geography, $6,
             $7, $7, $8, $9, $10,
             $11, $12, $13::jsonb,
             'PENDING', 'google_maps_file', false, $15, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, $14
           )
           RETURNING id, name`,
          [
            name,
            address,
            item.district?.trim() || null,
            item.lng,
            item.lat,
            item.description?.trim() || null,
            dishType,
            placeType,
            mealCategory,
            signatureDish,
            priceMinVnd,
            priceMaxVnd,
            openingHours,
            [validSource],
            Boolean(item.isLocal),
          ],
          c,
        );

        for (const m of cleanedMenu) {
          await this.db.query(
            `INSERT INTO menu_items (place_id, name, price_vnd, is_signature, item_type) VALUES ($1, $2, $3, $4, $5)`,
            [inserted!.id, m.name, m.priceVnd, m.isSignature, m.itemType],
            c,
          );
        }
        await this.db.query(
          `INSERT INTO moderation_logs (admin_id, target_type, target_id, action) VALUES ($1, 'place', $2, 'import:PENDING')`,
          [adminId, inserted!.id],
          c,
        );
        created.push(inserted!);
      }

      const job = await this.db.one<{ id: string }>(
        `INSERT INTO import_jobs (file_name, created_by, total_rows, ok_rows, errors)
         VALUES ($1, $2, $3, $4, $5::jsonb)
         RETURNING id`,
        [dto.fileName.trim() || 'google-maps-import', adminId, dto.totalRows ?? dto.items.length, created.length, JSON.stringify(errors)],
        c,
      );

      return {
        jobId: job!.id,
        createdCount: created.length,
        skippedCount,
        errorCount: errors.length,
        created,
      };
    });
  }

  async adminUpdate(id: string, dto: CreateAdminPlaceDto, adminId: string) {
    if (!isUuid(id)) throw new NotFoundException('PLACE_NOT_FOUND');
    const name = dto.name.trim();
    const address = dto.address.trim();
    if (!name || !address) throw new BadRequestException('NAME_AND_ADDRESS_REQUIRED');
    if (dto.priceMinVnd != null && dto.priceMaxVnd != null && dto.priceMinVnd > dto.priceMaxVnd) {
      throw new BadRequestException('INVALID_PRICE_RANGE');
    }

    const district = dto.district?.trim() || null;
    const dishType = dto.dishType?.trim() || null;
    const mealCategory: MealCategory = dto.mealCategory ?? 'bua-chinh';
    const placeType = mealCategory === 'quan-nuoc' ? 'ca-phe' : 'quan-an';
    const hasMenuPayload = Array.isArray(dto.menuItems);
    const cleanedMenu = (dto.menuItems ?? [])
      .map((item) => ({
        name: item.name.trim(),
        priceVnd: item.priceVnd ?? null,
        isSignature: Boolean(item.isSignature),
        itemType: (item.itemType === 'side' ? 'side' : 'main') as 'main' | 'side',
      }))
      .filter((item) => item.name.length > 0);
    const mainMenu = cleanedMenu.filter((m) => m.itemType !== 'side');
    const mainPrices = mainMenu
      .map((item) => item.priceVnd)
      .filter((p): p is number => typeof p === 'number' && Number.isFinite(p));
    const allPrices = cleanedMenu
      .map((item) => item.priceVnd)
      .filter((p): p is number => typeof p === 'number' && Number.isFinite(p));
    const menuPrices = mainPrices.length > 0 ? mainPrices : allPrices;
    const priceMinVnd = dto.priceMinVnd ?? (menuPrices.length > 0 ? Math.min(...menuPrices) : null);
    const priceMaxVnd = dto.priceMaxVnd ?? (menuPrices.length > 0 ? Math.max(...menuPrices) : null);
    const signatureDish =
      dto.signatureDish?.trim() ||
      mainMenu.find((m) => m.isSignature)?.name ||
      mainMenu[0]?.name ||
      cleanedMenu.find((m) => m.isSignature)?.name ||
      cleanedMenu[0]?.name ||
      null;
    const description = dto.description?.trim() || null;
    const hoursStr = dto.openingHoursText?.trim() || null;
    if (!hoursStr) {
      throw new BadRequestException('Vui lòng nhập Giờ mở cửa.');
    }
    if (priceMinVnd == null || priceMaxVnd == null) {
      throw new BadRequestException('Vui lòng nhập đầy đủ Giá từ và Giá đến.');
    }
    const openingHours = JSON.stringify({
      mon: hoursStr,
      tue: hoursStr,
      wed: hoursStr,
      thu: hoursStr,
      fri: hoursStr,
      sat: hoursStr,
      sun: hoursStr,
    });

    const rawSource = dto.sourceUrl?.trim() || '';
    const hasValidSource = /^https?:\/\/[^\s/]+/i.test(rawSource);

    return this.db.tx(async (c) => {
      const existing = await this.db.one<{ id: string; verification_sources: string[] | null; verified_at: Date | null }>(
        `SELECT id, verification_sources, verified_at FROM food_places WHERE id = $1 FOR UPDATE`,
        [id],
        c,
      );
      if (!existing) throw new NotFoundException('PLACE_NOT_FOUND');

      const existingSources = (existing.verification_sources ?? []).filter((u) => /^https?:\/\/[^\s/]+/i.test(u));
      const nextSources = hasValidSource
        ? [rawSource, ...existingSources.filter((u) => u !== rawSource)]
        : existingSources.length > 0
          ? existingSources
          : [`https://www.openstreetmap.org/?mlat=${dto.lat}&mlon=${dto.lng}#map=18/${dto.lat}/${dto.lng}`];

      await this.db.query(
        `UPDATE food_places
         SET name = $2,
             address = $3,
             district = $4,
             location = ST_SetSRID(ST_MakePoint($5, $6), 4326)::geography,
             description = $7,
             dish_type = $8,
             icon_key = $8,
             place_type = $9,
             meal_category = $10,
             signature_dish = $11,
             price_min_vnd = $12,
             price_max_vnd = $13,
             opening_hours = $14::jsonb,
             verification_sources = $15,
             is_local = $16,
             verified_at = COALESCE(verified_at, (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),
             updated_at = now()
         WHERE id = $1`,
        [
          id,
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
          nextSources,
          Boolean(dto.isLocal),
        ],
        c,
      );

      if (hasMenuPayload) {
        await this.db.query(`DELETE FROM menu_items WHERE place_id = $1`, [id], c);
        for (const item of cleanedMenu) {
          await this.db.query(
            `INSERT INTO menu_items (place_id, name, price_vnd, is_signature, item_type) VALUES ($1, $2, $3, $4, $5)`,
            [id, item.name, item.priceVnd, item.isSignature, item.itemType],
            c,
          );
        }
      }

      await this.db.query(
        `INSERT INTO moderation_logs (admin_id, target_type, target_id, action) VALUES ($1, 'place', $2, 'edit')`,
        [adminId, id],
        c,
      );
      return { id, name };
    });
  }

  async adminDelete(id: string, adminId: string) {
    if (!isUuid(id)) throw new NotFoundException('PLACE_NOT_FOUND');
    return this.db.tx(async (c) => {
      const existing = await this.db.one<{ id: string; name: string }>(
        `SELECT id, name FROM food_places WHERE id = $1 FOR UPDATE`,
        [id],
        c,
      );
      if (!existing) throw new NotFoundException('PLACE_NOT_FOUND');

      await this.db.query(`DELETE FROM feedback WHERE place_id = $1`, [id], c);
      await this.db.query(`DELETE FROM check_ins WHERE place_id = $1`, [id], c);
      await this.db.query(`DELETE FROM studio_food_rechecks WHERE place_id = $1`, [id], c);
      await this.db.query(`DELETE FROM studio_food_publications WHERE place_id = $1`, [id], c);
      await this.db.query(`DELETE FROM studio_food_place_matches WHERE place_id = $1`, [id], c);
      await this.db.query(`UPDATE studio_food_cases SET place_id = NULL WHERE place_id = $1`, [id], c);
      await this.db.query(`UPDATE studio_food_cases SET matched_place_id = NULL WHERE matched_place_id = $1`, [id], c);
      await this.db.query(`DELETE FROM food_places WHERE id = $1`, [id], c);
      await this.db.query(
        `INSERT INTO moderation_logs (admin_id, target_type, target_id, action) VALUES ($1, 'place', $2, 'delete')`,
        [adminId, id],
        c,
      );

      return { id: existing.id, name: existing.name, deleted: true };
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
    isLocal: Boolean(r.is_local),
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
