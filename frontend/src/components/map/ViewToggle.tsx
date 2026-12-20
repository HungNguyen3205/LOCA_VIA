'use client';

import { List, Map as MapIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { MobileView } from './explore-memory';

/**
 * Điện thoại: nút chuyển Bản đồ ↔ Danh sách, nổi giữa màn hình ngay trên bảng kéo / thanh điều hướng.
 * Hai nút có chữ + icon (không chỉ icon) để dễ nhận ra; nút đang chọn tô đậm, `aria-pressed` cho trình đọc màn hình.
 */
export function ViewToggle({ view, onChange, className, style }: { view: MobileView; onChange: (view: MobileView) => void; className?: string; style?: React.CSSProperties }) {
  const t = useTranslations('map');
  const items: { key: MobileView; label: string; icon: React.ReactNode }[] = [
    { key: 'map', label: t('viewMap'), icon: <MapIcon className="size-4" aria-hidden /> },
    { key: 'list', label: t('viewList'), icon: <List className="size-4" aria-hidden /> },
  ];
  return (
    <div
      role="group"
      aria-label={t('viewSwitch')}
      data-view-toggle={view}
      className={cn('map-chrome absolute left-1/2 z-[25] flex w-max -translate-x-1/2 gap-0.5 whitespace-nowrap rounded-pill border border-line/70 bg-card/95 p-0.5 shadow-float', className)}
      style={style}
    >
      {items.map((item) => {
        const active = view === item.key;
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={active}
            onClick={() => !active && onChange(item.key)}
            className={cn(
              'flex h-8 cursor-pointer items-center gap-1.5 rounded-pill px-3 text-[13px] font-bold transition-colors',
              active ? 'bg-ink text-card' : 'text-ink hover:bg-ink/5',
            )}
          >
            {item.icon}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}
