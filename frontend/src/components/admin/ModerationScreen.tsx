'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, LoaderCircle, RotateCcw, Star, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Role, type FeedbackDto } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { fetchModerationFeedback, moderateFeedback } from '@/lib/api/checkins';
import { useAuth } from '@/lib/auth';
import { DataStudioPageHeader, EmptyState, ErrorState, LoadingSkeleton } from '@/components/data-studio/StudioPrimitives';

/**
 * Kiểm duyệt feedback (FR-11). Giao diện chỉ ẩn/hiện – quyền thật do backend kiểm tra (@Roles(ADMIN)).
 * Duyệt → công khai + tính vào điểm trung bình; từ chối → không công khai, người viết thấy ghi chú.
 */
export function ModerationScreen() {
  const t = useTranslations('admin');
  const locale = useLocale();
  const { user } = useAuth();
  const [items, setItems] = useState<FeedbackDto[] | null | 'error'>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    setItems(null);
    fetchModerationFeedback('PENDING')
      .then(setItems)
      .catch(() => setItems('error'));
  }, []);

  useEffect(() => {
    if (user?.role === Role.Admin) load();
  }, [user, load]);

  async function decide(id: string, action: 'approve' | 'reject') {
    setBusyId(id);
    try {
      await moderateFeedback(id, { action, note: notes[id]?.trim() || undefined });
      setItems((list) => (Array.isArray(list) ? list.filter((f) => f.id !== id) : list));
    } catch {
      setItems('error');
    } finally {
      setBusyId(null);
    }
  }

  if (user === undefined) return <LoaderCircle className="mx-auto mt-20 size-8 animate-spin text-primary" />;
  if (!user || user.role !== Role.Admin) {
    return (
      <div className="px-4 pt-20 text-center">
        <p className="font-semibold">{t('forbidden')}</p>
        <Link href={`/login?next=${encodeURIComponent('/admin/moderation')}`} className={buttonVariants({ className: 'mt-4' })}>
          {t('login')}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DataStudioPageHeader
        breadcrumb={t('breadcrumb')}
        title={t('title')}
        description={t('description')}
        actions={
          <Button size="sm" variant="outline" onClick={load}>
            <RotateCcw />
            {t('reload')}
          </Button>
        }
      />
      {items === 'error' ? (
        <ErrorState message={t('error')} onRetry={load} />
      ) : !items ? (
        <LoadingSkeleton rows={3} />
      ) : items.length === 0 ? (
        <EmptyState title={t('empty')} description={t('emptyHint')} />
      ) : (
        <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {items.map((f) => (
            <li key={f.id} className="rounded-3xl border border-line/70 bg-card p-5 shadow-[0_1px_2px_rgb(91_60_20/0.05)] transition-shadow hover:shadow-float">
              <p className="font-bold">{f.placeName}</p>
              <p className="text-xs text-muted">
                {f.authorEmail} · {new Date(f.createdAt).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
              <p className="mt-2 flex items-center gap-0.5" aria-label={`${f.rating}/5`}>
                {Array.from({ length: f.rating }, (_, i) => (
                  <Star key={i} className="size-4 fill-sun text-sun" />
                ))}
              </p>
              <p className="mt-1 text-sm whitespace-pre-wrap">{f.text || <span className="text-muted">{t('noText')}</span>}</p>
              <input
                value={notes[f.id] ?? ''}
                onChange={(e) => setNotes((n) => ({ ...n, [f.id]: e.target.value }))}
                placeholder={t('notePlaceholder')}
                maxLength={500}
                className="mt-3 h-10 w-full rounded-xl border-2 border-line px-3 text-sm outline-none focus-visible:border-primary"
              />
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button size="sm" onClick={() => decide(f.id, 'approve')} disabled={busyId === f.id}>
                  <Check />
                  {t('approve')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => decide(f.id, 'reject')} disabled={busyId === f.id}>
                  <X />
                  {t('reject')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
