'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, MapPin, PenLine, RotateCcw } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import type { PlaceSummary } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { GlassOverlay } from '@/components/ui/glass-overlay';
import { Illustration } from '@/components/ui/illustration';
import { createCheckIn } from '@/lib/api/checkins';
import { fetchPlace } from '@/lib/api/places';
import { DEMO_PLACES } from '@/lib/demo-places';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn } from '@/lib/utils';

type Phase =
  | { name: 'idle' }
  | { name: 'locating' }
  | { name: 'checking' }
  | { name: 'success'; distance?: number; demo: boolean }
  | { name: 'error'; reason: 'denied' | 'tooFar' | 'lowAccuracy' | 'unavailable' | 'notReady'; distance?: number };

const BURST = ['🎉', '🍜', '✨', '📍', '🥢', '⭐', '🎊', '❤️'];

/**
 * Luồng check-in (FR-09): xin GPS khi bấm → gửi backend kiểm tra ≤ 50 m → thành công / lý do thất bại.
 * Quán demo (id "demo-…") chỉ mô phỏng kết quả để xem giao diện, không gọi GPS/backend.
 */
export function CheckinScreen({ placeId }: { placeId: string }) {
  const t = useTranslations('checkin');
  const isDemo = placeId.startsWith('demo-');
  const [place, setPlace] = useState<PlaceSummary | null>(null);
  const [phase, setPhase] = useState<Phase>({ name: 'idle' });

  useEffect(() => {
    if (isDemo) setPlace(DEMO_PLACES.find((p) => p.id === placeId) ?? null);
    else fetchPlace(placeId).then(setPlace).catch(() => setPlace(null));
  }, [placeId, isDemo]);

  async function start() {
    if (isDemo) {
      setPhase({ name: 'checking' });
      await new Promise((r) => setTimeout(r, 1400));
      setPhase({ name: 'success', distance: 12, demo: true });
      return;
    }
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
      if (res.ok) setPhase({ name: 'success', distance: res.distanceMeters, demo: false });
      else setPhase({ name: 'error', reason: res.reason === 'LOW_ACCURACY' ? 'lowAccuracy' : 'tooFar', distance: res.distanceMeters });
    } catch {
      // Backend chưa có POST /api/checkins (đang phát triển) hoặc lỗi mạng
      setPhase({ name: 'error', reason: 'notReady' });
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
        <motion.div animate={{ y: [0, -6, 0] }} transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}>
          <Illustration name="checkin" className="mx-auto size-40" emojiClassName="text-8xl" />
        </motion.div>

        <h1 className="mt-4 text-2xl font-extrabold">{t('title')}</h1>
        {place ? (
          <p className="mt-2 flex items-center justify-center gap-1 text-sm font-semibold text-primary">
            <MapPin className="size-4" />
            {place.name}
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">{t('placeUnknown')}</p>
        )}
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
              {t(`error.${phase.reason}`, { distance: Math.round(phase.distance ?? 0) })}
            </p>
          </motion.div>
        )}

        <Button size="lg" className="mt-6 w-full" onClick={start} disabled={busy}>
          {phase.name === 'error' ? <RotateCcw /> : <MapPin />}
          {phase.name === 'error' ? t('retry') : t('confirm')}
        </Button>
        {isDemo && <p className="mt-3 text-xs font-semibold text-muted">{t('demoNote')}</p>}
      </motion.section>

      <GlassOverlay open={busy} label={t(phase.name === 'locating' ? 'locating' : 'checking')}>
        <motion.div animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 1.2, repeat: Infinity }}>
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
        {phase.name === 'success' && phase.demo && <p className="mt-1 text-xs font-semibold text-muted">{t('demoNote')}</p>}
        <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
          <Link href={`/places/${placeId}/feedback`} className={buttonVariants({ size: 'lg' })}>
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
