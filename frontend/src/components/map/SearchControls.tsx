'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { MealCategory, PriceBand, RelevanceDimension } from '@locavia/shared';
import { cn } from '@/lib/utils';
import { DISHES, dishVars, type Dish } from './dish-icons';

const PRICE_BANDS: PriceBand[] = ['under30', '30to60', 'over60'];
export const MEAL_CAT_ITEMS: { key: MealCategory; emoji: string }[] = [
  { key: 'bua-chinh', emoji: '🍜' },
  { key: 'an-vat', emoji: '🍢' },
  { key: 'quan-nuoc', emoji: '☕' },
];

/**
 * Toàn bộ điều kiện tìm/lọc của màn bản đồ (một nguồn duy nhất trong MapScreen).
 * Logic lọc vẫn là `matchesFilter` dùng chung trong @locavia/shared – ở đây chỉ là giao diện.
 */
export interface ExploreFilters {
  query: string;
  setQuery: (q: string) => void;
  dish: string | null;
  setDish: (key: string | null) => void;
  mealCategory: MealCategory | null;
  setMealCategory: (v: MealCategory | null) => void;
  price: PriceBand | null;
  setPrice: (v: PriceBand | null) => void;
  district: string | null;
  setDistrict: (v: string | null) => void;
  characteristic: RelevanceDimension | null;
  setCharacteristic: (v: RelevanceDimension | null) => void;
  /** Lọc riêng các quán đã được Admin gắn hashtag #Local */
  localTag: boolean;
  setLocalTag: (v: boolean) => void;
  localTagCount: number;
  /** Chế độ "gợi ý gần đây / đặc trưng địa phương" (gọi API gợi ý) */
  local: boolean;
  setLocal: (v: boolean) => void;
  /**
   * Món có quán trong dữ liệu public đang tải (kể cả món chỉ có trong thực đơn), xếp theo số quán giảm dần.
   * Món không có quán nào không nằm ở đây → không chiếm chỗ ở hàng chip.
   */
  dishKeys: string[];
  /** Số quán của từng món / loại quán nếu chọn nó, với MỌI điều kiện khác đang bật (`facetCounts` dùng chung) */
  dishCounts: Record<string, number>;
  mealCounts: Record<MealCategory, number>;
  /** Đã tải xong danh sách quán → mới hiện số (đang tải / lỗi thì không hiện số 0 giả) */
  countsReady: boolean;
  districts: string[];
  characteristics: RelevanceDimension[];
  /** Xoá mọi điều kiện (kể cả ô tìm kiếm và chế độ gợi ý) */
  clearAll: () => void;
}

/** Số điều kiện trong bảng lọc chi tiết đang bật (không tính ô tìm và hàng chip loại quán / món) */
export function advancedFilterCount(f: ExploreFilters) {
  return [f.price, f.district, f.characteristic, f.local || null].filter(Boolean).length;
}

export function isFiltering(f: ExploreFilters) {
  return !!(f.query || f.dish || f.mealCategory || f.localTag || advancedFilterCount(f) > 0);
}

