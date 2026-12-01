'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, MapPin, MessageSquareHeart, Navigation, UtensilsCrossed } from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import type { GeoPoint, PlaceDetail, PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { dishVars, getDish } from '@/components/map/dish-icons';
import { fetchPlace } from '@/lib/api/places';
import { DEMO_PLACES } from '@/lib/demo-places';
import { googleMapsDirectionsUrl } from '@/lib/directions';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn, formatVnd } from '@/lib/utils';
import { DistanceLine, formatPrice, PlaceThumb, RatingValue, Stat } from './place-bits';

type Place = PlaceSummary & Partial<Pick<PlaceDetail, 'description' | 'openingHours' | 'menu' | 'photos'>>;

/**
 * Trang chi tiết quán (FR-05): ảnh, tên, địa chỉ, khoảng cách, giá, đánh giá, giờ mở cửa, món đặc trưng,
 * cảm nhận đã duyệt; thanh hành động Chỉ đường / Check-in. Thiếu dữ liệu → "Chưa có thông tin", không tự bịa.
 */
export function PlaceDetailScreen({ placeId }: { placeId: string }) {
  const t = useTranslations('place');
  const locale = useLocale() as 'vi' | 'en';
  const [place, setPlace] = useState<Place | null | undefined>(undefined); // undefined = đang tải
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);

  useEffect(() => {
    if (placeId.startsWith('demo-')) setPlace(DEMO_PLACES.find((p) => p.id === placeId) ?? null);
    else fetchPlace(placeId).then((p) => setPlace(p as Place)).catch(() => setPlace(null));
  }, [placeId]);

  async function locate() {
    try {
      const pos = await getCurrentPosition();
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      /* từ chối quyền → giữ nút "Xem khoảng cách" */
    }
  }

  if (place === undefined) return <div className="min-h-dvh animate-pulse bg-cream" />;

  if (place === null) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
        <Illustration name="oops" className="size-32" emojiClassName="text-7xl" />
        <p className="text-lg font-bold">{t('notFound')}</p>
        <Link href="/" className={buttonVariants({ variant: 'outline' })}>
          {t('backToMap')}
        </Link>
      </div>
    );
  }

  const dish = getDish(place.iconKey ?? place.dishType);
  const price = formatPrice(place);
  const isDemo = place.id.startsWith('demo-');
  const hours = place.openingHours ? Object.entries(place.openingHours) : [];

  return (
    <div className="min-h-dvh bg-cream pb-[calc(96px+env(safe-area-inset-bottom))]" style={dishVars(dish)}>
      {/* Ảnh bìa: ảnh thật nếu có, không thì nền màu món + icon món lớn */}
      <div className="relative h-64 overflow-hidden bg-linear-to-br from-(--dish-soft) to-white">
        <div aria-hidden className="absolute -top-10 -right-10 size-56 rounded-full bg-(--dish) opacity-15 blur-2xl" />
        <motion.div
          className="absolute inset-0 grid place-items-center"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18 }}
        >
          <PlaceThumb place={place} dish={dish} className={place.coverPhoto ? 'absolute inset-0' : 'size-40'} emojiClassName="text-9xl" />
        </motion.div>
        <Link
          href="/"
          className="glass absolute top-[max(16px,env(safe-area-inset-top))] left-4 grid size-11 place-items-center rounded-full shadow-float"
          aria-label={t('backToMap')}
        >
          <ArrowLeft className="size-5" />
        </Link>
      </div>

      <motion.section
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24, delay: 0.05 }}
        className="glass-strong relative mx-4 -mt-10 rounded-[28px] p-5 shadow-float"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-pill bg-(--dish) px-2.5 py-0.5 text-xs font-bold text-white">{dish[locale]}</span>
          {place.district && <span className="rounded-pill bg-sky-soft px-2.5 py-0.5 text-xs font-bold text-sky">{place.district}</span>}
          {isDemo && <span className="rounded-pill bg-sun/30 px-2.5 py-0.5 text-xs font-bold text-ink">Demo</span>}
        </div>
        <h1 className="mt-2 text-2xl leading-tight font-extrabold">{place.name}</h1>
        <p className="mt-1 flex items-start gap-1 text-sm text-muted">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          {place.address}
        </p>
        <DistanceLine place={place} userLocation={userLocation} onLocate={locate} className="mt-3" />
        {place.description && <p className="mt-3 text-sm leading-relaxed">{place.description}</p>}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Stat tone="sun" icon="💰" label={t('price')} value={price ?? t('noInfo')} muted={!price} />
          <Stat tone="berry" icon="💬" label={t('rating')} value={<RatingValue place={place} />} muted={place.ratingAvg == null} />
        </div>
      </motion.section>

      <Section icon={<Clock className="size-4" />} title={t('openingHours')} tone="bg-leaf-soft text-leaf-deep">
        {hours.length ? (
          <ul className="space-y-1 text-sm">
            {hours.map(([day, value]) => (
              <li key={day} className="flex justify-between">
                <span className="text-muted">{day}</span>
                <span className="font-semibold">{value}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{t('noInfo')}</Empty>
        )}
      </Section>

      <Section icon={<UtensilsCrossed className="size-4" />} title={t('signature')} tone="bg-sun-soft text-(--dish)">
        {place.menu?.length ? (
          <ul className="divide-y divide-line text-sm">
            {place.menu.map((m) => (
              <li key={m.name} className="flex justify-between py-2">
                <span className="font-semibold">
                  {m.isSignature && '⭐ '}
                  {m.name}
                </span>
                <span className="text-muted">{m.priceVnd != null ? formatVnd(m.priceVnd) : '—'}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{t('noInfo')}</Empty>
        )}
      </Section>

      <Section icon={<MessageSquareHeart className="size-4" />} title={t('reviews')} tone="bg-berry-soft text-berry">
        {/* FR-11: chỉ hiện cảm nhận đã được admin duyệt – sẽ nối API feedback */}
        <Empty>{t('noReviews')}</Empty>
      </Section>

      {/* Thanh hành động cố định dưới đáy */}
      <div className="glass-strong fixed inset-x-0 bottom-0 z-40 flex gap-3 rounded-t-[24px] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-12px_rgb(91_60_20/0.3)]">
        <a href={googleMapsDirectionsUrl(place.location)} target="_blank" rel="noreferrer" className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 flex-1 px-3')}>
          <Navigation />
          {t('directions')}
        </a>
        <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-w-0 flex-1 px-3')}>
          📸 {t('checkin')}
        </Link>
      </div>
    </div>
  );
}

function Section({ icon, title, tone, children }: { icon: React.ReactNode; title: string; tone: string; children: React.ReactNode }) {
  return (
    <section className="mx-4 mt-4 rounded-[24px] bg-card p-5 shadow-float">
      <h2 className="flex items-center gap-2 text-base font-extrabold">
        <span className={cn('grid size-8 place-items-center rounded-full', tone)}>{icon}</span>
        {title}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-cream px-4 py-3 text-sm text-muted">{children}</p>;
}
