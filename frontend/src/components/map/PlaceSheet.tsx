'use client';

import { Info, MapPin, Navigation, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Drawer } from 'vaul';
import type { PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { googleMapsDirectionsUrl } from '@/lib/directions';
import { cn, formatVnd } from '@/lib/utils';
import { dishVars, getDish } from './dish-icons';

interface Props {
  place: PlaceSummary | null;
  onClose: () => void;
  locale: 'vi' | 'en';
}

/** Thẻ quán vuốt từ dưới lên (vaul) – cảm giác như app điện thoại */
export function PlaceSheet({ place, onClose, locale }: Props) {
  const t = useTranslations('place');
  const dish = getDish(place?.iconKey ?? place?.dishType);
  const isDemo = place?.id.startsWith('demo-');
  const price =
    place?.priceMinVnd != null
      ? `${formatVnd(place.priceMinVnd)}${place.priceMaxVnd != null ? ` – ${formatVnd(place.priceMaxVnd)}` : ''}`
      : null;

  return (
    <Drawer.Root open={!!place} onOpenChange={(open) => !open && onClose()} modal={false}>
      <Drawer.Portal>
        <Drawer.Content
          aria-describedby={undefined}
          className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg rounded-t-[28px] glass-strong pb-[calc(88px+env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-10px_rgb(91_60_20/0.35)] outline-none"
        >
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-line" />
          {place && (
            <div className="px-5 pt-4" style={dishVars(dish)}>
              <div className="flex gap-4">
                <div className="grid size-20 shrink-0 place-items-center rounded-card bg-(--dish-soft) text-5xl ring-4 ring-white">
                  <DishArt src={dish.icon} emoji={dish.emoji} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="rounded-pill bg-(--dish) px-2.5 py-0.5 text-xs font-bold text-white">{dish[locale]}</span>
                    {isDemo && <span className="rounded-pill bg-sun/30 px-2.5 py-0.5 text-xs font-bold text-ink">Demo</span>}
                  </div>
                  <Drawer.Title className="mt-1.5 truncate text-xl font-extrabold">{place.name}</Drawer.Title>
                  <p className="mt-0.5 flex items-center gap-1 truncate text-sm text-muted">
                    <MapPin className="size-3.5 shrink-0" />
                    {place.address}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <Stat tone="sun" icon="💰" label={t('price')} value={price ?? t('noInfo')} muted={!price} />
                <Stat
                  tone="berry"
                  icon="💬"
                  label={t('rating')}
                  value={
                    place.ratingAvg != null ? (
                      <span className="flex items-center gap-1">
                        <Star className="size-4 fill-sun text-sun" />
                        {place.ratingAvg.toFixed(1)}
                      </span>
                    ) : (
                      t('noRating')
                    )
                  }
                  muted={place.ratingAvg == null}
                />
              </div>

              <div className="mt-5 flex gap-3">
                <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ size: 'lg' }), 'flex-1')}>
                  📸 {t('checkin')}
                </Link>
                <a
                  href={googleMapsDirectionsUrl(place.location)}
                  target="_blank"
                  rel="noreferrer"
                  className={buttonVariants({ variant: 'secondary', size: 'icon' })}
                  aria-label={t('directions')}
                >
                  <Navigation />
                </a>
                <Link href={`/places/${place.id}`} className={buttonVariants({ variant: 'outline', size: 'icon' })} aria-label={t('detail')}>
                  <Info />
                </Link>
              </div>
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

const STAT_TONES = {
  sun: 'bg-sun-soft',
  berry: 'bg-berry-soft',
  leaf: 'bg-leaf-soft',
  sky: 'bg-sky-soft',
} as const;

/** Ô thông tin có màu nền riêng theo loại (giá = vàng, đánh giá = hồng…) cho sinh động */
function Stat({ tone, icon, label, value, muted }: { tone: keyof typeof STAT_TONES; icon: string; label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className={cn('relative overflow-hidden rounded-2xl px-4 py-3', STAT_TONES[tone])}>
      <span aria-hidden className="absolute -right-1 -bottom-2 text-4xl opacity-25">
        {icon}
      </span>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</p>
      <div className={cn('relative mt-0.5 text-base font-bold', muted && 'text-sm font-medium text-muted')}>{value}</div>
    </div>
  );
}

/** Ảnh món isometric; chưa có file thì hiện emoji */
function DishArt({ src, emoji }: { src: string; emoji: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className="size-16 object-contain"
      onError={(e) => {
        const span = document.createElement('span');
        span.textContent = emoji;
        e.currentTarget.replaceWith(span);
      }}
    />
  );
}
