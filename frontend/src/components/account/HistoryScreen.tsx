'use client';

import { useEffect, useState } from 'react';
import { LoaderCircle, LogIn, MapPin, PenLine, Star } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { CheckInHistoryItem, FeedbackDto } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { fetchMyCheckIns, fetchMyFeedback } from '@/lib/api/checkins';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const STATUS_TONE: Record<string, string> = {
  PENDING: 'bg-sun-soft text-ink',
  APPROVED: 'bg-leaf-soft text-leaf-deep',
  REJECTED: 'bg-primary-soft text-primary',
  HIDDEN: 'bg-line text-muted',
};

/** Lịch sử check-in + feedback của chính mình (FR-12), kèm trạng thái duyệt */
export function HistoryScreen() {
  const t = useTranslations('history');
  const locale = useLocale();
  const { user } = useAuth();
  const [data, setData] = useState<{ checkins: CheckInHistoryItem[]; feedback: FeedbackDto[] } | null | 'error'>(null);

  useEffect(() => {
    if (!user) return;
    Promise.all([fetchMyCheckIns(), fetchMyFeedback()])
      .then(([checkins, feedback]) => setData({ checkins, feedback }))
      .catch(() => setData('error'));
  }, [user]);

  const fbById = new Map(data && data !== 'error' ? data.feedback.map((f) => [f.id, f]) : []);

  return (
    <div className="min-h-dvh bg-cream px-4 pt-[max(20px,env(safe-area-inset-top))] pb-32">
      <h1 className="text-2xl font-extrabold">{t('title')}</h1>
      {user === null ? (
        <div className="mt-6 rounded-[24px] bg-card p-5 text-center shadow-float">
          <p className="text-sm font-medium">{t('loginRequired')}</p>
          <Link href={`/login?next=${encodeURIComponent('/history')}`} className={cn(buttonVariants({ size: 'lg' }), 'mt-4 w-full')}>
            <LogIn />
            {t('login')}
          </Link>
        </div>
      ) : data === 'error' ? (
        <p role="alert" className="mt-6 rounded-2xl bg-primary-soft px-4 py-3 text-sm">
          {t('error')}
        </p>
      ) : !data ? (
        <LoaderCircle className="mx-auto mt-10 size-8 animate-spin text-primary" />
      ) : data.checkins.length === 0 ? (
        <p className="mt-6 rounded-2xl bg-card px-4 py-5 text-center text-sm text-muted shadow-sm">{t('empty')}</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {data.checkins.map((c) => {
            const fb = c.feedback ? fbById.get(c.feedback.id) : undefined;
            return (
              <li key={c.id} className="rounded-[20px] bg-card p-4 shadow-sm">
                <Link href={`/places/${c.placeId}`} className="flex items-center gap-2 font-bold">
                  <MapPin className="size-4 shrink-0 text-primary" />
                  <span className="truncate">{c.placeName}</span>
                </Link>
                <p className="mt-1 text-xs text-muted">
                  {new Date(c.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })} · {t('distance', { distance: Math.round(c.distanceMeters) })}
                </p>
                {c.feedback ? (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                    <span className="flex items-center gap-0.5">
                      {Array.from({ length: c.feedback.rating }, (_, i) => (
                        <Star key={i} className="size-3.5 fill-sun text-sun" />
                      ))}
                    </span>
                    <span className={cn('rounded-pill px-2 py-0.5 text-xs font-bold', STATUS_TONE[c.feedback.status])}>{t(`status.${c.feedback.status}`)}</span>
                    {fb?.reviewNote && <span className="w-full text-xs text-muted">{t('note', { note: fb.reviewNote })}</span>}
                  </div>
                ) : c.canReview ? (
                  <Link href={`/places/${c.placeId}/feedback?checkin=${c.id}`} className={cn(buttonVariants({ size: 'sm', variant: 'soft' }), 'mt-2')}>
                    <PenLine />
                    {t('write')}
                  </Link>
                ) : (
                  <p className="mt-2 text-xs text-muted">{t('expired')}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
