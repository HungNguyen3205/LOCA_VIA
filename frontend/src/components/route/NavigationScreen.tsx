'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, LoaderCircle, LocateFixed, MapPinCheck, SatelliteDish, Volume2, VolumeX, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { GeoPoint, PlaceSummary, RouteResponse, TravelMode } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import type { Dish } from '@/components/map/dish-icons';
import { fetchRoute } from '@/lib/api/routing';
import { googleMapsDirectionsUrl } from '@/lib/directions';
import { formatDistance, haversineMeters } from '@/lib/geo';
import { canSpeak, loadMuted, saveMuted, speak, stopSpeaking, useWakeLock } from '@/lib/nav-device';
import {
  ANNOUNCE_METERS,
  classifyFix,
  OFF_ROUTE_METERS,
  SIM_SPEED,
  pointAlong,
  prepareRoute,
  progressOn,
  splitAt,
  type NavProgress,
} from '@/lib/navigation';
import { cn } from '@/lib/utils';
import { ManeuverIcon } from './maneuver-icon';
import { NavMap, type NavMapView } from './NavMap';

/** Không tính lại đường dày hơn mức này (tránh gọi máy chủ chỉ đường liên tục; backend còn giới hạn 20 lần/phút) */
const REROUTE_COOLDOWN_MS = 12_000;

/**
 * Dẫn đường từng bước ngay trong web (ảnh mẫu màn 4).
 * - Vị trí lấy bằng `watchPosition`, chỉ giữ trong bộ nhớ trình duyệt (RULE-03).
 *   Chỉ khi đi lệch đường mới gửi vị trí hiện tại qua backend để tính lại đường (như màn xem lộ trình).
 * - Giữ màn hình sáng (Wake Lock), đọc hướng dẫn bằng giọng nói của máy (tắt được).
 * - Giới hạn của web: khoá máy / chuyển app thì trình duyệt dừng GPS → có nút mở Google Maps dự phòng.
 * - Dev: thêm `?sim=1` vào URL để giả lập chạy dọc đường (không cần ra đường thật).
 */
