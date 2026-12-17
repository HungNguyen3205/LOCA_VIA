'use client';

import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { cn } from '@/lib/utils';

export interface DockItem {
  key: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  /** Nút bật/tắt: báo trạng thái cho trình đọc màn hình */
  pressed?: boolean;
  /** Tô màu nhấn (đang bật) */
  active?: boolean;
  tone?: 'primary' | 'sky';
  disabled?: boolean;
  /** Kẻ vạch ngăn nhóm sau nút này */
  divider?: boolean;
  /** Nút phụ (zoom): ẩn khi màn hình thấp để dock không chạm thanh tìm kiếm – vẫn zoom bằng 2 ngón */
  compact?: boolean;
}

/**
 * Dock điều khiển bản đồ nổi bên phải: một cột kính mờ bo tròn, các nút chia nhóm bằng vạch mảnh.
 * Mỗi nút có aria-label + title (tooltip khi rê chuột).
 */
export function MapDock({ label, items }: { label: string; items: DockItem[] }) {
  return (
    <motion.nav
      aria-label={label}
      initial={{ x: 24, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 260, damping: 24, delay: 0.05 }}
      className="map-chrome glass absolute right-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-10 flex w-12 flex-col items-center rounded-2xl p-1 shadow-float min-[380px]:right-4"
    >
      {items.map((item) => (
        <div key={item.key} className={cn('w-full', item.compact && '[@media(max-height:720px)]:hidden')}>
          <button
            type="button"
            aria-label={item.label}
            title={item.label}
            aria-pressed={item.pressed}
            disabled={item.disabled}
            onClick={item.onClick}
            className={cn(
              'grid size-10 cursor-pointer place-items-center rounded-xl transition-colors duration-150 active:scale-95 disabled:cursor-wait',
              item.active
                ? item.tone === 'sky'
                  ? 'bg-sky text-white'
                  : 'bg-primary text-white'
                : item.tone === 'sky'
                  ? 'text-sky hover:bg-ink/5'
                  : 'text-ink hover:bg-ink/5',
            )}
          >
            {item.icon}
          </button>
          {item.divider && <span aria-hidden className="mx-auto my-1 block h-px w-6 bg-ink/10" />}
        </div>
      ))}
    </motion.nav>
  );
}
