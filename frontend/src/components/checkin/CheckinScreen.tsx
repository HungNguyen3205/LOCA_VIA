'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, LogIn, MapPin, PenLine, RotateCcw } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { GlassOverlay } from '@/components/ui/glass-overlay';
import { Illustration } from '@/components/ui/illustration';
import { createCheckIn } from '@/lib/api/checkins';
import { ApiError } from '@/lib/api/client';
import { fetchPlace } from '@/lib/api/places';
import { useAuth } from '@/lib/auth';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn } from '@/lib/utils';

type Phase =
  | { name: 'idle' }
  | { name: 'locating' }
  | { name: 'checking' }
  | { name: 'success'; checkInId: string; distance?: number; reused: boolean }
  | {
      name: 'error';
      reason: 'denied' | 'tooFar' | 'lowAccuracy' | 'unavailable' | 'notFound' | 'network' | 'server' | 'login' | 'rateLimited';
      distance?: number;
      radius?: number;
      accuracy?: number;
      maxAccuracy?: number;
    };

const BURST = ['🎉', '🍜', '✨', '📍', '🥢', '⭐', '🎊', '❤️'];

/**
 * Luồng check-in (FR-09): cần đăng nhập → xin GPS khi bấm → backend kiểm tra ≤ 50 m + độ chính xác (RULE-02).
 * CHỈ hiện "thành công" khi server trả 201 – không coi hiệu ứng / kiểm tra phía máy là bằng chứng.
 * Toạ độ chỉ gửi 1 lần để server tính khoảng cách, server không lưu (RULE-03).
 */
