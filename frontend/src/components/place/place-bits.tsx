'use client';

import { Bike, LocateFixed, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { SpriteImage } from '@/components/ui/sprite-image';
import { getDish, type Dish } from '@/components/map/dish-icons';
import { estimateMotorbikeMinutes, formatDistance, haversineMeters } from '@/lib/geo';
import { cn, formatVnd } from '@/lib/utils';

/** Phần dùng chung giữa thẻ quán (PlaceSheet) và trang chi tiết quán */

export function formatPrice(place: PlaceSummary): string | null {
  if (place.priceMinVnd == null) return null;
  return `${formatVnd(place.priceMinVnd)}${place.priceMaxVnd != null ? ` – ${formatVnd(place.priceMaxVnd)}` : ''}`;
}

/** Ảnh quán: ảnh chụp thật nếu có (coverPhoto), không thì icon món trên nền màu món */
export function PlaceThumb({ place, dish, className, emojiClassName }: { place: PlaceSummary; dish?: Dish; className?: string; emojiClassName?: string }) {
  const d = dish ?? getDish(place.iconKey ?? place.dishType);
  if (place.coverPhoto) {
    return <SpriteImage src={place.coverPhoto} emoji={d.emoji} cover className={cn('size-full', className)} emojiClassName={emojiClassName} />;
  }
  return <SpriteImage src={d.icon} emoji={d.emoji} className={className} emojiClassName={emojiClassName} />;
}

const STAT_TONES = {
  sun: 'bg-sun-soft',
  berry: 'bg-berry-soft',
  leaf: 'bg-leaf-soft',
  sky: 'bg-sky-soft',
} as const;

/** Ô thông tin có màu nền riêng theo loại (giá = vàng, đánh giá = hồng…) */
export function Stat({ tone, icon, label, value, muted }: { tone: keyof typeof STAT_TONES; icon: string; label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl px-4 py-3', STAT_TONES[tone])}>
      <span aria-hidden className="absolute -right-1 -bottom-2 text-4xl opacity-25">
        {icon}
      </span>
      <p className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</p>
      <div className={cn('relative mt-0.5 text-base font-bold', muted && 'text-sm font-medium text-muted')}>{value}</div>
    </div>
  );
}

export function RatingValue({ place }: { place: PlaceSummary }) {
  const t = useTranslations('place');
  if (place.ratingAvg == null) return <>{t('noRating')}</>;
  return (
    <span className="flex items-center gap-1">
      <Star className="size-4 fill-sun text-sun" />
      {place.ratingAvg.toFixed(1)}
      {place.ratingCount ? <span className="text-xs font-medium text-muted">({place.ratingCount})</span> : null}
    </span>
  );
}

/**
 * "1.2 km · khoảng 5 phút đi xe" – tính trên máy người dùng từ vị trí họ chủ động chia sẻ.
 * Là đường chim bay + ước lượng; khoảng cách theo đường đi thật có ở Đợt 2 (API chỉ đường).
 */
export function DistanceLine({ place, userLocation, onLocate, className }: { place: PlaceSummary; userLocation: GeoPoint | null; onLocate?: () => void; className?: string }) {
  const t = useTranslations('place');
  if (!userLocation) {
    if (!onLocate) return null;
    return (
      <button onClick={onLocate} className={cn('flex items-center gap-1.5 text-sm font-semibold text-sky', className)}>
        <LocateFixed className="size-4" />
        {t('showDistance')}
      </button>
    );
  }
  const m = haversineMeters(userLocation, place.location);
  return (
    <p className={cn('flex items-center gap-1.5 text-sm font-semibold text-ink', className)}>
      <Bike className="size-4 text-sky" />
      {formatDistance(m)}
      <span className="font-medium text-muted">· {t('aboutMinutes', { minutes: estimateMotorbikeMinutes(m) })}</span>
    </p>
  );
}