/** Hàng 1: ô tìm kiếm (không dấu) + nút mở bộ lọc chi tiết (một cửa vào duy nhất, có số điều kiện đang bật) */
export function SearchRow({
  f,
  filtersOpen,
  onToggleFilters,
  panelId,
  onFocus,
}: {
  f: ExploreFilters;
  filtersOpen: boolean;
  onToggleFilters: () => void;
  panelId: string;
  onFocus?: () => void;
}) {
  const t = useTranslations('map');
  const count = advancedFilterCount(f);
  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        (document.activeElement as HTMLElement | null)?.blur(); // đóng bàn phím để thấy kết quả
      }}
      className="flex items-center gap-2"
    >
      <label className="flex h-11 min-w-0 flex-1 max-md:h-10 items-center gap-2 rounded-xl border border-line bg-card px-3 transition-colors focus-within:border-focus focus-within:ring-2 focus-within:ring-focus/35">
        <Search className="size-[18px] shrink-0 text-muted" aria-hidden />
        <span className="sr-only">{t('search')}</span>
        <input
          type="search"
          value={f.query}
          onChange={(e) => f.setQuery(e.target.value)}
          onFocus={onFocus}
          placeholder={t('search')}
          enterKeyHint="search"
          className="h-full w-full min-w-0 bg-transparent text-[15px] font-medium placeholder:text-muted/90 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
        />
        {f.query && (
          <button
            type="button"
            onClick={() => f.setQuery('')}
            aria-label={t('clear')}
            title={t('clear')}
            className="-mr-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink"
          >
            <X className="size-4" />
          </button>
        )}
      </label>
      <button
        type="button"
        onClick={onToggleFilters}
        aria-label={count ? `${t('filters')} – ${t('activeFilters', { count })}` : t('filters')}
        title={t('filters')}
        aria-expanded={filtersOpen}
        aria-controls={panelId}
        className={cn(
          'relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl border transition-colors max-md:size-10',
          filtersOpen ? 'border-ink bg-ink text-card' : count ? 'border-primary/40 bg-primary-soft text-primary' : 'border-line bg-card text-ink hover:bg-cream/60',
        )}
      >
        <SlidersHorizontal className="size-5" />
        {count > 0 && (
          <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-primary-strong text-[11px] font-bold text-white ring-2 ring-card">
            {count}
          </span>
        )}
      </button>
    </form>
  );
}

/** Tên + emoji hiển thị của một món (món ngoài danh mục có sẵn → tên từ khoá, icon chung) */
export function dishLabel(key: string, locale: 'vi' | 'en'): { dish?: Dish; emoji: string; label: string } {
  const dish = DISHES.find((d) => d.key === key);
  if (dish) return { dish, emoji: dish.emoji, label: dish[locale] };
  const text = key.replace(/-/g, ' ');
  return { emoji: '🍽️', label: text.charAt(0).toUpperCase() + text.slice(1) };
}

/**
 * Hàng 2 (một hàng duy nhất, cuộn ngang): [món đang chọn] · Ăn no · Ăn vặt · Đồ uống | các món có quán.
 * - Số cạnh chip = số quán nếu chọn chip đó (giữ mọi điều kiện khác) – chỉ hiện khi đã tải xong.
 * - Món về 0 quán vì điều kiện khác vẫn hiện ĐANG CHỌN ở đầu hàng, bấm để bỏ – không tự đổi lựa chọn.
 * - Món không còn quán nào (và không được chọn) không chiếm chỗ.
 * Mép trái/phải mờ dần khi còn nội dung; tên dài cắt "…".
 */
