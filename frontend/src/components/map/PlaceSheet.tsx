'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, Info, MapPin, Navigation, UtensilsCrossed } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Drawer } from 'vaul';
import type { GeoPoint, PlaceDetail, PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { DistanceLine, formatPrice, IllustrationNote, PlaceThumb, RatingValue, Stat, todayHours } from '@/components/place/place-bits';
import { fetchPlace } from '@/lib/api/places';
import { cn, formatVnd } from '@/lib/utils';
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
  const food = useTranslations('foodStudio');
  const dish = getDish(place?.iconKey ?? place?.dishType);
  const price = place ? formatPrice(place) : null;
  const hours = place ? todayHours(place.openingHours) : null;
  const name = place ? (locale === 'en' && place.nameEn) || place.name : '';
  const signature = place?.signatureDish ?? null;
  const [menu, setMenu] = useState<PlaceDetail['menu']>([]);

  useEffect(() => {
    if (!place?.id) {
      setMenu([]);
      return;
    }
    let cancelled = false;
    setMenu([]);
    fetchPlace(place.id)
      .then((detail) => {
        if (!cancelled) setMenu(detail.menu ?? []);
      })
      .catch(() => {
        if (!cancelled) setMenu([]);
      });
    return () => {
      cancelled = true;
    };
  }, [place?.id]);

  return (
    <Drawer.Root open={!!place} onOpenChange={(open) => !open && onClose()} modal={false}>
      <Drawer.Portal>
        <Drawer.Content
          aria-describedby={undefined}
          className="glass-strong fixed inset-x-0 bottom-0 z-30 mx-auto flex max-h-[78dvh] max-w-lg flex-col overflow-hidden rounded-t-[28px] shadow-[0_-12px_40px_-10px_rgb(91_60_20/0.35)] outline-none"
        >
          <div className="mx-auto mt-3 mb-1 h-1.5 w-12 shrink-0 rounded-full bg-line" />
          {place && (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3 pb-[calc(92px+env(safe-area-inset-bottom))] min-[380px]:px-5" style={dishVars(dish)}>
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

              {!!place.localCharacteristics?.length && <div className="mt-2 rounded-xl bg-primary-soft px-3 py-2 text-xs">
                <p className="font-bold">{food('characteristics')}</p>
                <p>{place.localCharacteristics.map((reason) => food('field.' + reason)).join(' · ')}</p>
              </div>}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Stat tone="leaf" icon="⭐" label={t('signature')} value={signature ?? t('noInfo')} muted={!signature} />
                <Stat tone="sun" icon="💰" label={t('price')} value={price ?? t('noInfo')} muted={!price} />
                <Stat tone="sky" icon="🕒" label={t('hoursToday')} value={hours ?? t('noInfo')} muted={!hours} />
                <Stat tone="berry" icon="💬" label={t('rating')} value={<RatingValue place={place} />} muted={place.ratingAvg == null} />
              </div>

              {menu && menu.length > 0 && (
                <div className="mt-2.5 rounded-2xl border border-line/80 bg-card/85 px-3 py-2.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                      <UtensilsCrossed className="size-3.5 text-(--dish)" />
                      {t('menu')}
                    </span>
                    <span className="rounded-pill bg-cream px-2 py-0.5 text-[11px] font-semibold text-muted">
                      {menu.length}
                    </span>
                  </div>
                  <ul className="max-h-36 divide-y divide-line/60 overflow-y-auto text-xs">
                    {menu.map((item) => (
                      <li key={item.name} className="flex items-center justify-between gap-2 py-1.5 first:pt-0.5 last:pb-0.5">
                        <span className="min-w-0 truncate font-semibold text-ink">
                          {item.isSignature && '⭐ '}
                          {item.name}
                        </span>
                        <span className="shrink-0 font-bold text-(--dish)">
                          {item.priceVnd != null ? formatVnd(item.priceVnd) : t('noInfo')}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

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
