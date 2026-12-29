'use client';

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useTranslations } from 'next-intl';

export type SheetSnap = 'peek' | 'mid' | 'full';
/** `list` = danh sách quán; `place` = thẻ một quán (tóm tắt luôn thấy + chi tiết cuộn) */
export type SheetMode = 'list' | 'place';
export type SheetHeights = Record<SheetSnap, number>;

/** Khoảng chừa cho thanh điều hướng nổi dưới đáy (h-14 + cách đáy 14px + khe 4px) */
export const NAV_SPACE = 74;
/** Danh sách thu gọn: chỉ tay nắm + dòng tóm tắt (đo thật 50px) → dành tối đa chỗ cho bản đồ trên điện thoại */
export const PEEK_HEIGHT = 52;
/** Thẻ quán thu gọn: đo theo phần tóm tắt thật, giới hạn trong khoảng này */
const PLACE_PEEK_MIN = 140;
const PLACE_PEEK_MAX = 200;

/**
 * Chiều cao phần nhìn thấy của từng nấc (px, KHÔNG tính phần đệm cho thanh điều hướng).
 * "Chiều cao khả dụng" = màn hình trừ thanh điều hướng đáy và safe-area.
 */
export function sheetHeights(o: { vh: number; topInset: number; safeBottom: number; mode: SheetMode; headerHeight: number }): SheetHeights {
  const available = Math.max(0, o.vh - NAV_SPACE - o.safeBottom);
  if (o.mode === 'place') {
    const peek = Math.min(PLACE_PEEK_MAX, Math.max(PLACE_PEEK_MIN, Math.round(o.headerHeight)));
    // Xem nhanh ~50%, mở rộng ~84% chiều cao khả dụng
    const mid = Math.max(peek + 60, Math.round(available * 0.5));
    const full = Math.max(mid + 40, Math.round(available * 0.84));
    return { peek, mid, full: Math.min(full, available - 8) };
  }
  return {
    peek: PEEK_HEIGHT,
    mid: Math.max(PEEK_HEIGHT + 80, Math.round(o.vh * 0.5) - NAV_SPACE / 2),
    full: Math.max(PEEK_HEIGHT + 120, available - o.topInset - 8),
  };
}

interface Props {
  snap: SheetSnap;
  onSnap: (snap: SheetSnap) => void;
  mode: SheetMode;
  /** Tên vùng cho trình đọc màn hình */
  label: string;
  /** Khoảng phía trên phải chừa (thanh tìm kiếm) – danh sách mở hết không che ô tìm */
  topInset: number;
  /** Phần đầu bảng (luôn thấy, kéo được): dòng tóm tắt danh sách hoặc tóm tắt quán */
  header: ReactNode;
  children: ReactNode;
  /** Ẩn bảng (vd khung Hỏi AI đang mở) để các bảng nổi không chồng lên nhau */
  hidden?: boolean;
  /** Chiều cao các nấc (đo thật) – để bản đồ chừa đúng chỗ, dock đặt ngay trên bảng */
  onHeights?: (heights: SheetHeights, safeBottom: number) => void;
  /** Bảng đã dừng ở một nấc (hết hiệu ứng, không còn kéo) – lúc này mới chỉnh camera bản đồ */
  onSettle?: (snap: SheetSnap) => void;
  /** Vuốt xuống thấp hơn nấc thu gọn (chỉ ở chế độ quán) → đóng thẻ quán */
  onDismiss?: () => void;
  /** Đổi giá trị này (vd id quán) → bảng báo "đã dừng" lại kể cả khi chiều cao không đổi (chuyển quán cùng nấc) */
  settleKey?: string | null;
}

const SPRING = { type: 'spring', stiffness: 420, damping: 40 } as const;

/**
 * Bảng kéo từ dưới lên cho điện thoại, 3 nấc thu gọn / xem nhanh / mở rộng.
 * Kéo ở phần đầu bảng; bấm tay nắm để đổi nấc. Nội dung dưới phần đầu tự cuộn.
 * Bảng nằm sát đáy, thanh điều hướng nổi đè lên phần đệm dưới cùng → không che nội dung hay nút nào.
 */
