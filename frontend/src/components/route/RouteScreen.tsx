'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Bike, Car, ChevronDown, Footprints, Info, LoaderCircle, LocateFixed, Navigation, RotateCcw } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { GeoPoint, PlaceSummary, RouteResponse, TravelMode } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { dishVars, getDish } from '@/components/map/dish-icons';
import { fetchPlace } from '@/lib/api/places';
import { fetchRoute } from '@/lib/api/routing';
import { DEMO_PLACES } from '@/lib/demo-places';
import { googleMapsDirectionsUrl } from '@/lib/directions';
import { formatDistance } from '@/lib/geo';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn } from '@/lib/utils';
import { NavigationScreen } from './NavigationScreen';
import { RouteMap } from './RouteMap';

const MODES: { mode: TravelMode; Icon: typeof Bike }[] = [
  { mode: 'motorbike', Icon: Bike },
  { mode: 'car', Icon: Car },
  { mode: 'walk', Icon: Footprints },
];

type Status = 'locating' | 'routing' | 'ready' | 'denied' | 'noLocation' | 'noRoute' | 'error';

/**
 * Xem lộ trình (ảnh mẫu màn 3): vị trí của bạn → quán, chọn xe máy / ô tô / đi bộ, vẽ đường, km + phút.
 * "Bắt đầu đi" chuyển sang dẫn đường từng bước ngay trong web (`NavigationScreen`).
 * Chưa có đường (chưa cho quyền vị trí / lỗi) → nút chính mở Google Maps làm dự phòng.
 * Vị trí chỉ gửi tới backend để tính đường, backend không lưu (RULE-03).
 */
