'use client';

import { Bike, LocateFixed, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GeoPoint, OpeningHours, PlaceSummary } from '@locavia/shared';
import { SpriteImage } from '@/components/ui/sprite-image';
import { getDish, type Dish } from '@/components/map/dish-icons';
import { estimateMotorbikeMinutes, formatDistance, haversineMeters } from '@/lib/geo';
import { cn, formatVnd } from '@/lib/utils';

/** Phần dùng chung giữa thẻ xem nhanh (PlaceQuickView), danh sách quán và trang chi tiết quán. Thiếu dữ liệu → "Chưa có thông tin", không tự tạo. */

export function formatPrice(place: Pick<PlaceSummary, 'priceMinVnd' | 'priceMaxVnd'>): string | null {
  const { priceMinVnd: lo, priceMaxVnd: hi } = place;
  if (lo == null && hi == null) return null;
  if (lo != null && hi != null) return lo === hi ? formatVnd(lo) : `${formatVnd(lo)} – ${formatVnd(hi)}`;
  return formatVnd((lo ?? hi)!);
}

/**
 * Ảnh quán: ảnh chụp THẬT nếu có (coverPhoto).
 * Không có → hình minh họa loại món (không phải ảnh quán) – nơi hiển thị phải ghi chú "Hình minh họa" (IllustrationNote).
 */
export function PlaceThumb({ place, dish, className, emojiClassName }: { place: PlaceSummary; dish?: Dish; className?: string; emojiClassName?: string }) {
  const d = dish ?? getDish(place.iconKey ?? place.dishType);
  if (place.coverPhoto) {
    return <SpriteImage src={place.coverPhoto} emoji={d.emoji} cover className={cn('size-full', className)} emojiClassName={emojiClassName} />;
  }
  return <SpriteImage src={d.icon} emoji={d.emoji} className={className} emojiClassName={emojiClassName} />;
}

/** Nhãn nhỏ đặt dưới hình khi đó là hình minh họa món, không phải ảnh thật của quán */
export function IllustrationNote({ place, className }: { place: PlaceSummary; className?: string }) {
  const t = useTranslations('place');
  if (place.coverPhoto) return null;
  return (
    <span className={cn('rounded-pill bg-card/90 px-1.5 py-px text-[9px] leading-tight font-semibold whitespace-nowrap text-muted', className)}>{t('illustration')}</span>
  );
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
    <div className={cn('relative min-w-0 overflow-hidden rounded-2xl px-3 py-2.5', STAT_TONES[tone])}>
      <span aria-hidden className="absolute -right-1 -bottom-2 text-4xl opacity-25">
        {icon}
      </span>
      <p className="truncate text-[11px] font-semibold tracking-wide text-muted uppercase">{label}</p>
      <div className={cn('relative mt-0.5 text-[15px] leading-snug font-bold', muted && 'text-[13px] font-medium text-muted')}>{value}</div>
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
      {place.ratingCount ? <span className="text-xs font-medium text-muted">({t('ratingCount', { count: place.ratingCount })})</span> : null}
    </span>
  );
}

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

/** Thứ hiện tại theo giờ Việt Nam (quán ở Đà Nẵng), không theo múi giờ của máy */
export function todayKey(now = new Date()): (typeof DAY_KEYS)[number] {
  const wd = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(now).toLowerCase().slice(0, 3);
  return (DAY_KEYS as readonly string[]).includes(wd) ? (wd as (typeof DAY_KEYS)[number]) : 'mon';
}

/** Giờ mở cửa hôm nay, null = chưa có thông tin */
export function todayHours(hours?: OpeningHours | null): string | null {
  return hours?.[todayKey()]?.replace('-', ' – ') ?? null;
}

/**
 * "1.2 km đường chim bay · ước tính ~5 phút xe máy" – tính trên máy người dùng từ vị trí họ chủ động chia sẻ.
 * KHÔNG phải quãng đường theo lộ trình hay số liệu giao thông: đường đi thật xem ở màn "Chỉ đường".
 */
export function DistanceLine({ place, userLocation, onLocate, className }: { place: PlaceSummary; userLocation: GeoPoint | null; onLocate?: () => void; className?: string }) {
  const t = useTranslations('place');
  if (!userLocation) {
    if (!onLocate) return null;
    return (
      <button onClick={onLocate} className={cn('flex min-h-11 items-center gap-1.5 text-sm font-semibold text-sky', className)}>
        <LocateFixed className="size-4" />
        {t('showDistance')}
      </button>
    );
  }
  const m = haversineMeters(userLocation, place.location);
  return (
    <p className={cn('flex flex-wrap items-center gap-x-1.5 text-sm font-semibold text-ink', className)}>
      <Bike className="size-4 text-sky" />
      {formatDistance(m)}
      <span className="font-medium text-muted">{t('straightLine')}</span>
      <span className="font-medium text-muted">· {t('aboutMinutes', { minutes: estimateMotorbikeMinutes(m) })}</span>
    </p>
  );
}
