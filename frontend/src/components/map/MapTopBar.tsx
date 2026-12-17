'use client';

import { useId, useState } from 'react';
import { ChevronDown, MapPin, Search, SlidersHorizontal, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { MealCategory, PriceBand, RelevanceDimension } from '@locavia/shared';
import { cn } from '@/lib/utils';
import { DISHES, dishVars, type Dish } from './dish-icons';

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

/**
 * Thanh tìm kiếm nổi kiểu kính mờ (một khối duy nhất, rộng tối đa 4xl):
 * - Hàng 1: ô tìm (không dấu) + chip thành phố + nút bộ lọc (có số bộ lọc đang bật)
 * - Hàng 2: chip món ăn cuộn ngang
 * - Hàng 3: nút "Bộ lọc (Giá, Khu vực)" mở/đóng bảng lọc chi tiết + số quán khớp
 */
export function MapTopBar({ query, onQuery, dish, onDish, mealCategory, onMealCategory, price, onPrice, categories, local, onLocal, district, districts, onDistrict,
  characteristic, characteristics, onCharacteristic, locale, resultCount }: Props) {
  const t = useTranslations('map');
  const food = useTranslations('foodStudio');
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const filtering = !!(query || dish || mealCategory || price || district || characteristic);
  const advancedCount = [mealCategory, price, district, characteristic, local || null].filter(Boolean).length;
  const moreCategories = categories.filter((key) => !DISHES.some((known) => known.key === key));

  return (
    <div className="map-chrome pointer-events-none absolute inset-x-0 top-0 z-10 px-3 pt-[max(12px,env(safe-area-inset-top))] min-[380px]:px-4">
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="glass pointer-events-auto mx-auto max-w-4xl rounded-2xl px-2 pt-2 pb-2 shadow-float"
      >
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            (document.activeElement as HTMLElement | null)?.blur(); // đóng bàn phím để thấy kết quả
          }}
          className="flex items-center gap-2 pl-2"
        >
          <Search className="size-5 shrink-0 text-muted" aria-hidden />
          <label className="flex h-11 min-w-0 flex-1 items-center">
            <span className="sr-only">{t('search')}</span>
            <input
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={t('search')}
              enterKeyHint="search"
              className="h-full w-full min-w-0 bg-transparent text-base font-medium placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
          </label>
          {query && (
            <button type="button" onClick={() => onQuery('')} aria-label={t('clear')} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-ink/5">
              <span className="grid size-7 place-items-center rounded-full bg-cream">
                <X className="size-4" />
              </span>
            </button>
          )}
          <span className="hidden h-8 shrink-0 items-center gap-1 rounded-pill bg-primary-soft px-3 text-xs font-bold text-primary sm:flex">
            <MapPin className="size-3.5" aria-hidden />
            {t('city')}
          </span>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={t('filters')}
            aria-expanded={open}
            aria-controls={panelId}
            className={cn(
              'relative grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl transition-colors',
              open ? 'bg-ink text-white' : 'text-ink hover:bg-ink/5',
            )}
          >
            <SlidersHorizontal className="size-5" />
            {advancedCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 grid size-4.5 place-items-center rounded-full bg-primary text-[10px] font-bold text-white">{advancedCount}</span>
            )}
          </button>
        </form>

        {/* Chip món ăn: một hàng cuộn ngang, ẩn thanh cuộn */}
        <div
          className="-mx-2 mt-1.5 flex gap-1.5 overflow-x-auto px-2 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label={t('dishFilter')}
        >
          <Pill active={dish === null} onClick={() => onDish(null)} emoji="✨" label={t('all')} />
          {DISHES.map((d) => (
            <Pill key={d.key} dish={d} active={dish === d.key} onClick={() => onDish(dish === d.key ? null : d.key)} emoji={d.emoji} label={d[locale]} />
          ))}
          {moreCategories.map((key) => <Pill key={key} active={dish === key} onClick={() => onDish(dish === key ? null : key)} emoji="🍽️" label={key} />)}
        </div>

        <div className="mt-1.5 flex items-center gap-2 px-1">
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls={panelId}
            className={cn(
              'flex h-8 cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-xs font-bold transition-colors',
              open || advancedCount > 0 ? 'border-primary/30 bg-primary-soft text-primary' : 'border-line bg-card/80 text-ink hover:bg-card',
            )}
          >
            {t('filters')} <span className="font-semibold opacity-70">({t('filtersHint')})</span>
            <ChevronDown className={cn('size-3.5 transition-transform duration-200', open && 'rotate-180')} aria-hidden />
          </button>
          {filtering && resultCount != null && (
            <p className="ml-auto shrink-0 rounded-pill bg-ink/80 px-3 py-1 text-xs font-medium whitespace-nowrap text-white" role="status">
              {t('results', { count: resultCount })}
            </p>
          )}
        </div>

        <AnimatePresence initial={false}>
          {open && (
            <motion.div
              id={panelId}
              key="panel"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: 'easeOut' }}
              className="overflow-hidden"
            >
              <div className="mt-2 space-y-3 border-t border-line/70 px-1 pt-3 pb-1">
                <FilterGroup label={t('mealFilter')}>
                  {MEAL_CAT_ITEMS.map(({ key, emoji }) => (
                    <Toggle key={key} active={mealCategory === key} onClick={() => onMealCategory(mealCategory === key ? null : key)}>
                      {emoji} {t(`mealCategory.${key}`)}
                    </Toggle>
                  ))}
                  <Toggle active={local} onClick={() => onLocal(!local)}>
                    📍 {food('recommendations')}
                  </Toggle>
                </FilterGroup>
                <FilterGroup label={t('priceFilter')}>
                  {PRICE_BANDS.map((b) => (
                    <Toggle key={b} active={price === b} onClick={() => onPrice(price === b ? null : b)}>
                      {t(`price.${b}`)}
                    </Toggle>
                  ))}
                </FilterGroup>
                {(districts.length > 0 || characteristics.length > 0) && (
                  <FilterGroup label={t('areaFilter')}>
                    {districts.length > 0 && (
                      <select
                        className="h-8 max-w-44 cursor-pointer rounded-pill border border-line bg-card px-3 text-xs font-semibold"
                        aria-label={food('field.district')}
                        value={district ?? ''}
                        onChange={(event) => onDistrict(event.target.value || null)}
                      >
                        <option value="">{food('field.district')}</option>
                        {districts.map((area) => <option key={area} value={area}>{area}</option>)}
                      </select>
                    )}
                    {characteristics.length > 0 && (
                      <select
                        className="h-8 max-w-44 cursor-pointer rounded-pill border border-line bg-card px-3 text-xs font-semibold"
                        aria-label={food('characteristics')}
                        value={characteristic ?? ''}
                        onChange={(event) => onCharacteristic((event.target.value || null) as RelevanceDimension | null)}
                      >
                        <option value="">{food('characteristics')}</option>
                        {characteristics.map((item) => <option key={item} value={item}>{food('field.' + item)}</option>)}
                      </select>
                    )}
                  </FilterGroup>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[11px] font-bold tracking-wide text-muted uppercase">{label}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Toggle({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-8 cursor-pointer rounded-pill border px-3 text-xs font-bold transition-colors',
        active ? 'border-transparent bg-ink text-white' : 'border-line bg-card/80 text-ink hover:bg-card',
      )}
    >
      {children}
    </button>
  );
}

/**
 * Chip món: nền trắng trong suốt nhẹ, icon món; đang chọn → nền màu riêng của món (dish-icons.ts), chữ trắng.
 * "Tất cả" đang chọn → màu cam đất chủ đạo. Không dùng blur riêng cho từng chip (nặng máy yếu).
 */
function Pill({ dish, active, onClick, emoji, label }: { dish?: Dish; active: boolean; onClick: () => void; emoji: string; label: string }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      onClick={onClick}
      aria-pressed={active}
      style={dish ? dishVars(dish) : undefined}
      className={cn(
        'flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-sm font-semibold whitespace-nowrap transition-colors duration-200',
        active
          ? dish
            ? 'border-transparent bg-(--dish) text-white shadow-sm'
            : 'border-transparent bg-primary text-white shadow-sm'
          : 'border-line/80 bg-card/70 text-ink hover:bg-card',
      )}
    >
      <span aria-hidden>{emoji}</span>
      {label}
    </motion.button>
  );
}
