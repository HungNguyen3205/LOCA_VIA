import { PRICE_BANDS, type PlaceSummary, type PriceBand } from './contracts/places';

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
  price?: PriceBand | null;
}

/** Bộ lọc chuẩn: tên / địa chỉ / món / quận (không dấu) + món + giá */
export function matchesFilter(p: PlaceSummary, f: PlaceFilter): boolean {
  if (f.dish && (p.iconKey ?? p.dishType) !== f.dish) return false;
  if (f.price && !matchesPrice(p, f.price)) return false;
  const q = f.q ? normalizeVi(f.q) : '';
  if (!q) return true;
  const hay = normalizeVi([p.name, p.nameEn, p.address, p.district, p.signatureDish, p.dishType?.replace(/-/g, ' ')].filter(Boolean).join(' '));
  return q.split(' ').every((w) => hay.includes(w));
}
