'use client';

import { Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { MealCategory, PriceBand, RelevanceDimension } from '@locavia/shared';
import { cn } from '@/lib/utils';
import { dishVars, useDishes, type Dish } from './dish-icons';

const PRICE_BANDS: PriceBand[] = ['under30', '30to60', 'over60'];
const MEAL_CAT_ITEMS: { key: MealCategory; emoji: string }[] = [
  { key: 'bua-chinh', emoji: '🍜' },
  { key: 'an-vat', emoji: '🍢' },
  { key: 'quan-nuoc', emoji: '☕' },
];

interface Props {
  query: string;
  onQuery: (q: string) => void;
  dish: string | null;
  onDish: (key: string | null) => void;
  mealCategory: MealCategory | null;
  onMealCategory: (value: MealCategory | null) => void;
  price: PriceBand | null;
  onPrice: (band: PriceBand | null) => void;
  categories: string[];
  local: boolean;
  onLocal: (value: boolean) => void;
  district: string | null;
  districts: string[];
  onDistrict: (value: string | null) => void;
  characteristic: RelevanceDimension | null;
  characteristics: RelevanceDimension[];
  onCharacteristic: (value: RelevanceDimension | null) => void;
  locale: 'vi' | 'en';
  /** null = chưa tải xong danh sách quán */
  resultCount: number | null;
}

/** Thanh tìm kiếm nổi (không dấu) + chip lọc món + chip lọc giá, nằm trên bản đồ */
export function MapTopBar({ query, onQuery, dish, onDish, mealCategory, onMealCategory, price, onPrice, categories, local, onLocal, district, districts, onDistrict,
  characteristic, characteristics, onCharacteristic, locale, resultCount }: Props) {
  const t = useTranslations('map');
  const food = useTranslations('foodStudio');
  const dishes = useDishes();
  const filtering = !!(query || dish || mealCategory || price || district || characteristic);
  const moreCategories = categories.filter((key) => !dishes.some((known) => known.key === key));
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 pt-[max(12px,env(safe-area-inset-top))]">
      <motion.form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          (document.activeElement as HTMLElement | null)?.blur(); // đóng bàn phím để thấy kết quả
        }}
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="glass pointer-events-auto mx-3 flex items-center gap-2 rounded-pill px-4 shadow-float min-[380px]:mx-4"
      >
        <Search className="size-5 shrink-0 text-muted" aria-hidden />
        <label className="flex h-12 min-w-0 flex-1 items-center">
          <span className="sr-only">{t('search')}</span>
          <input
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={t('search')}
            className="h-full w-full min-w-0 bg-transparent text-base font-medium placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
        {query && (
          <button type="button" onClick={() => onQuery('')} aria-label={t('clear')} className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full">
            <span className="grid size-7 place-items-center rounded-full bg-cream">
              <X className="size-4" />
            </span>
          </button>
        )}
      </motion.form>

      <div className="pointer-events-auto mt-2.5 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] min-[380px]:px-4 [&::-webkit-scrollbar]:hidden" aria-label={t('dishFilter')}>
        <Chip active={dish === null} onClick={() => onDish(null)} emoji="✨" label={t('all')} />
        {dishes.map((d) => (
          <Chip key={d.key} dish={d} active={dish === d.key} onClick={() => onDish(dish === d.key ? null : d.key)} emoji={d.emoji} label={d[locale]} />
        ))}
        {moreCategories.map((key) => <Chip key={key} active={dish === key} onClick={() => onDish(dish === key ? null : key)} emoji="🍽️" label={key} />)}
      </div>

      <div className="pointer-events-auto mt-1.5 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] min-[380px]:px-4 [&::-webkit-scrollbar]:hidden" aria-label={t('priceFilter')}>
        {MEAL_CAT_ITEMS.map(({ key, emoji }) => (
          <button
            key={key}
            type="button"
            aria-pressed={mealCategory === key}
            onClick={() => onMealCategory(mealCategory === key ? null : key)}
            className={cn(
              'h-8 shrink-0 cursor-pointer rounded-pill border px-3 text-xs font-bold shadow-sm transition-colors',
              mealCategory === key ? 'border-transparent bg-primary text-white' : 'border-white bg-card/90 text-ink',
            )}
          >
            {emoji} {t(`mealCategory.${key}`)}
          </button>
        ))}
        <button type="button" className={cn('h-8 shrink-0 rounded-pill border px-3 text-xs font-bold', local ? 'border-primary bg-primary text-white' : 'border-line bg-card text-ink')}
          aria-pressed={local} onClick={() => onLocal(!local)}>{food('recommendations')}</button>
        {PRICE_BANDS.map((b) => (
          <button
            key={b}
            type="button"
            aria-pressed={price === b}
            onClick={() => onPrice(price === b ? null : b)}
            className={cn(
              'h-8 shrink-0 rounded-pill border px-3 text-xs font-bold shadow-sm transition-colors',
              price === b ? 'border-transparent bg-ink text-white' : 'border-white bg-card/90 text-ink',
            )}
          >
            💰 {t(`price.${b}`)}
          </button>
        ))}
        {districts.length > 0 && <select className="h-8 max-w-40 shrink-0 rounded-pill border border-line bg-card px-2 text-xs font-semibold"
          aria-label={food('field.district')} value={district ?? ''} onChange={(event) => onDistrict(event.target.value || null)}>
          <option value="">{food('field.district')}</option>
          {districts.map((area) => <option key={area} value={area}>{area}</option>)}
        </select>}
        {characteristics.length > 0 && <select className="h-8 max-w-40 shrink-0 rounded-pill border border-line bg-card px-2 text-xs font-semibold"
          aria-label={food('characteristics')} value={characteristic ?? ''} onChange={(event) => onCharacteristic((event.target.value || null) as RelevanceDimension | null)}>
          <option value="">{food('characteristics')}</option>
          {characteristics.map((item) => <option key={item} value={item}>{food('field.' + item)}</option>)}
        </select>}
        {filtering && resultCount != null && (
          <p className="ml-auto shrink-0 rounded-pill bg-ink/80 px-3 py-1 text-xs font-medium whitespace-nowrap text-white" role="status">
            {t('results', { count: resultCount })}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Chip lọc: mỗi món một màu riêng (dish-icons.ts).
 * Chưa chọn → nền pastel, chữ màu đậm của món; đang chọn → nền màu đậm, chữ trắng.
 * Không dùng blur (nhiều chip = nhiều lớp blur, nặng máy yếu).
 */
function Chip({ dish, active, onClick, emoji, label }: { dish?: Dish; active: boolean; onClick: () => void; emoji: string; label: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-pressed={active}
      style={dish ? dishVars(dish) : undefined}
      className={cn(
        'flex h-10 shrink-0 items-center gap-1.5 rounded-pill border-2 px-3.5 text-sm font-semibold whitespace-nowrap shadow-float transition-colors',
        dish
          ? active
            ? 'border-transparent bg-(--dish) text-white'
            : 'border-white bg-(--dish-soft) text-(--dish)'
          : active
            ? 'border-transparent bg-linear-to-r from-primary via-berry to-grape text-white'
            : 'border-white bg-card/90 text-ink',
      )}
    >
      <span aria-hidden>{emoji}</span>
      {label}
    </motion.button>
  );
}
