'use client';

import { ChevronRight, MapPin, Navigation } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Drawer } from 'vaul';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { DistanceLine, formatPrice, PlaceThumb, RatingValue, Stat } from '@/components/place/place-bits';
import { googleMapsDirectionsUrl } from '@/lib/directions';
import { cn } from '@/lib/utils';
import { dishVars, getDish } from './dish-icons';

interface Props {
  place: PlaceSummary | null;
  onClose: () => void;
  userLocation: GeoPoint | null;
  onLocate: () => void;
  locale: 'vi' | 'en';
}

/** Thẻ quán vuốt từ dưới lên (vaul) – ảnh quán, khoảng cách, giá, đánh giá, Check-in / Chỉ đường / Chi tiết */
export function PlaceSheet({ place, onClose, userLocation, onLocate, locale }: Props) {
  const t = useTranslations('place');
  const dish = getDish(place?.iconKey ?? place?.dishType);
  const isDemo = place?.id.startsWith('demo-');
  const price = place ? formatPrice(place) : null;

  return (
    <Drawer.Root open={!!place} onOpenChange={(open) => !open && onClose()} modal={false}>
      <Drawer.Portal>
        <Drawer.Content
          aria-describedby={undefined}
          className="glass-strong fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg rounded-t-[28px] pb-[calc(88px+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-10px_rgb(91_60_20/0.35)] outline-none"
        >
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-line" />
          {place && (
            <div className="px-5 pt-4" style={dishVars(dish)}>
              <Link href={`/places/${place.id}`} className="flex gap-4" aria-label={t('detail')}>
                <div className="grid size-22 shrink-0 place-items-center overflow-hidden rounded-card bg-(--dish-soft) ring-4 ring-white">
                  <PlaceThumb place={place} dish={dish} className="size-16" emojiClassName="text-5xl" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-pill bg-(--dish) px-2.5 py-0.5 text-xs font-bold text-white">{dish[locale]}</span>
                    {isDemo && <span className="rounded-pill bg-sun/30 px-2.5 py-0.5 text-xs font-bold text-ink">Demo</span>}
                  </div>
                  <Drawer.Title className="mt-1.5 flex items-center gap-1 text-xl font-extrabold">
                    <span className="truncate">{place.name}</span>
                    <ChevronRight className="size-5 shrink-0 text-muted" />
                  </Drawer.Title>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted">
                    <MapPin className="size-3.5 shrink-0" />
                    <span className="truncate">{place.address}</span>
                  </p>
                </div>
              </Link>

              <DistanceLine place={place} userLocation={userLocation} onLocate={onLocate} className="mt-3" />

              <div className="mt-3 grid grid-cols-2 gap-3">
                <Stat tone="sun" icon="💰" label={t('price')} value={price ?? t('noInfo')} muted={!price} />
                <Stat tone="berry" icon="💬" label={t('rating')} value={<RatingValue place={place} />} muted={place.ratingAvg == null} />
              </div>

              <div className="mt-5 flex gap-3">
                <a
                  href={googleMapsDirectionsUrl(place.location)}
                  target="_blank"
                  rel="noreferrer"
                  className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 flex-1 px-3')}
                >
                  <Navigation />
                  {t('directions')}
                </a>
                <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-w-0 flex-1 px-3')}>
                  📸 {t('checkin')}
                </Link>
              </div>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
