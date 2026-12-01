'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

const loaded = new Map<string, boolean>(); // nhớ kết quả tải để không thử lại mỗi lần render

/**
 * Ảnh có emoji dự phòng: luôn hiện emoji trước, chỉ đổi sang ảnh khi tải được
 * → không lộ ô ảnh hỏng, server/client render giống nhau (không lỗi hydration).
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

  useEffect(() => {
    setOk(false);
    if (!src) return;
    const cached = loaded.get(src);
    if (cached !== undefined) {
      setOk(cached);
      return;
    }
    const img = new Image();
    img.onload = () => {
      loaded.set(src, true);
      setOk(true);
    };
    img.onerror = () => loaded.set(src, false);
    img.src = src;
  }, [src]);

  if (!ok || !src) {
    return (
      <span aria-hidden className={cn('grid place-items-center leading-none', emojiClassName ?? 'text-5xl', className)}>
        {emoji}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" aria-hidden className={cn(cover ? 'object-cover' : 'object-contain', className)} draggable={false} />;
}
