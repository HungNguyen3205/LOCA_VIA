'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Layers } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
  /** Nút phụ (zoom): ẩn khi màn hình thấp – vẫn zoom bằng 2 ngón / con lăn */
  compact?: boolean;
}

export interface DockMenuItem {
  key: string;
  label: string;
  icon: ReactNode;
  onClick: () => void;
  /** Trạng thái hiện tại hiển thị bên phải (vd "3D", "Bật", "EN") */
  value: string;
  pressed?: boolean;
}

/**
 * Dock điều khiển bản đồ (cột nổi bên phải): nút hay dùng luôn hiện (zoom, vị trí, la bàn),
 * lựa chọn ít dùng (góc nhìn, mô hình 3D, sáng/tối, ngôn ngữ) gom vào menu "Công cụ bản đồ".
 * Mỗi nút có aria-label + title (tooltip khi rê chuột).
 */
export function MapDock({ label, menuLabel, items, menu, className, style }: { label: string; menuLabel: string; items: DockItem[]; menu: DockMenuItem[]; className?: string; style?: React.CSSProperties }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const root = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    // Menu công cụ đang mở → nổi trên nút Bản đồ/Danh sách (z-25) để mục cuối ("Ngôn ngữ") không bị che ở màn hẹp
    <div ref={root} data-map-dock className={cn('map-chrome absolute', open ? 'z-[26]' : 'z-10', className)} style={style}>
      <motion.nav
        aria-label={label}
        // `initial` cố định (server và trình duyệt giống nhau, tránh lỗi hydration); giảm chuyển động → hiện ngay
        initial={{ x: 16, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        transition={reduce ? { duration: 0 } : { duration: 0.2, ease: 'easeOut' }}
        className="flex w-12 flex-col items-center max-md:w-11 rounded-2xl border border-line/70 bg-card/95 p-1 shadow-float"
      >
        {items.map((item) => (
          <div key={item.key} className={cn('w-full', item.compact && '[@media(max-height:700px)]:hidden')}>
            <DockButton item={item} />
            {item.divider && <span aria-hidden className="mx-auto my-1 block h-px w-6 bg-ink/10" />}
          </div>
        ))}
        <span aria-hidden className="mx-auto my-1 block h-px w-6 bg-ink/10" />
        <button
          type="button"
          aria-label={menuLabel}
          title={menuLabel}
          aria-expanded={open}
          aria-controls={menuId}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'grid size-10 cursor-pointer place-items-center rounded-xl transition-colors duration-150 active:scale-95 max-md:size-9',
            open ? 'bg-ink text-card' : 'text-ink hover:bg-ink/5',
          )}
        >
          <Layers className="size-5" />
        </button>
      </motion.nav>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="group"
            aria-label={menuLabel}
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 8, scale: 0.97 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="absolute right-[calc(100%+8px)] bottom-0 w-60 origin-bottom-right rounded-2xl border border-line/70 bg-card p-1.5 shadow-float"
          >
            <p className="px-2.5 pt-1.5 pb-1 text-xs font-bold text-muted">{menuLabel}</p>
            {menu.map((m) => (
              <button
                key={m.key}
                type="button"
                aria-pressed={m.pressed}
                onClick={m.onClick}
                className="flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 text-left text-sm font-semibold text-ink transition-colors hover:bg-ink/5"
              >
                <span aria-hidden className="grid size-5 shrink-0 place-items-center text-muted">
                  {m.icon}
                </span>
                <span className="min-w-0 flex-1 truncate">{m.label}</span>
                <span
                  className={cn(
                    'shrink-0 rounded-pill px-2 py-0.5 text-[11px] font-bold',
                    m.pressed ? 'bg-primary-soft text-primary' : 'bg-ink/5 text-muted',
                  )}
                >
                  {m.value}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DockButton({ item }: { item: DockItem }) {
  return (
    <button
      type="button"
      aria-label={item.label}
      title={item.label}
      aria-pressed={item.pressed}
      disabled={item.disabled}
      onClick={item.onClick}
      className={cn(
        'grid size-10 cursor-pointer place-items-center rounded-xl transition-colors duration-150 active:scale-95 disabled:cursor-wait max-md:size-9',
        item.active
          ? item.tone === 'sky'
            ? 'bg-sky-strong text-white'
            : 'bg-primary-strong text-white'
          : item.tone === 'sky'
            ? 'text-sky hover:bg-ink/5'
            : 'text-ink hover:bg-ink/5',
      )}
    >
      {item.icon}
    </button>
  );
}
