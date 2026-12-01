'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, LoaderCircle, LogIn, Send, Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { CheckInHistoryItem, PlaceDetail } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { createFeedback, fetchMyCheckIns } from '@/lib/api/checkins';
import { ApiError } from '@/lib/api/client';
import { fetchPlace } from '@/lib/api/places';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

/**
 * Viết feedback (FR-10): chỉ khi có check-in hợp lệ của chính mình tại quán này, chưa gửi feedback cho lượt đó
 * (RULE-01). Gửi xong ở trạng thái "chờ duyệt" – chỉ hiện công khai sau khi admin duyệt (RULE-04).
 */
export function FeedbackScreen({ placeId, checkInId }: { placeId: string; checkInId?: string }) {
  const t = useTranslations('feedback');
  const { user } = useAuth();
  const [place, setPlace] = useState<PlaceDetail | null>(null);
  const [checkIn, setCheckIn] = useState<CheckInHistoryItem | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetchPlace(placeId)
      .then(setPlace)
      .catch(() => setPlace(null));
  }, [placeId]);

  useEffect(() => {
    if (!user) return;
    fetchMyCheckIns()
      .then((list) => {
        // Ưu tiên check-in được chỉ định; không thì lượt check-in gần nhất tại quán còn viết được
        const mine = list.filter((c) => c.placeId === placeId && c.canReview);
        setCheckIn(mine.find((c) => c.id === checkInId) ?? mine[0] ?? null);
      })
      .catch(() => setLoadError(true));
  }, [user, placeId, checkInId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!checkIn || rating < 1) return;
    setBusy(true);
    setError(null);
    try {
      await createFeedback({ checkInId: checkIn.id, rating: rating as 1 | 2 | 3 | 4 | 5, text: text.trim() || undefined });
      setDone(true);
    } catch (err) {
      const code = err instanceof ApiError ? (err.isNetwork ? 'NETWORK' : err.code) : null;
      setError(t(`errors.${code === 'FEEDBACK_EXISTS' || code === 'VALID_CHECKIN_REQUIRED' || code === 'NETWORK' ? code : 'UNKNOWN'}`));
    } finally {
      setBusy(false);
    }
  }

  const header = (
    <>
      <Link href={`/places/${placeId}`} className={buttonVariants({ variant: 'outline', size: 'icon' })} aria-label={t('back')}>
        <ArrowLeft />
      </Link>
      <h1 className="mt-4 text-2xl font-extrabold">{t('title')}</h1>
      {place && <p className="mt-1 text-sm font-semibold text-primary">{place.name}</p>}
    </>
  );

  let body: React.ReactNode;
  if (user === null) {
    body = (
      <Notice text={t('loginRequired')}>
        <Link href={`/login?next=${encodeURIComponent(`/places/${placeId}/feedback`)}`} className={buttonVariants({ size: 'lg' })}>
          <LogIn />
          {t('login')}
        </Link>
      </Notice>
    );
  } else if (loadError) {
    body = <Notice text={t('errors.NETWORK')} />;
  } else if (user === undefined || checkIn === undefined) {
    body = <LoaderCircle className="mx-auto mt-10 size-8 animate-spin text-primary" aria-label="…" />;
  } else if (done) {
    body = (
      <div className="mt-8 text-center">
        <Illustration name="success" className="mx-auto size-36" emojiClassName="text-7xl" />
        <p className="mt-4 flex items-center justify-center gap-2 text-lg font-extrabold">
          <Clock className="size-5 text-sun" />
          {t('pending')}
        </p>
        <p className="mt-2 text-sm text-muted">{t('pendingHint')}</p>
        <div className="mt-6 flex flex-col gap-3">
          <Link href="/history" className={buttonVariants({ size: 'lg' })}>
            {t('toHistory')}
          </Link>
          <Link href="/" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
            {t('backToMap')}
          </Link>
        </div>
      </div>
    );
  } else if (!checkIn) {
    // RULE-01: chưa có check-in hợp lệ (hoặc đã viết cho lượt đó / quá hạn) → không cho gửi
    body = (
      <Notice text={t('needCheckin')}>
        <Link href={`/places/${placeId}/checkin`} className={buttonVariants({ size: 'lg' })}>
          📸 {t('goCheckin')}
        </Link>
      </Notice>
    );
  } else {
    body = (
      <form onSubmit={submit} className="mt-6 space-y-5">
        <fieldset>
          <legend className="text-sm font-semibold">{t('rating')}</legend>
          <div className="mt-2 flex gap-1" role="radiogroup" aria-label={t('rating')}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                aria-label={t('stars', { count: n })}
                onClick={() => setRating(n)}
                className="grid size-12 place-items-center rounded-2xl bg-card shadow-sm active:scale-95"
              >
                <Star className={cn('size-7', n <= rating ? 'fill-sun text-sun' : 'text-line')} />
              </button>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-semibold">
          {t('text')}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={1000}
            rows={5}
            placeholder={t('textPlaceholder')}
            className="mt-1 w-full rounded-2xl border-2 border-line bg-card p-4 text-base outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20"
          />
          <span className="mt-1 block text-right text-xs font-normal text-muted">{text.length}/1000</span>
        </label>
        <p className="rounded-2xl bg-sky-soft px-4 py-3 text-xs text-ink">{t('moderationNote')}</p>
        {error && (
          <p role="alert" className="rounded-2xl bg-primary-soft px-4 py-3 text-sm font-medium">
            {error}
          </p>
        )}
        <Button type="submit" size="lg" className="w-full" disabled={busy || rating < 1}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Send />}
          {t('submit')}
        </Button>
      </form>
    );
  }

  return (
    <div className="min-h-dvh bg-cream px-4 pt-[max(16px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-md">
        {header}
        {body}
      </div>
    </div>
  );
}

function Notice({ text, children }: { text: string; children?: React.ReactNode }) {
  return (
    <div className="mt-6 rounded-[24px] bg-card p-5 text-center shadow-float">
      <Illustration name="oops" className="mx-auto size-24" emojiClassName="text-6xl" />
      <p className="mt-3 text-sm font-medium">{text}</p>
      {children && <div className="mt-4 flex flex-col">{children}</div>}
    </div>
  );
}
