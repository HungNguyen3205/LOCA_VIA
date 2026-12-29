'use client';

import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { PriceBand } from '@locavia/shared';
import { cn } from '@/lib/utils';
import { DISHES, MAP_DISHES, dishVars, type Dish } from './dish-icons';

const PRICE_BANDS: PriceBand[] = ['under30', '30to60', 'over60'];

interface Props {
  comic: boolean;
  tools: React.ReactNode;
  advanced: boolean;
  query: string;
  onQuery: (q: string) => void;
  dish: string | null;
  onDish: (key: string | null) => void;
  price: PriceBand | null;
  onPrice: (band: PriceBand | null) => void;
  locale: 'vi' | 'en';
  /** null = chưa tải xong danh sách quán */
  resultCount: number | null;
}

/** Thanh tìm kiếm nổi (không dấu) + chip lọc món + chip lọc giá, nằm trên bản đồ */
export function MapTopBar({ comic, query, onQuery, dish, onDish, price, onPrice, locale, resultCount, tools, advanced }: Props) {
  const t = useTranslations('map');
  const filtering = !!(query || dish || price || advanced);
  const track = useRef<HTMLDivElement>(null);
  function scrollFilters(direction: number) {
    const el = track.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: 'auto' });
  }
  return (
    <div className="map-top-bar pointer-events-none absolute inset-x-0 top-0 z-10 pt-[max(12px,env(safe-area-inset-top))]">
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
        {tools}
      </motion.form>

      <div className="pointer-events-auto mt-2.5 flex items-center">
        <div ref={track} role="group" aria-label={t('dishFilter')}
          className="dish-filter-track flex min-w-0 flex-1 gap-2 overflow-x-auto px-3 pb-1 motion-safe:scroll-smooth [scrollbar-width:none] min-[380px]:px-4 [&::-webkit-scrollbar]:hidden">
          <Chip active={dish === null} onClick={() => onDish(null)} emoji="✨" label={t('all')} />
          {(comic ? MAP_DISHES : DISHES).map((d) => (
            <Chip key={d.key} dish={d} active={dish === d.key} onClick={() => onDish(dish === d.key ? null : d.key)} emoji={d.emoji} label={d[locale]} />
          ))}
        </div>
        {comic && (
          <div className="dish-filter-arrows">
            <button type="button" aria-label={t('previousFilters')} onClick={() => scrollFilters(-1)}><ChevronLeft /></button>
            <button type="button" aria-label={t('nextFilters')} onClick={() => scrollFilters(1)}><ChevronRight /></button>
          </div>
        )}
      </div>

      <div className="pointer-events-auto mt-1.5 flex items-center gap-1.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] min-[380px]:px-4 [&::-webkit-scrollbar]:hidden" aria-label={t('priceFilter')}>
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