export function NavigationScreen({
  place,
  dish,
  mode,
  locale,
  initialRoute,
  initialFrom,
  sharedMap,
  approximate,
  onExit,
}: {
  place: PlaceSummary;
  dish: Dish;
  mode: TravelMode;
  locale: 'vi' | 'en';
  initialRoute: RouteResponse;
  initialFrom: GeoPoint;
  sharedMap?: MapLibreMap;
  approximate?: boolean;
  onExit: () => void;
}) {
  const t = useTranslations('navigation');
  const routeText = useTranslations('route');
  const [prepared, setPrepared] = useState(() => prepareRoute(initialRoute));
  const [pos, setPos] = useState<GeoPoint>(initialFrom);
  const [prog, setProg] = useState<NavProgress>(() => progressOn(prepared, initialFrom));
  const [follow, setFollow] = useState(true);
  const [muted, setMuted] = useState(true);
  const [rerouting, setRerouting] = useState(false);
  const [notice, setNotice] = useState<'rerouteFailed' | 'gpsLost' | 'lowAccuracy' | null>(null);
  const [arrived, setArrived] = useState(false);

  useWakeLock(!arrived);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  // Giá trị cho các callback GPS (tránh tạo lại watchPosition mỗi lần render)
  const ref = useRef({ prepared, muted, arrived, rerouting, lastSeg: 0, offCount: 0, lastReroute: 0, spoken: -1 });
  ref.current.prepared = prepared;
  ref.current.muted = muted;
  ref.current.arrived = arrived;
  ref.current.rerouting = rerouting;

  const say = useCallback(
    (text: string | undefined) => {
      if (!ref.current.muted && text) speak(text, locale);
    },
    [locale],
  );

  useEffect(() => {
    const m = loadMuted();
    setMuted(m);
    ref.current.muted = m;
    // Câu đầu tiên: "Lái về phía nam…"
    const first = initialRoute.steps[0];
    if (!m) speak(first?.voice ?? first?.instruction ?? '', locale);
    return () => stopSpeaking();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const reroute = useCallback(
    async (from: GeoPoint) => {
      const r = ref.current;
      r.lastReroute = Date.now();
      r.rerouting = true;
      setRerouting(true);
      const controller = new AbortController();
      request.current = controller;
      try {
        const next = await fetchRoute({ from, to: place.location, mode, locale }, controller.signal);
        if (controller.signal.aborted) return;
        if (next.geometry.length < 2 || !next.steps.length) throw new Error('NO_ROUTE');
        const p = prepareRoute(next);
        r.prepared = p;
        r.lastSeg = 0;
        r.offCount = 0;
        r.spoken = -1;
        setPrepared(p);
        setProg(progressOn(p, from));
        setNotice(null);
        say(t('rerouted'));
      } catch {
        if (!controller.signal.aborted) setNotice('rerouteFailed');
      } finally {
        r.rerouting = false;
        setRerouting(false);
      }
    },
    [place.location, mode, locale, say, t],
  );

  const onFix = useCallback(
    (p: GeoPoint, accuracy: number) => {
      const r = ref.current;
      if (r.arrived) return;
      setPos(p);
      const pr = progressOn(r.prepared, p, r.lastSeg);
      r.lastSeg = pr.segment;
      setProg(pr);
      const fix = classifyFix(accuracy, haversineMeters(p, place.location), pr.offRoute);
      setNotice((n) => (fix === 'lowAccuracy' ? 'lowAccuracy' : n === 'gpsLost' || n === 'lowAccuracy' ? null : n));
      if (fix === 'lowAccuracy') {
        r.offCount = 0;
        return;
      }

      if (fix === 'arrived') {
        request.current?.abort();
        r.arrived = true;
        setArrived(true);
        say(t('arrivedVoice', { name: place.name }));
        return;
      }

      // Lệch đường: cần 2 lần đo liên tiếp để tránh GPS nhảy
      if (fix === 'offRoute') {
        r.offCount++;
        if (r.offCount >= 2 && !r.rerouting && Date.now() - r.lastReroute > REROUTE_COOLDOWN_MS) reroute(p);
        return;
      }
      r.offCount = 0;

      const step = r.prepared.route.steps[pr.nextStep];
      if (step && pr.nextStep !== r.spoken && pr.distanceToNext <= ANNOUNCE_METERS[mode]) {
        r.spoken = pr.nextStep;
        say(step.voice ?? step.instruction);
      }
    },
    [place.location, place.name, mode, reroute, say, t],
  );

  // Nguồn vị trí: GPS thật, hoặc giả lập khi dev (?sim=1)
  useEffect(() => {
    if (arrived) return;
    const sim = process.env.NODE_ENV !== 'production' && new URLSearchParams(window.location.search).has('sim');
    if (sim) {
      let meters = 0;
      const id = window.setInterval(() => {
        meters += SIM_SPEED[mode] * 3; // nhanh gấp 3 cho dễ xem
        onFix(pointAlong(ref.current.prepared, meters), 5);
      }, 1000);
      return () => window.clearInterval(id);
    }
    if (!('geolocation' in navigator)) {
      setNotice('gpsLost');
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (g) => onFix({ lat: g.coords.latitude, lng: g.coords.longitude }, g.coords.accuracy),
      () => setNotice('gpsLost'),
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20_000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [mode, onFix, arrived]);

  const view = useMemo<NavMapView>(() => {
    const onRoute = prog.offRoute <= OFF_ROUTE_METERS;
    const { done, rest } = splitAt(prepared, prog);
    return { position: onRoute ? prog.snapped : [pos.lng, pos.lat], bearing: prog.bearing, done, rest };
  }, [prepared, prog, pos]);

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    saveMuted(m);
    if (m) stopSpeaking();
    else {
      const step = prepared.route.steps[prog.nextStep];
      speak(step?.voice ?? step?.instruction ?? '', locale);
    }
  };

  const steps = prepared.route.steps;
  const next = steps[prog.nextStep];
  const after = steps[prog.nextStep + 1];
  const minutes = Math.max(1, Math.round(prog.remainingSeconds / 60));
  const eta = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(Date.now() + prog.remainingSeconds * 1000);

  return (
    <div className="relative h-dvh overflow-hidden">
      <NavMap sharedMap={sharedMap} to={place.location} dish={dish} mode={mode} view={view} follow={follow} onUserPan={() => setFollow(false)} />

      {/* Thẻ trên: thao tác sắp tới */}
      <div className="journey-next absolute inset-x-3 top-[max(12px,env(safe-area-inset-top))] z-10">
        <AnimatePresence mode="popLayout" initial={false}>
          {!arrived && next && (
            <motion.div
              key={`${prog.nextStep}-${steps.length}`}
              initial={{ y: -16, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -16, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="overflow-hidden rounded-[24px] bg-sky text-white shadow-float"
              aria-live="polite"
            >
              <div className="flex items-center gap-3 p-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20">
                  <ManeuverIcon kind={next.kind} className="size-9" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-3xl leading-none font-extrabold">{formatDistance(prog.distanceToNext)}</p>
                  <p className="mt-1 line-clamp-2 text-base leading-snug font-semibold">{next.instruction}</p>
                </div>
              </div>
              {after && after.kind !== 'arrive' && (
                <p className="flex items-center gap-2 bg-black/15 px-4 py-2 text-sm font-semibold">
                  <span className="shrink-0 whitespace-nowrap">{t('then')}</span>
                  <ManeuverIcon kind={after.kind} className="size-4 shrink-0" />
                  <span className="truncate font-medium opacity-90">{after.instruction}</span>
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {(rerouting || notice) && !arrived && (
          <p role="status" className="mx-auto mt-2 flex w-fit max-w-full items-center gap-2 rounded-pill bg-card/95 px-4 py-2 text-sm font-semibold shadow-float">
            {rerouting ? <LoaderCircle className="size-4 shrink-0 animate-spin text-sky" /> : <SatelliteDish className="size-4 shrink-0 text-berry" />}
            <span className="min-w-0">{t(rerouting ? 'rerouting' : notice!)}</span>
          </p>
        )}
      </div>

      {/* Nút nổi: giọng nói + về vị trí */}
      <div className="journey-tools absolute right-3 bottom-[calc(max(16px,env(safe-area-inset-bottom))+150px)] z-10 flex flex-col gap-2">
        {canSpeak() && (
          <button onClick={toggleMute} aria-pressed={!muted} aria-label={t(muted ? 'unmute' : 'mute')} className="grid size-12 place-items-center rounded-full bg-card/95 shadow-float">
            {muted ? <VolumeX className="size-5 text-muted" /> : <Volume2 className="size-5 text-sky" />}
          </button>
        )}
        {!follow && (
          <button onClick={() => setFollow(true)} className="flex h-12 items-center gap-2 rounded-pill bg-sky px-4 text-sm font-bold text-white shadow-pop">
            <LocateFixed className="size-5" />
            {t('recenter')}
          </button>
        )}
      </div>

      {/* Thẻ dưới: thời gian, km còn lại / tới nơi */}
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="journey-bottom glass-strong absolute inset-x-0 bottom-0 z-10 rounded-t-[28px] px-5 pt-4 pb-[max(16px,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_-10px_rgb(91_60_20/0.35)]"
      >
        {approximate && <small className="journey-reference">{routeText('reference')}</small>}
        {arrived ? (
          <div>
            <p className="flex items-center gap-2 text-lg font-extrabold">
              <CheckCircle2 className="size-6 shrink-0 text-leaf" />
              <span className="min-w-0">{t('arrived', { name: place.name })}</span>
            </p>
            {!place.id.startsWith('preview-') && <p className="mt-1 text-sm text-muted">{t('arrivedHint')}</p>}
            <div className="mt-4 flex gap-3">
              {!place.id.startsWith('preview-') && <Link href={`/places/${place.id}/checkin`} className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 flex-[2] px-3')}>
                <MapPinCheck />
                {t('checkin')}
              </Link>}
              <Button variant="outline" size="lg" className="min-w-0 flex-1 px-3" onClick={onExit}>
                {t('done')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-2xl leading-tight font-extrabold text-leaf-deep">{t('minutes', { minutes })}</p>
              <p className="truncate text-sm font-semibold text-muted">
                {formatDistance(prog.remainingMeters)} · {t('eta', { time: eta })}
              </p>
            </div>
            <Button variant="outline" size="lg" className="shrink-0 border-berry/30 px-4 text-berry" onClick={onExit}>
              <X />
              {t('end')}
            </Button>
          </div>
        )}
        <a href={googleMapsDirectionsUrl(place.location, mode, pos)} target="_blank" rel="noreferrer" className="mt-3 block text-center text-xs font-semibold text-sky underline-offset-2 hover:underline">
          {t('openGoogle')}
        </a>
      </motion.div>
    </div>
  );
}
