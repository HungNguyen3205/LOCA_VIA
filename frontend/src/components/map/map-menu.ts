import { MEAL_CATEGORIES, normalizeVi, type PlaceDetail, type PlaceSummary } from '@locavia/shared';

export type MenuItem = PlaceDetail['menu'][number];
/** Keep the model and its card on one anchor, even when the model is recalibrated. */
export function devNoodleShop(site: { id: string; vi: string; en: string; lat: number; lng: number }): MapPlace {
  return {
    id: 'preview-' + site.id,
    name: site.vi,
    nameEn: site.en,
    address: '35 Cao Sơn Pháo, góc Hòa An 3, Đà Nẵng',
    location: { lng: site.lng, lat: site.lat },
    dishType: 'bun-nha-dev',
    signatureDish: 'Bún',
    mealCategory: 'bua-chinh',
    placeType: 'quan-an',
    priceMinVnd: 25000,
    priceMaxVnd: 25000,
  };
}

// Prefer the approved directory record once the family shop is added to the database.
export function isDevNoodleShop(place: PlaceSummary) {
  return place.id === 'preview-quan-bun-nha-dev' ||
    (normalizeVi(place.name).replace(/^quan /, '') === 'bun nha dev' &&
      /\b35 (?:duong )?cao son phao\b/.test(normalizeVi(place.address)));
}

export interface MapPlace extends PlaceSummary {
  previewMenu?: MenuItem[];
  pendingPreview?: boolean;
  matchedItem?: string;
}

type SeedPlace = (typeof import('../../../../data/seed/places.json'))[number];

export function summaryMenu(place: MapPlace): MenuItem[] {
  return place.previewMenu ?? place.menuNames?.map(name => ({ name })) ?? [];
}

// Send the map only display fields. Internal notes, sources and unverified prices stay on the server.
export function mapSamples(rows: SeedPlace[], showPending: boolean): MapPlace[] {
  return rows.flatMap(place => {
    const pending = place.status === 'PENDING';
    if (pending ? !showPending : place.status !== 'APPROVED' || !place.verified_at) return [];
    const previewMenu = (place.menu ?? []).map(m => ({
      name: m.name, priceVnd: m.price_vnd ?? null, isSignature: m.is_signature,
    }));
    return [{
      id: `preview-${place.dish_type}-${place.lng}-${place.lat}`,
      name: place.name, nameEn: place.name_en, address: place.address, district: place.district,
      mealCategory: MEAL_CATEGORIES.find(key => key === place.meal_category),
      location: { lng: place.lng, lat: place.lat }, dishType: place.dish_type, iconKey: place.icon_key,
      signatureDish: place.signature_dish, priceMinVnd: place.price_min_vnd, priceMaxVnd: place.price_max_vnd,
      openingHours: place.opening_hours, verifiedAt: place.verified_at,
      previewMenu, menuNames: previewMenu.map(m => m.name), pendingPreview: pending,
    }];
  });
}

/** Match a menu variant before opening its restaurant, without duplicating map coordinates. */
export function focusMenuItem(place: MapPlace, query: string, dish: string | null): MapPlace {
  if (!place.menuNames?.length || (!query.trim() && !dish)) return place;
  const q = normalizeVi(query);
  const category = dish?.replaceAll('-', ' ');
  const names = place.menuNames.map(name => ({ name, text: normalizeVi(name) }));
  const match = (q && (names.find(item => item.text === q) ??
    names.find(item => q.split(' ').every(word => item.text.includes(word))))) ||
    (category && names.find(item => (' ' + item.text + ' ').includes(' ' + category + ' ')));
  return match ? { ...place, matchedItem: match.name } : place;
}
