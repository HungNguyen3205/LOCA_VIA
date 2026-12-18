'use client';

import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const loaded = new Map<string, boolean>(); // nhớ kết quả tải để không thử lại mỗi lần render

/**
 * Ảnh có emoji dự phòng: luôn hiện emoji trước, chỉ đổi sang ảnh khi tải được
 * → không lộ ô ảnh hỏng, server/client render giống nhau (không lỗi hydration).
 * Ảnh chỉ bắt đầu tải khi ô sắp vào màn hình (IntersectionObserver, lề 300px). Khung do nơi dùng quyết định
 * (kích thước cố định) nên đổi emoji → ảnh không làm xô bố cục.
 */
export function SpriteImage({
  src,
  emoji,
  className,
  emojiClassName,
  cover,
}: {
  src?: string | null;
  emoji: string;
  className?: string;
  emojiClassName?: string;
  /** true: ảnh phủ kín khung (ảnh chụp quán); false: giữ tỉ lệ (icon, hình minh họa) */
  cover?: boolean;
}) {
  const [ok, setOk] = useState(false);
  const holder = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setOk(false);
    if (!src) return;
    const cached = loaded.get(src);
    if (cached !== undefined) {
      setOk(cached);
      return;
    }
    let img: HTMLImageElement | null = null;
    const start = () => {
      img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        loaded.set(src, true);
        setOk(true);
      };
      img.onerror = () => loaded.set(src, false);
      img.src = src;
    };
    // Tải theo nhu cầu: chỉ tải khi ô ảnh sắp vào màn hình (danh sách dài không tải hết ảnh một lúc)
    const el = holder.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      start();
      return () => {
        if (img) img.onload = null;
      };
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          start();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (img) img.onload = null;
    };
  }, [src]);

  if (!ok || !src) {
    return (
      <span ref={holder} aria-hidden className={cn('grid place-items-center leading-none', emojiClassName ?? 'text-5xl', className)}>
        {emoji}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" aria-hidden decoding="async" className={cn(cover ? 'object-cover' : 'object-contain', className)} draggable={false} />;
}
