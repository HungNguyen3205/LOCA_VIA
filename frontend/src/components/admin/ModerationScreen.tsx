'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, LoaderCircle, RotateCcw, Star, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Role, type FeedbackDto } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { fetchModerationFeedback, moderateFeedback } from '@/lib/api/checkins';
import { useAuth } from '@/lib/auth';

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
    <div className="min-h-dvh bg-cream px-4 pt-[max(20px,env(safe-area-inset-top))] pb-32">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{t('title')}</h1>
        <Button size="sm" variant="soft" onClick={load} aria-label={t('reload')}>
          <RotateCcw />
        </Button>
      </div>
      {items === 'error' ? (
        <p role="alert" className="mt-5 rounded-2xl bg-primary-soft px-4 py-3 text-sm">
          {t('error')}
        </p>
      ) : !items ? (
        <LoaderCircle className="mx-auto mt-10 size-8 animate-spin text-primary" />
      ) : items.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-card px-4 py-5 text-center text-sm text-muted">{t('empty')}</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {items.map((f) => (
            <li key={f.id} className="rounded-[20px] bg-card p-4 shadow-sm">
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
