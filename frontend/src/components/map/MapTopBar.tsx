'use client';

import { Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import { DISHES, dishVars, type Dish } from './dish-icons';

interface Props {
  query: string;
  onQuery: (q: string) => void;
  dish: string | null;
  onDish: (key: string | null) => void;
  locale: 'vi' | 'en';
  resultCount: number;
}

/** Thanh tìm kiếm nổi + chip lọc theo món, nằm trên bản đồ */
export function MapTopBar({ query, onQuery, dish, onDish, locale, resultCount }: Props) {
  const t = useTranslations('map');
  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-10 pt-[max(12px,env(safe-area-inset-top))]">
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="glass pointer-events-auto mx-4 flex items-center gap-2 rounded-pill px-4 shadow-float"
      >
        <span className="text-xl" aria-hidden>
          📍
        </span>
        <label className="flex h-13 flex-1 items-center gap-2">
          <span className="sr-only">{t('search')}</span>
          <input
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder={t('search')}
            className="h-full w-full bg-transparent text-[15px] font-medium placeholder:text-muted focus:outline-none"
          />
        </label>
        {query ? (
          <button onClick={() => onQuery('')} aria-label={t('clear')} className="grid size-8 place-items-center rounded-full bg-cream">
            <X className="size-4" />
          </button>
        ) : (
          <Search className="size-5 text-muted" aria-hidden />
        )}
      </motion.div>

      <div className="pointer-events-auto mt-3 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Chip active={dish === null} onClick={() => onDish(null)} emoji="✨" label={t('all')} />
        {DISHES.map((d) => (
          <Chip key={d.key} dish={d} active={dish === d.key} onClick={() => onDish(dish === d.key ? null : d.key)} emoji={d.emoji} label={d[locale]} />
        ))}
      </div>

      {(query || dish) && (
        <p className="pointer-events-auto mx-4 inline-block rounded-pill bg-ink/80 px-3 py-1 text-xs font-medium text-white">
          {t('results', { count: resultCount })}
        </p>
      )}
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
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      aria-pressed={active}
      style={dish ? dishVars(dish) : undefined}
      className={cn(
        'flex h-10 shrink-0 items-center gap-1.5 rounded-pill border-2 px-4 text-sm font-semibold shadow-float transition-colors',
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
