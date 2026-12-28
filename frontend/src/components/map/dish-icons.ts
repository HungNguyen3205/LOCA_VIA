import { useEffect, useState, type CSSProperties } from 'react';

/**
 * Danh mục món ăn: key khớp `food_places.icon_key` / `dish_type`.
 * - `icon`: hình isometric trong public/icons/dishes/ – 11 món PNG render 3D + 8 món SVG prototype (đế đã đồng bộ, nét vẽ
 *   còn phẳng; xem README thư mục đó). Nhóm thiết kế thay bản hoàn chỉnh giữ nguyên tên. Tải lỗi thì hiện emoji.
 *   Đây là HÌNH MINH HỌA loại món – không phải ảnh của quán.
 * - `color`: màu đậm của món (chữ trắng trên nền này đủ tương phản ≥ 4.5:1).
 * - `soft`: màu pastel nhạt cùng tông, dùng làm nền ô/chip/marker.
 * Mỗi món một màu, dùng thống nhất ở chip, marker, thẻ quán → nhìn màu là nhận ra món.
 */
export interface Dish {
  key: string;
  vi: string;
  en: string;
  emoji: string;
  icon: string;
  color: string;
  soft: string;
}

export const DISHES: Dish[] = [
  { key: 'mi-quang', vi: 'Mì Quảng', en: 'Mi Quang', emoji: '🍜', icon: '/icons/dishes/mi-quang.svg', color: '#b45309', soft: '#fef3c7' },
  { key: 'bun-cha-ca', vi: 'Bún chả cá', en: 'Fish cake noodles', emoji: '🐟', icon: '/icons/dishes/bun-cha-ca.svg', color: '#0369a1', soft: '#e0f2fe' },
  { key: 'banh-trang-kep', vi: 'Bánh tráng kẹp', en: 'Grilled rice paper', emoji: '🌮', icon: '/icons/dishes/banh-trang-kep.svg', color: '#c2410c', soft: '#ffedd5' },
  { key: 'bun-thit-nuong', vi: 'Bún thịt nướng', en: 'Grilled pork noodles', emoji: '🥢', icon: '/icons/dishes/bun-thit-nuong.svg', color: '#4d7c0f', soft: '#ecfccb' },
  { key: 'banh-xeo', vi: 'Bánh xèo', en: 'Sizzling pancake', emoji: '🥞', icon: '/icons/dishes/banh-xeo.svg', color: '#a16207', soft: '#fef9c3' },
  { key: 'hai-san', vi: 'Hải sản', en: 'Seafood', emoji: '🦐', icon: '/icons/dishes/hai-san.svg', color: '#be123c', soft: '#ffe4e6' },
  { key: 'ca-phe', vi: 'Cà phê', en: 'Coffee', emoji: '☕', icon: '/icons/dishes/ca-phe.svg', color: '#78350f', soft: '#f5e6d8' },
  { key: 'banh-trang-cuon', vi: 'Bánh tráng cuốn', en: 'Rice-paper rolls', emoji: '🌯', icon: '/icons/dishes/banh-trang-cuon.png', color: '#9f1239', soft: '#ffe4e6' },
  { key: 'che', vi: 'Chè', en: 'Sweet soup', emoji: '🍧', icon: '/icons/dishes/che.svg', color: '#a21caf', soft: '#fae8ff' },
  { key: 'banh-canh', vi: 'Bánh canh', en: 'Thick noodle soup', emoji: '🍲', icon: '/icons/dishes/banh-canh.png', color: '#c2410c', soft: '#ffedd5' },
  { key: 'xoi', vi: 'Xôi', en: 'Sticky rice', emoji: '🍚', icon: '/icons/dishes/xoi.png', color: '#a16207', soft: '#fef9c3' },
  { key: 'banh-mi', vi: 'Bánh mì', en: 'Banh mi', emoji: '🥖', icon: '/icons/dishes/banh-mi.png', color: '#b45309', soft: '#fef3c7' },
  { key: 'cao-lau', vi: 'Cao lầu', en: 'Cao lau', emoji: '🍜', icon: '/icons/dishes/cao-lau.png', color: '#9a3412', soft: '#ffedd5' },
  { key: 'com-ga', vi: 'Cơm gà', en: 'Chicken rice', emoji: '🍗', icon: '/icons/dishes/com-ga.png', color: '#b45309', soft: '#fef3c7' },
  { key: 'banh-beo', vi: 'Bánh bèo', en: 'Steamed rice cakes', emoji: '🥟', icon: '/icons/dishes/banh-beo.png', color: '#be185d', soft: '#fce7f3' },
  { key: 'pho', vi: 'Phở', en: 'Pho', emoji: '🥣', icon: '/icons/dishes/pho.png', color: '#1d4ed8', soft: '#dbeafe' },
  { key: 'mit-tron', vi: 'Mít trộn', en: 'Jackfruit salad', emoji: '🥗', icon: '/icons/dishes/mit-tron.png', color: '#15803d', soft: '#dcfce7' },
  { key: 'kem', vi: 'Kem dừa', en: 'Coconut ice cream', emoji: '🍨', icon: '/icons/dishes/kem.png', color: '#0f766e', soft: '#ccfbf1' },
  { key: 'flan', vi: 'Bánh flan', en: 'Caramel flan', emoji: '🍮', icon: '/icons/dishes/flan.png', color: '#92400e', soft: '#fef3c7' },
];