export function CheckinScreen({ placeId }: { placeId: string }) {
  const t = useTranslations('checkin');
  const { user } = useAuth();
  const reduce = useReducedMotion();
  const [place, setPlace] = useState<PlaceSummary | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });

  useEffect(() => {
    fetchPlace(placeId)
      .then(setPlace)
      .catch(() => setPlace(null));
  }, [placeId]);

  async function start() {
    setPhase({ name: 'locating' });
    let pos: GeolocationPosition;
    try {
      pos = await getCurrentPosition();
    } catch (e) {
      const denied = (e as GeolocationPositionError)?.code === 1;
      setPhase({ name: 'error', reason: denied ? 'denied' : 'unavailable' });
      return;
    }
    setPhase({ name: 'checking' });
    try {
      const res = await createCheckIn({ placeId, lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
      if (res.ok && res.checkInId) setPhase({ name: 'success', checkInId: res.checkInId, distance: res.distanceMeters, reused: !!res.reused });
      else setPhase({ name: 'error', reason: 'server' });
    } catch (e) {
      if (!(e instanceof ApiError)) return setPhase({ name: 'error', reason: 'server' });
      const b = (e.body ?? {}) as { distanceMeters?: number; radiusMeters?: number; maxAccuracyMeters?: number };
      const common = { distance: b.distanceMeters, radius: b.radiusMeters, maxAccuracy: b.maxAccuracyMeters, accuracy: Math.round(pos.coords.accuracy) };
      if (e.isNetwork) setPhase({ name: 'error', reason: 'network' });
      else if (e.status === 401) setPhase({ name: 'error', reason: 'login' });
      else if (e.status === 429) setPhase({ name: 'error', reason: 'rateLimited' });
      else if (e.code === 'TOO_FAR') setPhase({ name: 'error', reason: 'tooFar', ...common });
      else if (e.code === 'LOW_ACCURACY') setPhase({ name: 'error', reason: 'lowAccuracy', ...common });
      else if (e.code === 'PLACE_NOT_FOUND') setPhase({ name: 'error', reason: 'notFound' });
      else setPhase({ name: 'error', reason: 'server' });
    }
  }

  const busy = phase.name === 'locating' || phase.name === 'checking';

  return (
    <div className="relative min-h-dvh overflow-hidden bg-linear-to-b from-primary-soft via-cream to-cream px-5 pt-[max(16px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      {/* đốm màu trang trí phía sau để lớp kính có thứ để làm mờ */}
      <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-primary/25 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute top-80 -left-20 size-64 rounded-full bg-water/25 blur-3xl" />

      <Link href="/" className={cn(buttonVariants({ variant: 'outline', size: 'icon' }), 'relative')} aria-label={t('back')}>
        <ArrowLeft />
      </Link>

      <motion.section
        initial={{ y: 30, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 220, damping: 24 }}
        className="glass relative mx-auto mt-6 max-w-md rounded-[28px] p-6 text-center shadow-float"
      >
        <motion.div animate={reduce ? undefined : { y: [0, -6, 0] }} transition={{ duration: 3, repeat: 2, ease: 'easeInOut' }}>
          <Illustration name="checkin" className="mx-auto size-40" emojiClassName="text-8xl" />
        </motion.div>

        <h1 className="mt-4 text-2xl font-extrabold">{t('title')}</h1>
        {place ? (
          <p className="mt-2 flex items-center justify-center gap-1 text-sm font-semibold text-primary">
            <MapPin className="size-4" />
            {place.name}
          </p>
        ) : place === null ? (
          <p className="mt-2 text-sm text-muted">{t('placeUnknown')}</p>
        ) : null}
        <p className="mt-3 text-sm leading-relaxed text-muted">{t('explain')}</p>

        {phase.name === 'error' && (
          <motion.div
            initial={{ x: -8 }}
            animate={{ x: [8, -6, 4, 0] }}
            transition={{ duration: 0.4 }}
            className="mt-5 flex items-center gap-3 rounded-2xl bg-primary-soft p-3 text-left"
          >
            <Illustration name="oops" className="size-12" emojiClassName="text-3xl" />
            <p className="text-sm font-medium text-ink">
              {t(`error.${phase.reason}`, {
                distance: Math.round(phase.distance ?? 0),
                radius: phase.radius ?? 50,
                accuracy: phase.accuracy ?? 0,
                maxAccuracy: phase.maxAccuracy ?? 50,
              })}
            </p>
          </motion.div>
        )}

        {user === null || (phase.name === 'error' && phase.reason === 'login') ? (
          // Chưa đăng nhập: không xin GPS vô ích – đăng nhập trước rồi quay lại đúng màn này
          <div className="mt-6">
            <p className="text-sm font-medium">{t('loginRequired')}</p>
            <Link href={`/login?next=${encodeURIComponent(`/places/${placeId}/checkin`)}`} className={cn(buttonVariants({ size: 'lg' }), 'mt-3 w-full')}>
              <LogIn />
              {t('login')}
            </Link>
          </div>
        ) : (
          <Button size="lg" className="mt-6 w-full" onClick={start} disabled={busy || !place || user === undefined}>
            {phase.name === 'error' ? <RotateCcw /> : <MapPin />}
            {phase.name === 'error' ? t('retry') : t('confirm')}
          </Button>
        )}
        {place?.isDemo && <p className="mt-3 text-xs font-semibold text-muted">{t('demoNote')}</p>}
      </motion.section>

      <GlassOverlay open={busy} label={t(phase.name === 'locating' ? 'locating' : 'checking')}>
        <motion.div animate={reduce ? undefined : { scale: [1, 1.08, 1] }} transition={{ duration: 1.2, repeat: Infinity }}>
          <Illustration name="locating" className="size-36" emojiClassName="text-7xl" />
        </motion.div>
        <p className="mt-5 text-lg font-bold">{t(phase.name === 'locating' ? 'locating' : 'checking')}</p>
        <div className="mt-4 flex gap-1.5" aria-hidden>
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="size-2.5 rounded-full bg-primary"
              animate={{ y: [0, -8, 0] }}
              transition={{ duration: 0.7, repeat: Infinity, delay: i * 0.15 }}
            />
          ))}
        </div>
      </GlassOverlay>

      <GlassOverlay open={phase.name === 'success'} label={t('success')}>
        <div className="relative">
          {BURST.map((e, i) => {
            const angle = (i / BURST.length) * Math.PI * 2;
            return (
              <motion.span
                key={i}
                aria-hidden
                className="absolute top-1/2 left-1/2 text-3xl"
                initial={{ x: '-50%', y: '-50%', scale: 0, opacity: 1 }}
                animate={{ x: `calc(-50% + ${Math.cos(angle) * 130}px)`, y: `calc(-50% + ${Math.sin(angle) * 130}px)`, scale: 1, opacity: 0 }}
                transition={{ duration: 1.1, delay: 0.15, ease: 'easeOut' }}
              >
                {e}
              </motion.span>
            );
          })}
          <motion.div
            initial={{ scale: 0.3, rotate: -10 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 12 }}
          >
            <Illustration name="success" className="size-44" emojiClassName="text-8xl" />
          </motion.div>
        </div>
        <h2 className="mt-6 text-3xl font-extrabold text-primary">{t('success')}</h2>
        {phase.name === 'success' && phase.distance != null && (
          <p className="mt-2 text-sm text-muted">{t('distance', { distance: Math.round(phase.distance) })}</p>
        )}
        {phase.name === 'success' && phase.reused && <p className="mt-1 text-xs font-semibold text-muted">{t('reused')}</p>}
        <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
          <Link
            href={`/places/${placeId}/feedback?checkin=${phase.name === 'success' ? phase.checkInId : ''}`}
            className={buttonVariants({ size: 'lg' })}
          >
            <PenLine />
            {t('writeFeedback')}
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            {t('backToMap')}
          </Link>
        </div>
      </GlassOverlay>
    </div>
  );
}