export function QuickFilters({ f, locale, className }: { f: ExploreFilters; locale: 'vi' | 'en'; className?: string }) {
  const t = useTranslations('map');
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const visibleDishes = f.countsReady ? f.dishKeys.filter((key) => key !== f.dish && (f.dishCounts[key] ?? 0) > 0) : [];
  const loading = !f.countsReady && f.dishKeys.length === 0;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, [visibleDishes.length, f.dish]);

  // Chọn / bỏ chọn món hoặc loại quán → cuộn hàng về đầu để thấy chip đang chọn (món đã ghim ở đầu hàng)
  useEffect(() => {
    ref.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [f.dish, f.mealCategory]);

  const mask =
    edges.left && edges.right
      ? 'linear-gradient(90deg, transparent, #000 28px, #000 calc(100% - 36px), transparent)'
      : edges.right
        ? 'linear-gradient(90deg, #000 calc(100% - 36px), transparent)'
        : edges.left
          ? 'linear-gradient(90deg, transparent, #000 28px)'
          : undefined;

  const count = (n: number | undefined) => (f.countsReady ? (n ?? 0) : undefined);
  const selectedDish = f.dish ? dishLabel(f.dish, locale) : null;

  return (
    <div
      ref={ref}
      className={cn('flex items-center gap-1.5 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden', className)}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
    >
      {/* Món đang chọn luôn ở đầu hàng (kể cả khi còn 0 quán) để thấy và bỏ chọn được ngay */}
      {f.dish && selectedDish && (
        <Pill
          dish={selectedDish.dish}
          active
          onClick={() => f.setDish(null)}
          emoji={selectedDish.emoji}
          label={selectedDish.label}
          count={count(f.dishCounts[f.dish])}
          removeLabel={t('removeFilter', { name: selectedDish.label })}
        />
      )}
      <div role="group" aria-label={t('mealFilter')} className="flex shrink-0 gap-1.5">
        <Pill
          active={f.localTag}
          onClick={() => f.setLocalTag(!f.localTag)}
          emoji="📍"
          label="#Local"
          count={count(f.localTagCount)}
          removeLabel={f.localTag ? t('removeFilter', { name: '#Local' }) : undefined}
        />
        {MEAL_CAT_ITEMS.map(({ key, emoji }) => {
          const active = f.mealCategory === key;
          const label = t(`mealCategory.${key}`);
          return (
            <Pill
              key={key}
              active={active}
              onClick={() => f.setMealCategory(active ? null : key)}
              emoji={emoji}
              label={label}
              count={count(f.mealCounts[key])}
              removeLabel={active ? t('removeFilter', { name: label }) : undefined}
            />
          );
        })}
      </div>
      {(visibleDishes.length > 0 || loading) && <span aria-hidden className="mx-0.5 h-5 w-px shrink-0 bg-line" />}
      {loading ? (
        <span aria-hidden className="flex shrink-0 gap-1.5">
          {[76, 92, 68].map((w) => (
            <span key={w} className="h-9 shrink-0 animate-pulse rounded-pill bg-ink/[0.06]" style={{ width: w }} />
          ))}
        </span>
      ) : (
        visibleDishes.length > 0 && (
          <div role="group" aria-label={t('dishFilter')} className="flex shrink-0 gap-1.5">
            {visibleDishes.map((key) => {
              const d = dishLabel(key, locale);
              return <Pill key={key} dish={d.dish} active={false} onClick={() => f.setDish(key)} emoji={d.emoji} label={d.label} count={count(f.dishCounts[key])} />;
            })}
          </div>
        )
      )}
    </div>
  );
}

/** Bảng lọc chi tiết: loại quán + chế độ gợi ý, giá, khu vực & đặc trưng địa phương; có nút xoá bộ lọc */
export function FilterPanel({ f, id, onDone, locale }: { f: ExploreFilters; id: string; onDone?: () => void; locale: 'vi' | 'en' }) {
  const t = useTranslations('map');
  const food = useTranslations('foodStudio');
  const count = advancedFilterCount(f);
  // Toàn bộ món có quán (kể cả món đang về 0 vì điều kiện khác – hiện mờ để biết vì sao không có ở hàng chip)
  const panelDishes = f.dish && !f.dishKeys.includes(f.dish) ? [f.dish, ...f.dishKeys] : f.dishKeys;
  return (
    <div id={id} className="space-y-3.5">
      <FilterGroup label={t('modeFilter')}>
        <Toggle active={f.local} onClick={() => f.setLocal(!f.local)}>
          <span aria-hidden>📍</span> {food('recommendations')}
        </Toggle>
      </FilterGroup>
      <FilterGroup label={t('priceFilter')}>
        {PRICE_BANDS.map((b) => (
          <Toggle key={b} active={f.price === b} onClick={() => f.setPrice(f.price === b ? null : b)}>
            {t(`price.${b}`)}
          </Toggle>
        ))}
      </FilterGroup>
      {(f.districts.length > 0 || f.characteristics.length > 0) && (
        <FilterGroup label={t('areaFilter')}>
          {f.districts.length > 0 && (
            <select
              className={cn(selectClass, f.district && 'border-ink bg-ink text-card')}
              aria-label={food('field.district')}
              value={f.district ?? ''}
              onChange={(event) => f.setDistrict(event.target.value || null)}
            >
              <option value="">{food('field.district')}</option>
              {f.districts.map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          )}
          {f.characteristics.length > 0 && (
            <select
              className={cn(selectClass, f.characteristic && 'border-ink bg-ink text-card')}
              aria-label={food('characteristics')}
              value={f.characteristic ?? ''}
              onChange={(event) => f.setCharacteristic((event.target.value || null) as RelevanceDimension | null)}
            >
              <option value="">{food('characteristics')}</option>
              {f.characteristics.map((item) => (
                <option key={item} value={item}>
                  {food('field.' + item)}
                </option>
              ))}
            </select>
          )}
        </FilterGroup>
      )}
      {panelDishes.length > 0 && (
        <FilterGroup label={t('dishFilter')}>
          {panelDishes.map((key) => {
            const d = dishLabel(key, locale);
            const active = f.dish === key;
            const n = f.countsReady ? (f.dishCounts[key] ?? 0) : undefined;
            return (
              <Toggle key={key} active={active} disabled={!active && n === 0} onClick={() => f.setDish(active ? null : key)} count={n}>
                <span aria-hidden>{d.emoji}</span> {d.label}
              </Toggle>
            );
          })}
        </FilterGroup>
      )}
      {/* Chân bảng luôn thấy được (dính đáy khi bảng phải cuộn) */}
      <div className="sticky bottom-0 -mx-3 flex items-center justify-between gap-2 border-t border-line/80 bg-card px-3 py-3">
        <button
          type="button"
          onClick={f.clearAll}
          disabled={!isFiltering(f)}
          className="h-9 cursor-pointer rounded-pill px-3 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft disabled:cursor-default disabled:text-muted disabled:hover:bg-transparent"
        >
          {t('clearAll')}
        </button>
        {onDone && (
          <button type="button" onClick={onDone} className="h-9 cursor-pointer rounded-pill bg-ink px-4 text-sm font-bold text-card transition-opacity hover:opacity-90">
            {count ? t('applyCount', { count }) : t('done')}
          </button>
        )}
      </div>
    </div>
  );
}

const selectClass = 'h-9 max-w-full min-w-0 cursor-pointer truncate rounded-pill border border-line bg-card px-3 text-[13px] font-semibold';

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-bold text-muted">{label}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </fieldset>
  );
}