export function MobileSheet({ snap, onSnap, mode, label, topInset, header, children, hidden, onHeights, onSettle, onDismiss, settleKey }: Props) {
  const t = useTranslations('map');
  const reduce = useReducedMotion();
  const [vh, setVh] = useState(0);
  const [safeBottom, setSafeBottom] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(0);
  const probe = useRef<HTMLDivElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const height = useMotionValue(PEEK_HEIGHT);
  const dragStart = useRef(0);
  const dragging = useRef(false);
  const cssHeight = useTransform(height, (h) => `calc(${h}px + ${NAV_SPACE}px + env(safe-area-inset-bottom))`);
  const onSettleRef = useRef(onSettle);
  onSettleRef.current = onSettle;

  useLayoutEffect(() => {
    const update = () => {
      setVh(window.innerHeight);
      setSafeBottom(probe.current?.offsetHeight ?? 0);
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Đo phần đầu bảng thật (tóm tắt quán có thể 1–2 dòng tên, có/không giá) → nấc thu gọn vừa khít
  useLayoutEffect(() => {
    const el = head.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeaderHeight(el.offsetHeight));
    ro.observe(el);
    setHeaderHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, []);

  const heights = sheetHeights({ vh, topInset, safeBottom, mode, headerHeight });
  const target = heights[snap];

  useEffect(() => {
    if (vh) onHeights?.(heights, safeBottom);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ báo khi số đo thay đổi
  }, [heights.peek, heights.mid, heights.full, safeBottom, vh]);

  useEffect(() => {
    if (!vh || dragging.current) return;
    const controls = animate(height, target, reduce ? { duration: 0 } : SPRING);
    controls.then(() => onSettleRef.current?.(snap));
    return () => controls.stop();
  }, [target, vh, reduce, height, snap, settleKey]);

  function nearest(h: number, velocity: number): SheetSnap {
    const projected = h - velocity * 0.18;
    return (Object.keys(heights) as SheetSnap[]).reduce((best, key) =>
      Math.abs(heights[key] - projected) < Math.abs(heights[best] - projected) ? key : best,
    );
  }

  const order: SheetSnap[] = ['peek', 'mid', 'full'];
  const nextUp = mode === 'place' ? order[(order.indexOf(snap) + 1) % 3] : snap === 'peek' ? 'full' : 'peek';
  const handleLabel =
    mode === 'place'
      ? nextUp === 'peek'
        ? t('collapsePlace')
        : t('expandPlace')
      : snap === 'peek'
        ? t('expandList')
        : t('collapseList');

  return (
    <motion.section
      aria-label={label}
      initial={false}
      animate={{ y: hidden ? '110%' : 0 }}
      transition={reduce ? { duration: 0 } : { duration: 0.22, ease: 'easeOut' }}
      aria-hidden={hidden || undefined}
      inert={hidden || undefined}
      data-sheet-mode={mode}
      data-sheet-snap={snap}
      className="map-chrome fixed inset-x-0 bottom-0 z-30 mx-auto flex max-w-xl flex-col rounded-t-[26px] border border-b-0 border-line/80 bg-card shadow-[0_-10px_30px_-14px_var(--color-shadow)]"
      style={{ height: cssHeight }}
    >
      <div ref={probe} aria-hidden className="pointer-events-none absolute h-[env(safe-area-inset-bottom)] w-0" />
      <motion.div
        ref={head}
        className="shrink-0 cursor-grab touch-none select-none active:cursor-grabbing"
        onPanStart={() => {
          dragging.current = true;
          dragStart.current = height.get();
        }}
        onPan={(_, info) => {
          const min = mode === 'place' ? heights.peek - 90 : PEEK_HEIGHT - 24;
          height.set(Math.min(heights.full, Math.max(min, dragStart.current - info.offset.y)));
        }}
        onPanEnd={(_, info) => {
          dragging.current = false;
          // Thẻ quán: kéo xuống quá nấc thu gọn → đóng thẻ
          if (mode === 'place' && onDismiss && height.get() < heights.peek - 48 && info.velocity.y >= 0) {
            onDismiss();
            return;
          }
          const next = nearest(height.get(), info.velocity.y);
          if (next === snap) {
            animate(height, heights[next], reduce ? { duration: 0 } : SPRING).then(() => onSettleRef.current?.(next));
          } else onSnap(next);
        }}
      >
        <button
          type="button"
          onClick={() => onSnap(nextUp)}
          aria-label={handleLabel}
          title={handleLabel}
          aria-expanded={snap !== 'peek'}
          className="mx-auto flex h-5 w-24 cursor-pointer items-center justify-center"
        >
          <span className="h-1.5 w-11 rounded-full bg-ink/15" />
        </button>
        {header && <div className="px-4 pb-1.5">{header}</div>}
      </motion.div>
      <div className="flex min-h-0 flex-1 flex-col" style={{ paddingBottom: `calc(${NAV_SPACE}px + env(safe-area-inset-bottom))` }}>
        {children}
      </div>
    </motion.section>
  );
}
