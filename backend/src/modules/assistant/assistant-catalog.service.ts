import { Injectable } from '@nestjs/common';
import { Db } from '../../database/db.service';

/**
 * Danh mục quán cho dịch vụ AI (ml/inference), dựng từ DATABASE – chỉ quán đang công khai
 * (view `studio_public_food_places`: APPROVED, có nguồn + ngày xác minh, không phải demo).
 * AI không còn đọc file catalog riêng, nên không thể gợi ý quán / giá / giờ chưa duyệt.
 *
 * Định dạng giữ nguyên schema cũ của ml/inference/data/catalog.json để code AI dùng lại được.
 * Món chỉ đưa vào khi có giá (AI cần giá để lọc ngân sách). Quán chưa có thực đơn nhưng có khoảng giá
 * có nguồn → 1 "món" = món đặc trưng với khoảng giá của quán.
 */

export interface CatalogItem {
  item_id: string;
  dish: string;
  type: 'kho' | 'nuoc' | 'trang_mieng' | null;
  price: string;
  price_min_vnd: number;
  price_max_vnd: number;
}

export interface CatalogLocation {
  restaurant_id: string;
  location_id: string;
  restaurant: string;
  address: string;
  district: string | null;
  latitude: number;
  longitude: number;
  meal_category: string | null;
  hours: string;
  opening_intervals: { opens_at: string; closes_at: string; closes_next_day: boolean }[];
  items: CatalogItem[];
  side_items?: CatalogItem[];
}

export interface AssistantCatalog {
  schema_version: 1;
  generated_at: string;
  locations: CatalogLocation[];
}

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const DESSERT_TYPES = new Set(['che', 'kem', 'flan']);
const SOUP_TYPES = new Set(['mi-quang', 'bun-cha-ca', 'pho', 'banh-canh', 'cao-lau']);
const CACHE_MS = 30_000;

interface PlaceRow {
  id: string;
  name: string;
  address: string;
  district: string | null;
  lat: number;
  lng: number;
  dish_type: string | null;
  signature_dish: string | null;
  meal_category: string | null;
  price_min_vnd: number | null;
  price_max_vnd: number | null;
  price_source: string | null;
  opening_hours: Record<string, string | null> | null;
}

interface MenuRow {
  id: string;
  place_id: string;
  name: string;
  price_vnd: number;
  dish_kind: CatalogItem['type'];
  item_type: 'main' | 'side';
}

@Injectable()
export class AssistantCatalogService {
  private cache: { at: number; data: AssistantCatalog } | null = null;

  constructor(private readonly db: Db) {}

  async build(now = new Date()): Promise<AssistantCatalog> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) return this.cache.data;
    const places = await this.db.query<PlaceRow>(
      `SELECT p.id, p.name, p.address, p.district, ST_Y(p.location::geometry) AS lat, ST_X(p.location::geometry) AS lng,
              p.dish_type, p.signature_dish, p.meal_category, p.price_min_vnd, p.price_max_vnd, p.price_source, p.opening_hours
       FROM studio_public_food_places p ORDER BY p.name`,
    );
    const menu = places.length
      ? await this.db.query<MenuRow>(
          `SELECT m.id, m.place_id, m.name, m.price_vnd, m.dish_kind, m.item_type FROM menu_items m
           WHERE m.place_id = ANY($1::uuid[]) AND m.price_vnd IS NOT NULL AND m.studio_retired_at IS NULL
           ORDER BY m.is_signature DESC, m.name`,
          [places.map((p) => p.id)],
        )
      : [];
    const day = vnDayKey(now);
    const data: AssistantCatalog = {
      schema_version: 1,
      generated_at: now.toISOString(),
      locations: places.map((p) => {
        const intervals = parseIntervals(p.opening_hours?.[day] ?? null);
        const placeMenu = menu.filter((m) => m.place_id === p.id);
        const toCatalogItem = (m: MenuRow): CatalogItem => ({
          item_id: m.id,
          dish: m.name,
          type: m.dish_kind,
          price: formatVnd(m.price_vnd),
          price_min_vnd: m.price_vnd,
          price_max_vnd: m.price_vnd,
        });
        // Chỉ đưa món chính ('main') vào danh sách gợi ý/lọc ngân sách của AI; đồ ăn kèm ('side') tách riêng
        let items: CatalogItem[] = placeMenu.filter((m) => m.item_type !== 'side').map(toCatalogItem);
        const side_items: CatalogItem[] = placeMenu.filter((m) => m.item_type === 'side').map(toCatalogItem);
        if (!items.length && p.price_source && (p.price_min_vnd != null || p.price_max_vnd != null)) {
          const lo = (p.price_min_vnd ?? p.price_max_vnd)!;
          const hi = (p.price_max_vnd ?? p.price_min_vnd)!;
          items = [{
            item_id: `${p.id}:signature`,
            dish: p.signature_dish || p.name,
            type: kindOf(p.dish_type),
            price: lo === hi ? formatVnd(lo) : `${formatVnd(lo)}–${formatVnd(hi)}`,
            price_min_vnd: lo,
            price_max_vnd: hi,
          }];
        }
        return {
          restaurant_id: p.id,
          location_id: p.id,
          restaurant: p.name,
          address: p.address,
          district: p.district,
          latitude: Number(p.lat),
          longitude: Number(p.lng),
          meal_category: p.meal_category,
          hours: intervals.length ? intervals.map((i) => `${i.opens_at}–${i.closes_at}`).join(', ') : 'Chưa có thông tin',
          opening_intervals: intervals,
          items,
          side_items,
        };
      }),
    };
    this.cache = { at: Date.now(), data };
    return data;
  }
}

function kindOf(dishType: string | null): CatalogItem['type'] {
  if (!dishType) return null;
  if (DESSERT_TYPES.has(dishType)) return 'trang_mieng';
  if (SOUP_TYPES.has(dishType)) return 'nuoc';
  return dishType === 'ca-phe' ? null : 'kho';
}

/** Thứ hiện tại theo giờ Việt Nam (quán ở Đà Nẵng) */
export function vnDayKey(now: Date): (typeof DAY_KEYS)[number] {
  const wd = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(now).toLowerCase().slice(0, 3);
  return (DAY_KEYS as readonly string[]).includes(wd) ? (wd as (typeof DAY_KEYS)[number]) : 'mon';
}

/** "06:00-10:00, 16:00-01:00" → các khung giờ; giờ đóng ≤ giờ mở nghĩa là qua ngày hôm sau */
export function parseIntervals(raw: string | null): CatalogLocation['opening_intervals'] {
  if (!raw) return [];
  const out: CatalogLocation['opening_intervals'] = [];
  for (const part of raw.split(/[,;]/)) {
    const m = part.trim().match(/^(\d{1,2}):(\d{2})\s*[-–]\s*(\d{1,2}):(\d{2})$/);
    if (!m) continue;
    const opens = `${m[1].padStart(2, '0')}:${m[2]}`;
    const closes = `${m[3].padStart(2, '0')}:${m[4]}`;
    out.push({ opens_at: opens, closes_at: closes === '24:00' ? '23:59' : closes, closes_next_day: closes !== '24:00' && closes <= opens });
  }
  return out;
}

function formatVnd(v: number): string {
  return `${v.toLocaleString('vi-VN')}đ`;
}
