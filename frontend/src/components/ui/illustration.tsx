'use client';

import { SpriteImage } from './sprite-image';

/**
 * Hình minh họa 3D kiểu đất sét / isometric (ảnh WebP/PNG trong public/illustrations/).
 * Chưa có file → hiện emoji dự phòng. Danh sách file cần vẽ: public/illustrations/README.md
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

export function Illustration({ name, className, emojiClassName }: { name: IllustrationName; className?: string; emojiClassName?: string }) {
  const item = ILLUSTRATIONS[name];
  return <SpriteImage src={item.src} emoji={item.emoji} className={className} emojiClassName={emojiClassName ?? 'text-7xl'} />;
}