export function RouteScreen({ placeId }: { placeId: string }) {
  const t = useTranslations('route');
  const locale = useLocale() as 'vi' | 'en';
  const [place, setPlace] = useState<PlaceSummary | null | undefined>(undefined);
  const [from, setFrom] = useState<GeoPoint | null>(null);
  const [mode, setMode] = useState<TravelMode>('motorbike');
  const [route, setRoute] = useState<RouteResponse | null>(null);
  const [status, setStatus] = useState<Status>('locating');
  const [showSteps, setShowSteps] = useState(false);
  const [navigating, setNavigating] = useState(false);

  useEffect(() => {
    if (placeId.startsWith('demo-')) setPlace(DEMO_PLACES.find((p) => p.id === placeId) ?? null);
    else fetchPlace(placeId).then(setPlace).catch(() => setPlace(null));
  }, [placeId]);

  const locate = useCallback(async () => {
    setStatus('locating');
    try {
      const pos = await getCurrentPosition();
      setFrom({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      setStatus((e as GeolocationPositionError)?.code === 1 ? 'denied' : 'noLocation');
    }
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  useEffect(() => {
    if (!from || !place) return;
    let cancelled = false;
    setStatus('routing');
    fetchRoute({ from, to: place.location, mode, locale })
      .then((r) => {
        if (cancelled) return;
        setRoute(r);
        setStatus('ready');
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setRoute(null);
        setStatus(e.message.includes('422') ? 'noRoute' : 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [from, place, mode, locale]);

  if (place === undefined) return <div className="h-dvh animate-pulse bg-cream" />;
  if (place === null) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 px-8 text-center">
        <p className="text-lg font-bold">{t('notFound')}</p>
        <Link href="/" className={buttonVariants({ variant: 'outline' })}>
          {t('backToMap')}
        </Link>
      </div>
    );
  }

  const dish = getDish(place.iconKey ?? place.dishType);
  const minutes = route ? Math.max(1, Math.round(route.durationSeconds / 60)) : null;
  const busy = status === 'locating' || status === 'routing';
  const canNavigate = status === 'ready' && route != null && from != null;

  if (navigating && canNavigate) {
    return (
      <div style={dishVars(dish)}>
        <NavigationScreen place={place} dish={dish} mode={mode} locale={locale} initialRoute={route} initialFrom={from} onExit={() => setNavigating(false)} />
      </div>
    );
  }

  return (
    <div className="relative h-dvh overflow-hidden" style={dishVars(dish)}>
      <RouteMap from={from} to={place.location} dish={dish} geometry={route?.geometry ?? null} />

      {/* Thẻ trên: điểm đi → điểm đến + chọn phương tiện */}
      <motion.div
        initial={{ y: -30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 24 }}
        className="glass-strong absolute inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-10 rounded-[24px] p-3 shadow-float"
      >
        <div className="flex items-center gap-2">
          <Link href={`/places/${place.id}`} className="grid size-10 shrink-0 place-items-center rounded-full bg-cream" aria-label={t('back')}>
            <ArrowLeft className="size-5" />
          </Link>
          <div className="min-w-0 flex-1 rounded-2xl bg-white/70 px-3 py-2">
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span className="size-2.5 shrink-0 rounded-full bg-sky ring-4 ring-sky-soft" />
              <span className="truncate">{t('yourLocation')}</span>
            </p>
            <div className="my-1 ml-[4px] h-3 border-l-2 border-dotted border-muted/50" />
            <p className="flex items-center gap-2 text-sm font-semibold">
              <span className="text-xs leading-none">{dish.emoji}</span>
              <span className="truncate">{place.name}</span>
            </p>
          </div>
        </div>
        <div role="tablist" aria-label={t('mode')} className="mt-3 grid grid-cols-3 gap-2">
          {MODES.map(({ mode: m, Icon }) => {
            const active = m === mode;
            return (
              <button
                key={m}
                role="tab"
                aria-selected={active}
                onClick={() => setMode(m)}
                className={cn(
                  'flex h-10 items-center justify-center gap-1.5 rounded-pill text-sm font-bold transition-colors',
                  active ? 'bg-sky text-white shadow-pop' : 'bg-white/70 text-muted',
                )}
              >
                <Icon className="size-4" />
                {t(`modes.${m}`)}
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Thẻ dưới: kết quả */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 240, damping: 24, delay: 0.05 }}
        className="glass-strong absolute inset-x-0 bottom-0 z-10 rounded-t-[28px] px-5 pt-3 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-10px_rgb(91_60_20/0.35)]"
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line" />

        {busy && (
          <p className="flex items-center gap-2 py-3 text-sm font-semibold text-muted" role="status">
            <LoaderCircle className="size-5 animate-spin text-sky" />
            {t(status === 'locating' ? 'locating' : 'routing')}
          </p>
        )}

        {status === 'ready' && route && minutes != null && (
          <div>
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-3xl font-extrabold text-primary">{formatDistance(route.distanceMeters)}</span>
              <span className="text-base font-bold">· {t('minutes', { minutes })}</span>
              <span className="text-sm text-muted">· {t('fastest')}</span>
            </p>
            <button onClick={() => setShowSteps((s) => !s)} className="mt-1 flex items-center gap-1 text-sm font-semibold text-sky" aria-expanded={showSteps}>
              {t('steps', { count: route.steps.length })}
              <ChevronDown className={cn('size-4 transition-transform', showSteps && 'rotate-180')} />
            </button>
            <AnimatePresence initial={false}>
              {showSteps && (
                <motion.ol
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mt-2 max-h-40 space-y-1.5 overflow-y-auto overflow-x-hidden text-sm"
                >
                  {route.steps.map((s, i) => (
                    <li key={i} className="flex gap-2 rounded-xl bg-white/70 px-3 py-2">
                      <span className="font-bold text-sky">{i + 1}.</span>
                      <span className="flex-1">{s.instruction}</span>
                      {s.distanceMeters > 0 && <span className="text-muted">{formatDistance(s.distanceMeters)}</span>}
                    </li>
                  ))}
                </motion.ol>
              )}
            </AnimatePresence>
          </div>
        )}

        {(status === 'denied' || status === 'noLocation') && (
          <div className="py-1">
            <p className="text-sm font-medium">{t(status === 'denied' ? 'denied' : 'noLocation')}</p>
            <Button variant="secondary" size="sm" className="mt-2" onClick={locate}>
              <LocateFixed />
              {t('retryLocation')}
            </Button>
          </div>
        )}

        {(status === 'noRoute' || status === 'error') && (
          <div className="py-1">
            <p className="text-sm font-medium">{t(status === 'noRoute' ? 'noRoute' : 'error')}</p>
            {status === 'error' && (
              <Button variant="soft" size="sm" className="mt-2" onClick={() => setFrom((f) => (f ? { ...f } : f))}>
                <RotateCcw />
                {t('retry')}
              </Button>
            )}
          </div>
        )}

        <div className="mt-4 flex gap-3">
          {canNavigate ? (
            <Button size="lg" className="min-w-0 flex-[2] px-3" onClick={() => setNavigating(true)}>
              <Navigation />
              {t('start')}
            </Button>
          ) : (
            // Chưa có đường → vẫn cho đi bằng Google Maps
            <a
              href={googleMapsDirectionsUrl(place.location, mode, from)}
              target="_blank"
              rel="noreferrer"
              aria-disabled={busy}
              className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 flex-[2] px-3', busy && 'pointer-events-none opacity-50')}
            >
              <Navigation />
              {t('startGoogle')}
            </a>
          )}
          <Link href={`/places/${place.id}`} className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'min-w-0 flex-1 px-3')}>
            <Info />
            {t('detail')}
          </Link>
        </div>
        {canNavigate && (
          <a
            href={googleMapsDirectionsUrl(place.location, mode, from)}
            target="_blank"
            rel="noreferrer"
            className="mt-3 block text-center text-xs font-semibold text-sky underline-offset-2 hover:underline"
          >
            {t('openGoogle')}
          </a>
        )}
      </motion.div>
    </div>
  );
}
