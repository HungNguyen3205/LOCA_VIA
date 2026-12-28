'use client';

import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, Clock, ExternalLink, MapPin, MessageSquareHeart, Navigation, RotateCcw, Star, UtensilsCrossed, Wallet } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import type { GeoPoint, PlaceDetail, PublicFeedback } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { dishVars, getDish } from '@/components/map/dish-icons';
import { ApiError } from '@/lib/api/client';
import { fetchPlace, fetchPlaceFeedback } from '@/lib/api/places';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn, formatVnd } from '@/lib/utils';
import { DistanceLine, formatPrice, IllustrationNote, PlaceThumb, RatingValue, todayHours, todayKey } from './place-bits';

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
  const reduce = useReducedMotion();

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

  if (place === undefined) return <div className="min-h-dvh animate-pulse bg-ivory" aria-busy="true" />;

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

  const hoursToday = todayHours(place.openingHours);

  return (
    <div className="min-h-dvh bg-ivory pb-[calc(104px+env(safe-area-inset-bottom))]" style={dishVars(dish)}>
      <div className="mx-auto max-w-3xl lg:px-6 lg:pt-6">
        {/* Ảnh đầu trang: ảnh thật phủ kín (không méo); không có → hình minh họa loại món + nhãn "Hình minh họa" */}
        <div className="relative h-56 overflow-hidden bg-linear-to-br from-(--dish-soft) to-ivory sm:h-72 lg:rounded-[28px]">
          {place.coverPhoto ? (
            <PlaceThumb place={place} dish={dish} className="absolute inset-0" emojiClassName="text-9xl" />
          ) : (
            <motion.div
              className="absolute inset-0 grid place-items-center"
              initial={reduce ? false : { scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.3, ease: 'easeOut' }}
            >
              <span aria-hidden className="absolute -top-10 -right-10 size-56 rounded-full bg-(--dish) opacity-10" />
              <PlaceThumb place={place} dish={dish} className="size-32 sm:size-40" emojiClassName="text-8xl" />
            </motion.div>
          )}
          <IllustrationNote place={place} className="absolute right-4 bottom-4 text-[11px]" />
          <Link
            href="/"
            className="absolute top-[max(14px,env(safe-area-inset-top))] left-4 grid size-11 place-items-center rounded-full bg-card/95 text-ink shadow-float transition-transform active:scale-95 lg:top-4"
            aria-label={t('backToMap')}
            title={t('backToMap')}
          >
            <ArrowLeft className="size-5" />
          </Link>
        </div>

        {/* Tên, địa chỉ, thông tin chính */}
        <section className="relative mx-3 -mt-8 rounded-[24px] border border-line/80 bg-card p-4 shadow-float min-[380px]:mx-4 min-[380px]:p-5 lg:mx-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-pill bg-(--dish) px-2.5 py-0.5 text-xs font-bold text-white">{dish[locale]}</span>
            {place.isLocal && (
              <span className="rounded-pill border border-primary/40 bg-primary-soft px-2.5 py-0.5 text-xs font-extrabold text-primary">
                #Local
              </span>
            )}
            {place.district && <span className="rounded-pill bg-ink/5 px-2.5 py-0.5 text-xs font-bold text-ink">{place.district}</span>}
            {place.verifiedAt && (
              <span className="inline-flex items-center gap-1 rounded-pill bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky">
                <BadgeCheck className="size-3.5" />
                {t('verified')}
              </span>
            )}
            {place.isDemo && <span className="rounded-pill bg-sun px-2.5 py-0.5 text-xs font-bold text-ink">{t('demo')}</span>}
          </div>
          <h1 className="mt-2 text-2xl leading-tight font-extrabold text-balance sm:text-[28px]">{name}</h1>
          <p className="mt-1.5 flex items-start gap-1.5 text-sm text-muted">
            <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
            {place.address}
          </p>
          <DistanceLine place={place} userLocation={userLocation} onLocate={locate} className="mt-1.5" />
          {place.description && <p className="mt-3 text-[15px] leading-relaxed">{place.description}</p>}

          <dl className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line/80 bg-line/80 sm:grid-cols-4">
            <Fact icon={<UtensilsCrossed className="size-4" />} label={t('signature')} value={(locale === 'en' ? null : place.signatureDish) || dish[locale]} />
            <Fact icon={<Wallet className="size-4" />} label={t('price')} value={price} empty={t('noInfo')} />
            <Fact icon={<Clock className="size-4" />} label={t('hoursToday')} value={hoursToday} empty={t('noInfo')} />
            <Fact icon={<Star className="size-4" />} label={t('rating')} value={place.ratingAvg != null ? <RatingValue place={place} /> : null} empty={t('noRating')} />
          </dl>
          {place.priceSource && <SourceLink href={place.priceSource} label={t('priceSource')} />}
        </section>

        <Section icon={<Clock className="size-4" />} title={t('openingHours')}>
          {place.openingHours && Object.keys(place.openingHours).length ? (
            <>
              <ul className="space-y-0.5 text-sm">
                {DAYS.map((d) => (
                  <li key={d} className={cn('flex justify-between gap-3 rounded-lg px-2.5 py-1.5', d === today && 'bg-primary-soft font-bold')}>
                    <span className={d === today ? 'text-ink' : 'text-muted'}>{t(`days.${d}`)}</span>
                    <span className="font-semibold">{place.openingHours?.[d]?.replace('-', ' – ') ?? <span className="font-normal text-muted">{t('noInfo')}</span>}</span>
                  </li>
                ))}
              </ul>
              {place.hoursSource && <SourceLink href={place.hoursSource} label={t('hoursSource')} />}
            </>
          ) : (
            <Empty>{t('noInfo')}</Empty>
          )}
        </Section>

        <Section icon={<UtensilsCrossed className="size-4" />} title={t('menu')} count={place.menu?.length || undefined}>
          {place.menu?.length ? (
            (() => {
              const mainItems = place.menu.filter((m) => m.itemType !== 'side');
              const sideItems = place.menu.filter((m) => m.itemType === 'side');
              return (
                <div className="space-y-4">
                  {mainItems.length > 0 && (
                    <ul className="divide-y divide-line/70 text-sm">
                      {mainItems.map((m, idx) => (
                        <li key={`${m.name}-${idx}`} className="flex justify-between gap-3 py-2.5">
                          <span className="font-semibold">
                            {m.isSignature && <span aria-label={t('signature')}>⭐ </span>}
                            {m.name}
                          </span>
                          <span className="shrink-0 font-semibold">{m.priceVnd != null ? formatVnd(m.priceVnd) : <span className="font-normal text-muted">{t('noInfo')}</span>}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {sideItems.length > 0 && (
                    <div>
                      <p className="mb-1 text-xs font-bold uppercase tracking-wide text-muted">Gọi thêm / Ăn kèm</p>
                      <ul className="divide-y divide-line/50 text-sm">
                        {sideItems.map((m, idx) => (
                          <li key={`${m.name}-${idx}`} className="flex justify-between gap-3 py-2 text-muted">
                            <span>{m.name}</span>
                            <span className="shrink-0 font-semibold text-ink/80">{m.priceVnd != null ? formatVnd(m.priceVnd) : <span className="font-normal text-muted">{t('noInfo')}</span>}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <Empty>{t('noInfo')}</Empty>
          )}
        </Section>

        <Section icon={<MessageSquareHeart className="size-4" />} title={t('reviews')} count={reviews?.length || undefined}>
          {/* FR-11 / RULE-04: API chỉ trả cảm nhận đã được admin duyệt */}
          {reviews === null ? (
            <Empty>{t('reviewsError')}</Empty>
          ) : reviews.length ? (
            <ul className="space-y-2">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-2xl border border-line/70 px-4 py-3">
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

        <Section icon={<BadgeCheck className="size-4" />} title={t('verification')}>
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
      </div>

      {/* Thanh hành động cố định dưới đáy: Chỉ đường là hành động chính */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line/80 bg-card/95 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] shadow-[0_-10px_30px_-16px_rgb(60_40_20/0.3)] backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl gap-2 px-3 min-[380px]:gap-3 min-[380px]:px-4 lg:px-6">
          <Link href={`/places/${place.id}/route`} className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 flex-[1.4] px-3')}>
            <Navigation />
            <span className="truncate">{t('directions')}</span>
          </Link>
          <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-w-0 flex-1 px-3')}>
            <span aria-hidden>📸</span>
            <span className="truncate">{t('checkin')}</span>
          </Link>
        </div>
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

function Section({ icon, title, count, children }: { icon: React.ReactNode; title: string; count?: number; children: React.ReactNode }) {
  return (
    <section className="mx-3 mt-3 rounded-[24px] border border-line/80 bg-card p-4 min-[380px]:mx-4 min-[380px]:p-5 lg:mx-0">
      <h2 className="flex items-center gap-2 text-base font-extrabold">
        <span aria-hidden className="grid size-8 place-items-center rounded-full bg-primary-soft text-primary">
          {icon}
        </span>
        {title}
        {count != null && <span className="text-sm font-semibold text-muted">({count})</span>}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Fact({ icon, label, value, empty }: { icon: React.ReactNode; label: string; value: React.ReactNode | null; empty?: string }) {
  return (
    <div className="min-w-0 bg-card px-3 py-2.5">
      <dt className="flex items-center gap-1 text-[11px] font-semibold text-muted">
        <span aria-hidden>{icon}</span>
        {label}
      </dt>
      <dd className={cn('mt-0.5 text-sm leading-snug font-bold', value == null && 'font-medium text-muted')}>{value ?? empty}</dd>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl bg-ivory px-4 py-3 text-sm text-muted">{children}</p>;
}
