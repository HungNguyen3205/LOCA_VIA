'use client';

import { ChevronRight, Info, MapPin, Navigation } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Drawer } from 'vaul';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { DistanceLine, formatPrice, IllustrationNote, PlaceThumb, RatingValue, Stat, todayHours } from '@/components/place/place-bits';
import { cn } from '@/lib/utils';
import { dishVars, getDish } from './dish-icons';

interface Props {
  place: PlaceSummary | null;
  onClose: () => void;
  userLocation: GeoPoint | null;
  onLocate: () => void;
  locale: 'vi' | 'en';
}

/**
 * Thẻ quán vuốt từ dưới lên (vaul): tên, ảnh thật (hoặc hình minh họa có ghi chú), món đặc trưng, giá, giờ mở cửa
 * hôm nay, đánh giá đã duyệt, khoảng cách đường chim bay; hành động Chi tiết / Chỉ đường / Check-in.
 */
export function PlaceSheet({ place, onClose, userLocation, onLocate, locale }: Props) {
  const t = useTranslations('place');
  const dish = getDish(place?.iconKey ?? place?.dishType);
  const price = place ? formatPrice(place) : null;
  const hours = place ? todayHours(place.openingHours) : null;
  const name = place ? (locale === 'en' && place.nameEn) || place.name : '';
  const signature = place ? (locale === 'en' ? null : place.signatureDish) || dish[locale] : '';

  return (
    <Drawer.Root open={!!place} onOpenChange={(open) => !open && onClose()} modal={false}>
      <Drawer.Portal>
        <Drawer.Content
          data-place-sheet=""
          aria-describedby={undefined}
          className="glass-strong fixed inset-x-0 bottom-0 z-30 mx-auto max-h-[78dvh] max-w-lg overflow-y-auto rounded-t-[28px] pb-[calc(88px+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-10px_rgb(91_60_20/0.35)] outline-none"
        >
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-line" />
          {place && (
            <div className="px-4 pt-4 min-[380px]:px-5" style={dishVars(dish)}>
              <Link href={`/places/${place.id}`} className="flex gap-3.5" aria-label={`${t('detail')}: ${name}`}>
                <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-card bg-(--dish-soft) ring-4 ring-white">
                  <PlaceThumb place={place} dish={dish} className="size-15" emojiClassName="text-5xl" />
                  <IllustrationNote place={place} className="absolute bottom-1" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-pill bg-(--dish) px-2.5 py-0.5 text-xs font-bold text-white">{dish[locale]}</span>
                    {place.isDemo && <span className="rounded-pill bg-sun px-2.5 py-0.5 text-xs font-bold text-ink">{t('demo')}</span>}
                  </div>
                  <Drawer.Title className="mt-1 flex items-center gap-1 text-lg leading-tight font-extrabold min-[380px]:text-xl">
                    <span className="line-clamp-2">{name}</span>
                    <ChevronRight className="size-5 shrink-0 text-muted" />
                  </Drawer.Title>
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">{place.address}</span>
                  </p>
                </div>
              </Link>

              <DistanceLine place={place} userLocation={userLocation} onLocate={onLocate} className="mt-2" />

              <div className="mt-2 grid grid-cols-2 gap-2">
                <Stat tone="leaf" icon="⭐" label={t('signature')} value={signature} />
                <Stat tone="sun" icon="💰" label={t('price')} value={price ?? t('noInfo')} muted={!price} />
                <Stat tone="sky" icon="🕒" label={t('hoursToday')} value={hours ?? t('noInfo')} muted={!hours} />
                <Stat tone="berry" icon="💬" label={t('rating')} value={<RatingValue place={place} />} muted={place.ratingAvg == null} />
              </div>

              {/* 2 hành động chính chia đôi hàng (đủ chỗ ở màn 320px), "Chi tiết" hàng riêng */}
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Link href={`/places/${place.id}/route`} className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 px-2')}>
                  <Navigation />
                  {t('directions')}
                </Link>
                <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-w-0 px-2')}>
                  <span aria-hidden>📸</span>
                  {t('checkin')}
                </Link>
              </div>
              <Link href={`/places/${place.id}`} className={cn(buttonVariants({ variant: 'soft' }), 'mt-2 w-full')}>
                <Info />
                {t('viewDetail')}
              </Link>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
