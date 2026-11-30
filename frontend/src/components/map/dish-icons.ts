/**
 * Danh mục món ăn: key khớp `food_places.icon_key` / `dish_type`.
 * `icon`: file PNG isometric trong public/icons/dishes/ (chưa có thì hiện emoji thay thế).
 */
export interface Dish {
  key: string;
  vi: string;
  en: string;
  emoji: string;
  icon: string;
}

export const DISHES: Dish[] = [
  { key: 'mi-quang', vi: 'Mì Quảng', en: 'Mi Quang', emoji: '🍜', icon: '/icons/dishes/mi-quang.png' },
  { key: 'bun-cha-ca', vi: 'Bún chả cá', en: 'Fish cake noodles', emoji: '🐟', icon: '/icons/dishes/bun-cha-ca.png' },
  { key: 'banh-trang-kep', vi: 'Bánh tráng kẹp', en: 'Grilled rice paper', emoji: '🌮', icon: '/icons/dishes/banh-trang-kep.png' },
  { key: 'bun-thit-nuong', vi: 'Bún thịt nướng', en: 'Grilled pork noodles', emoji: '🥢', icon: '/icons/dishes/bun-thit-nuong.png' },
  { key: 'banh-xeo', vi: 'Bánh xèo', en: 'Sizzling pancake', emoji: '🥞', icon: '/icons/dishes/banh-xeo.png' },
  { key: 'hai-san', vi: 'Hải sản', en: 'Seafood', emoji: '🦐', icon: '/icons/dishes/hai-san.png' },
  { key: 'ca-phe', vi: 'Cà phê', en: 'Coffee', emoji: '☕', icon: '/icons/dishes/ca-phe.png' },
  { key: 'che', vi: 'Chè', en: 'Sweet soup', emoji: '🍧', icon: '/icons/dishes/che.png' },
];

const FALLBACK: Dish = { key: 'default', vi: 'Quán ăn', en: 'Eatery', emoji: '🍽️', icon: '/icons/dishes/default.png' };

export function getDish(key?: string | null): Dish {
  return DISHES.find((d) => d.key === key) ?? FALLBACK;
}
