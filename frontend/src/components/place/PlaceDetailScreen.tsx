'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Clock, ExternalLink, MapPin, MessageSquareHeart, Navigation, RotateCcw, Star, UtensilsCrossed } from 'lucide-react';
import { motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import type { GeoPoint, PlaceDetail, PublicFeedback } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { dishVars, getDish } from '@/components/map/dish-icons';
import { ApiError } from '@/lib/api/client';
import { fetchPlace, fetchPlaceFeedback } from '@/lib/api/places';
import { canRouteTo } from '@/lib/place-directory';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn, formatVnd } from '@/lib/utils';
import { DistanceLine, formatPrice, IllustrationNote, PlaceThumb, RatingValue, Stat, todayKey } from './place-bits';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/**
 * Trang chi tiết quán (FR-05): ảnh thật (hoặc hình minh họa có ghi chú), tên, địa chỉ, khoảng cách đường chim bay,
 * giá, đánh giá đã duyệt, giờ mở cửa, món, cảm nhận đã duyệt, nguồn kiểm chứng.
 * Thiếu dữ liệu → "Chưa có thông tin", không tự tạo.
 */
export function PlaceDetailScreen({ placeId }: { placeId: string }) {
  const t = useTranslations('place');
  const locale = useLocale() as 'vi' | 'en';
  // undefined = đang tải; 'missing' = không có / chưa duyệt; 'error' = lỗi mạng/máy chủ
  const [place, setPlace] = useState<PlaceDetail | 'missing' | 'error' | undefined>(undefined);
  const [reviews, setReviews] = useState<PublicFeedback[] | null>(null);
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);

  const load = useCallback(() => {
    setPlace(undefined);
    fetchPlace(placeId)
      .then(setPlace)
      .catch((e) => setPlace(e instanceof ApiError && e.status === 404 ? 'missing' : 'error'));
    fetchPlaceFeedback(placeId)
      .then(setReviews)
      .catch(() => setReviews(null));
  }, [placeId]);

  useEffect(load, [load]);

  async function locate() {
    try {
      const pos = await getCurrentPosition();
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      /* từ chối quyền → giữ nút "Xem khoảng cách" */
    }
  }

  if (place === undefined) return <div className="min-h-dvh animate-pulse bg-cream" aria-busy="true" />;

  if (place === 'missing' || place === 'error') {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
        <Illustration name="oops" className="size-32" emojiClassName="text-7xl" />
        <p className="text-lg font-bold">{t(place === 'missing' ? 'notFound' : 'loadError')}</p>
        <div className="flex gap-2">
          {place === 'error' && (
            <Button variant="soft" onClick={load}>
              <RotateCcw />
              {t('retry')}
            </Button>
          )}
          <Link href="/" className={buttonVariants({ variant: 'outline' })}>
            {t('backToMap')}
          </Link>
        </div>
      </div>
    );
  }

  const dish = getDish(place.iconKey ?? place.dishType);
  const price = formatPrice(place);
  const name = (locale === 'en' && place.nameEn) || place.name;
  const today = todayKey();

  return (
    <div className="min-h-dvh bg-cream pb-[calc(96px+env(safe-area-inset-bottom))]" style={dishVars(dish)}>
      {/* Ảnh bìa: ảnh thật nếu có; không thì hình minh họa loại món (có ghi chú, không phải ảnh quán) */}
      <div className="relative h-60 overflow-hidden bg-linear-to-br from-(--dish-soft) to-white">
        <div aria-hidden className="absolute -top-10 -right-10 size-56 rounded-full bg-(--dish) opacity-15 blur-2xl" />
        <motion.div
          className="absolute inset-0 grid place-items-center"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 200, damping: 18 }}
        >
          <PlaceThumb place={place} dish={dish} className={place.coverPhoto ? 'absolute inset-0' : 'size-36'} emojiClassName="text-9xl" />
        </motion.div>
        <IllustrationNote place={place} className="absolute right-4 bottom-14" />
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
        className="glass-strong relative mx-3 -mt-10 rounded-[28px] p-4 shadow-float min-[380px]:mx-4 min-[380px]:p-5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-pill bg-(--dish) px-2.5 py-0.5 text-xs font-bold text-white">{dish[locale]}</span>
          {place.district && <span className="rounded-pill bg-sky-soft px-2.5 py-0.5 text-xs font-bold text-sky">{place.district}</span>}
          {place.isDemo && <span className="rounded-pill bg-sun px-2.5 py-0.5 text-xs font-bold text-ink">{t('demo')}</span>}
        </div>
        <h1 className="mt-2 text-2xl leading-tight font-extrabold">{name}</h1>
        <p className="mt-1 flex items-start gap-1 text-sm text-muted">
          <MapPin className="mt-0.5 size-4 shrink-0" />
          {place.address}
        </p>
        <DistanceLine place={place} userLocation={userLocation} onLocate={locate} className="mt-2" />
        {place.description && <p className="mt-3 text-sm leading-relaxed">{place.description}</p>}

        <div className="mt-3 grid grid-cols-2 gap-2">
          <Stat tone="leaf" icon="⭐" label={t('signature')} value={(locale === 'en' ? null : place.signatureDish) || dish[locale]} />
          <Stat tone="sun" icon="💰" label={t('price')} value={price ?? t('noInfo')} muted={!price} />
        </div>
        <div className="mt-2">
          <Stat tone="berry" icon="💬" label={t('rating')} value={<RatingValue place={place} />} muted={place.ratingAvg == null} />
        </div>
        {place.priceSource && <SourceLink href={place.priceSource} label={t('priceSource')} />}
      </motion.section>

      <Section icon={<Clock className="size-4" />} title={t('openingHours')} tone="bg-leaf-soft text-leaf-deep">
        {place.openingHours && Object.keys(place.openingHours).length ? (
          <>
            <ul className="space-y-1 text-sm">
              {DAYS.map((d) => (
                <li key={d} className={cn('flex justify-between rounded-lg px-2 py-0.5', d === today && 'bg-leaf-soft font-bold')}>
                  <span className="text-muted">{t(`days.${d}`)}</span>
                  <span className="font-semibold">{place.openingHours?.[d]?.replace('-', ' – ') ?? t('noInfo')}</span>
                </li>
              ))}
            </ul>
            {place.hoursSource && <SourceLink href={place.hoursSource} label={t('hoursSource')} />}
          </>
        ) : (
          <Empty>{t('noInfo')}</Empty>
        )}
      </Section>

      <Section icon={<UtensilsCrossed className="size-4" />} title={t('menu')} tone="bg-sun-soft text-(--dish)">
        {place.menu?.length ? (
          <ul className="divide-y divide-line text-sm">
            {place.menu.map((m) => (
              <li key={m.name} className="flex justify-between gap-3 py-2">
                <span className="font-semibold">
                  {m.isSignature && '⭐ '}
                  {m.name}
                </span>
                <span className="shrink-0 text-muted">{m.priceVnd != null ? formatVnd(m.priceVnd) : t('noInfo')}</span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{t('noInfo')}</Empty>
        )}
      </Section>

      <Section icon={<MessageSquareHeart className="size-4" />} title={t('reviews')} tone="bg-berry-soft text-berry">
        {/* FR-11 / RULE-04: API chỉ trả cảm nhận đã được admin duyệt */}
        {reviews === null ? (
          <Empty>{t('reviewsError')}</Empty>
        ) : reviews.length ? (
          <ul className="space-y-2">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-2xl bg-cream px-4 py-3">
                <p className="flex items-center justify-between gap-2 text-sm font-bold">
                  <span className="truncate">{r.authorName}</span>
                  <span className="flex shrink-0 items-center gap-0.5 text-sun" aria-label={t('stars', { count: r.rating })}>
                    {Array.from({ length: r.rating }, (_, i) => (
                      <Star key={i} className="size-3.5 fill-sun" />
                    ))}
                  </span>
                </p>
                {r.text && <p className="mt-1 text-sm leading-relaxed">{r.text}</p>}
                <p className="mt-1 text-xs text-muted">{new Date(r.createdAt).toLocaleDateString(locale)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{t('noReviews')}</Empty>
        )}
      </Section>

      <Section icon={<BadgeCheck className="size-4" />} title={t('verification')} tone="bg-sky-soft text-sky">
        {place.verifiedAt ? (
          <p className="text-sm">{t('verifiedAt', { date: new Date(place.verifiedAt).toLocaleDateString(locale) })}</p>
        ) : (
          <Empty>{place.isDemo ? t('demoNotReal') : t('notVerified')}</Empty>
        )}
        {place.sources.length > 0 && (
          <ul className="mt-2 space-y-1">
            {place.sources.map((s) => (
              <li key={s}>
                <SourceLink href={s} label={hostOf(s)} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Thanh hành động cố định dưới đáy */}
      <div className="glass-strong fixed inset-x-0 bottom-0 z-40 flex gap-2 rounded-t-[24px] px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-12px_rgb(91_60_20/0.3)] min-[380px]:gap-3 min-[380px]:px-4">
        {canRouteTo(place) && <Link href={`/places/${place.id}/route`} className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 flex-1 px-3')}>
          <Navigation />
          <span className="truncate">{t('directions')}</span>
        </Link>}
        <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-w-0 flex-1 px-3')}>
          <span aria-hidden>📸</span>
          <span className="truncate">{t('checkin')}</span>
        </Link>
      </div>
    </div>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function SourceLink({ href, label }: { href: string; label: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-sky underline-offset-2 hover:underline">
      <ExternalLink className="size-3.5" />
      {label}
    </a>
  );
}

function Section({ icon, title, tone, children }: { icon: React.ReactNode; title: string; tone: string; children: React.ReactNode }) {
  return (
    <section className="mx-3 mt-3 rounded-[24px] bg-card p-4 shadow-float min-[380px]:mx-4 min-[380px]:p-5">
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