const CARD_DISHES: Dish[] = [
  { key: 'ca-vien-chien', vi: 'Cá viên chiên', en: 'Fried fish balls', emoji: '🍢', icon: '/icons/dishes/comic/ca-vien-chien-card.webp', color: '#b45309', soft: '#ffedd5' },
  { key: 'cao-lau', vi: 'Cao lầu', en: 'Cao Lau', emoji: '🍜', icon: '/icons/dishes/comic/cao-lau-card.webp', color: '#92400e', soft: '#fef3c7' },
  { key: 'bun-bo-hue', vi: 'Bún bò Huế', en: 'Hue beef noodles', emoji: '🍜', icon: '/icons/dishes/comic/bun-bo-hue-card.webp', color: '#9f1239', soft: '#ffe4e6' },
];

export function comicDishArt(dish: Dish) {
  if (dish.key === 'mi-quang') return '/icons/dishes/comic/mi-quang-card.webp';
  return CARD_DISHES.find(item => item.key === dish.key)?.icon;
}

const FALLBACK: Dish = {
  key: 'default',
  vi: 'Quán ăn',
  en: 'Eatery',
  emoji: '🍽️',
  icon: '/icons/dishes/default.svg',
  color: '#c2410c',
  soft: '#ffe1d3',
};

let customDishes: Dish[] = [];
let loadedOnce = false;
let inflight: Promise<Dish[]> | null = null;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function getAllDishes(): Dish[] {
  if (customDishes.length === 0) return DISHES;
  const byKey = new Map<string, Dish>();
  for (const d of DISHES) byKey.set(d.key, d);
  for (const d of customDishes) byKey.set(d.key, d);
  return Array.from(byKey.values());
}

export function setCustomDishes(items: Dish[]) {
  customDishes = items;
  loadedOnce = true;
  notify();
}

export async function loadCustomDishes(force = false): Promise<Dish[]> {
  if (loadedOnce && !force) return customDishes;
  if (inflight && !force) return inflight;
  inflight = fetch('/api/places/dish-icons', { cache: 'no-store' })
    .then((res) => (res.ok ? (res.json() as Promise<Dish[]>) : []))
    .then((items) => {
      if (Array.isArray(items)) setCustomDishes(items);
      return customDishes;
    })
    .catch(() => customDishes)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function useDishes(): Dish[] {
  const [dishes, setDishes] = useState<Dish[]>(() => getAllDishes());
  useEffect(() => {
    const sync = () => setDishes(getAllDishes());
    listeners.add(sync);
    void loadCustomDishes();
    return () => {
      listeners.delete(sync);
    };
  }, []);
  return dishes;
}

export function getDish(key?: string | null): Dish {
  return getAllDishes().find((d) => d.key === key) ?? CARD_DISHES.find((d) => d.key === key) ?? FALLBACK;
}

/**
 * Icon cửa hàng isometric hiện khi phóng gần (zoom ≥ 16), thay cho bong bóng món.
 * Ảnh trong public/icons/places/ – chưa có thì hiện emoji.
 * Lấy từ `food_places.place_type`; quán chưa có thì suy ra từ món.
 */
export const STORES = {
  'quan-an': { icon: '/icons/places/quan-an.svg', emoji: '🏪' },
  'ca-phe': { icon: '/icons/places/ca-phe.svg', emoji: '🏠' },
  'xe-day': { icon: '/icons/places/xe-day.svg', emoji: '🛒' },
} as const;

export type StoreType = keyof typeof STORES;

export function getStore(dishKey?: string | null, placeType?: string | null): (typeof STORES)[StoreType] {
  if (placeType && placeType in STORES) return STORES[placeType as StoreType];
  if (dishKey === 'ca-phe') return STORES['ca-phe'];
  if (dishKey === 'banh-trang-kep' || dishKey === 'che') return STORES['xe-day'];
  return STORES['quan-an'];
}

/** Gắn màu món vào biến CSS để dùng class `bg-(--dish)`, `bg-(--dish-soft)`, `text-(--dish)` */
export function dishVars(dish: Dish): CSSProperties {
  return { '--dish': dish.color, '--dish-soft': dish.soft } as CSSProperties;
}