function Toggle({
  active,
  onClick,
  children,
  disabled,
  count,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  count?: number;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-[13px] font-semibold transition-colors disabled:cursor-default disabled:opacity-45',
        active ? 'border-ink bg-ink text-card' : 'border-line bg-card text-ink enabled:hover:border-ink/30',
      )}
    >
      <span>{children}</span>
      {count !== undefined && <span className={cn('text-xs tabular-nums', active ? 'text-card/75' : 'text-muted')}>{count}</span>}
    </button>
  );
}

/**
 * Chip lọc nhanh: nền đục nhẹ; đang chọn → nền màu riêng của món (loại quán: màu chủ đạo), chữ trắng, có dấu × để bỏ.
 * `count` = số quán nếu chọn chip này (không truyền khi đang tải / lỗi). Tên dài tự cắt "…" (tối đa ~11rem).
 */
function Pill({
  dish,
  active,
  onClick,
  emoji,
  label,
  count,
  removeLabel,
}: {
  dish?: Dish;
  active: boolean;
  onClick: () => void;
  emoji: string;
  label: string;
  count?: number;
  removeLabel?: string;
}) {
  const t = useTranslations('map');
  const described = count !== undefined ? `${label} – ${t('results', { count })}` : label;
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      aria-pressed={active}
      aria-label={active && removeLabel ? `${described}. ${removeLabel}` : described}
      title={active && removeLabel ? removeLabel : described}
      style={dish ? dishVars(dish) : undefined}
      className={cn(
        'flex h-9 max-w-48 shrink-0 cursor-pointer items-center gap-1.5 rounded-pill border px-3 text-[13px] font-semibold transition-colors duration-150 max-md:h-8 max-md:px-2.5',
        active
          ? dish
            ? 'border-transparent bg-(--dish) text-white'
            : 'border-transparent bg-primary-strong text-white'
          : 'border-line bg-card text-ink hover:border-ink/25',
      )}
    >
      <span aria-hidden className="shrink-0">
        {emoji}
      </span>
      <span className="truncate">{label}</span>
      {count !== undefined && (
        <span aria-hidden className={cn('shrink-0 text-xs tabular-nums', active ? 'text-white/80' : 'text-muted')}>
          {count}
        </span>
      )}
      {active && removeLabel && <X aria-hidden className="-mr-1 size-3.5 shrink-0" />}
    </motion.button>
  );
}
