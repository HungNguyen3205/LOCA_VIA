'use client';

import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/**
 * Hình minh họa 3D kiểu đất sét / isometric (ảnh WebP/PNG trong public/illustrations/).
 * Luôn hiện emoji trước; chỉ đổi sang ảnh khi ảnh tải được → không bao giờ lộ ô ảnh hỏng,
 * server và client render giống nhau (không lỗi hydration).
 * Danh sách file cần vẽ: public/illustrations/README.md
 */
export const ILLUSTRATIONS = {
  traveler: { src: '/illustrations/traveler.webp', emoji: '🧳' },
  guide: { src: '/illustrations/guide.webp', emoji: '🧑‍🏫' },
  checkin: { src: '/illustrations/checkin.webp', emoji: '📍' },
  success: { src: '/illustrations/checkin-success.webp', emoji: '🎉' },
  locating: { src: '/illustrations/locating.webp', emoji: '🛰️' },
  oops: { src: '/illustrations/oops.webp', emoji: '😵‍💫' },
} as const;

export type IllustrationName = keyof typeof ILLUSTRATIONS;

const loaded = new Map<string, boolean>(); // nhớ kết quả tải để không thử lại mỗi lần render

export function Illustration({ name, className, emojiClassName }: { name: IllustrationName; className?: string; emojiClassName?: string }) {
  const item = ILLUSTRATIONS[name];
  const [ok, setOk] = useState(false);

  useEffect(() => {
    const cached = loaded.get(item.src);
    if (cached !== undefined) {
      setOk(cached);
      return;
    }
    const img = new Image();
    img.onload = () => {
      loaded.set(item.src, true);
      setOk(true);
    };
    img.onerror = () => loaded.set(item.src, false);
    img.src = item.src;
  }, [item.src]);

  if (!ok) {
    return (
      <span aria-hidden className={cn('grid place-items-center leading-none', emojiClassName ?? 'text-7xl', className)}>
        {item.emoji}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={item.src} alt="" aria-hidden className={cn('object-contain', className)} draggable={false} />;
}
