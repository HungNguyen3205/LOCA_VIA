import type { RelevanceDimension } from './contracts/collector';
import { PRICE_BANDS, type MealCategory, type PlaceSummary, type PriceBand } from './contracts/places';

/**
 * Bỏ dấu tiếng Việt + chữ thường: "Mì Quảng Đà Nẵng" → "mi quang da nang".
 * Dùng chung frontend (lọc tức thì) và backend (kiểm thử) để kết quả nhất quán.
 */
export function normalizeVi(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Quán có thuộc khoảng giá không: khoảng giá của quán GIAO với khoảng lọc.
 * Quán chưa có giá → KHÔNG khớp (không đoán giá).
 */
export function matchesPrice(p: Pick<PlaceSummary, 'priceMinVnd' | 'priceMaxVnd'>, band: PriceBand): boolean {
  const lo = p.priceMinVnd ?? p.priceMaxVnd;
  const hi = p.priceMaxVnd ?? p.priceMinVnd;
  if (lo == null || hi == null) return false;
  const b = PRICE_BANDS[band];
  return lo < b.max && hi >= b.min;
}

export interface PlaceFilter {
  q?: string;
  dish?: string | null;
  mealCategory?: MealCategory | null;
  price?: PriceBand | null;
  district?: string | null;
  characteristic?: RelevanceDimension | null;
  isLocal?: boolean;
}

/** Bộ lọc chuẩn: tên / địa chỉ / món / quận (không dấu) + món (gồm cả thực đơn) + giá */
export function matchesFilter(p: PlaceSummary, f: PlaceFilter): boolean {
  if (f.dish) {
    const primaryMatches = (p.iconKey ?? p.dishType) === f.dish;
    if (!primaryMatches) {
      const phrase = normalizeVi(f.dish.replace(/-/g, ' '));
      const pattern = new RegExp(`(?:^| )${phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?: |$)`);
      const inMenu = (p.menuNames ?? []).some((m) => pattern.test(normalizeVi(m)));
      if (!inMenu) return false;
    }
  }
  if (f.mealCategory && p.mealCategory !== f.mealCategory) return false;
  if (f.price && !matchesPrice(p, f.price)) return false;
  if (f.district && (!p.district || normalizeVi(p.district) !== normalizeVi(f.district))) return false;
  if (f.characteristic && !p.localCharacteristics?.includes(f.characteristic)) return false;
  if (f.isLocal && !p.isLocal) return false;
  const q = f.q ? normalizeVi(f.q) : '';
  if (!q) return true;
  const words = q.split(' ');
  let hay = normalizeVi([p.name, p.nameEn, p.address, p.district, p.signatureDish, p.dishType?.replace(/-/g, ' '), p.isLocal ? '#local local' : null, ...(p.menuNames ?? [])].filter(Boolean).join(' '));
  // Tránh tìm "cơm" bị dính món "cá cơm" (ví dụ "Xôi cá cơm") trừ khi người dùng có gõ từ "cá"
  if (!words.includes('ca')) {
    hay = hay.replace(/(?:^| )ca com(?= |$)/g, ' ');
  }
  return words.every((w) => hay.includes(w));
}

/** Nhóm lọc có hiện số quán bên cạnh (chip món, chip loại quán) */
export type FilterFacet = 'dish' | 'mealCategory';

/**
 * Đếm số quán cho từng giá trị của một nhóm lọc: áp dụng MỌI điều kiện khác đang bật,
 * chỉ thay riêng điều kiện của nhóm đang đếm bằng giá trị đó. Dùng lại đúng `matchesFilter`
 * → số hiện cạnh chip luôn bằng số kết quả nếu người dùng chọn chip ấy (không có logic đếm riêng).
 */
export function facetCounts<K extends string>(
  places: readonly PlaceSummary[],
  filter: PlaceFilter,
  facet: FilterFacet,
  values: readonly K[],
): Record<K, number> {
  const out = {} as Record<K, number>;
  for (const value of values) {
    const f: PlaceFilter = { ...filter, [facet]: value };
    let n = 0;
    for (const p of places) if (matchesFilter(p, f)) n++;
    out[value] = n;
  }
  return out;
}
