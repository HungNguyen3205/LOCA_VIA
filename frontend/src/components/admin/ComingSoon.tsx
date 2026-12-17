'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';

/** Trang quản trị chưa làm: báo rõ "đang phát triển" thay vì trang trắng / TODO */
export function ComingSoon({ section, emoji }: { section: 'guides' | 'users' | 'reports'; emoji: string }) {
  const t = useTranslations('dataStudio');
  return (
    <div className="relative mx-auto mt-6 max-w-2xl overflow-hidden rounded-[28px] border border-line/70 bg-card px-6 py-14 text-center shadow-[0_1px_2px_rgb(91_60_20/0.05)] sm:px-12">
      <span aria-hidden className="absolute -top-20 -left-16 size-56 rounded-full bg-sun/15" />
      <span aria-hidden className="absolute -right-12 -bottom-24 size-56 rounded-full bg-primary/10" />
      <div className="relative">
        <span aria-hidden className="admin-float mx-auto grid size-20 place-items-center rounded-3xl bg-linear-to-br from-cream to-sun-soft text-5xl shadow-float">
          {emoji}
        </span>
        <p className="mt-6 inline-flex rounded-pill bg-primary-soft px-3 py-1 text-[11px] font-bold tracking-wide text-primary uppercase">{t('soon')}</p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink">{t(`nav.${section}`)}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">{t(`comingSoonText.${section}`)}</p>
        <Link href="/admin/data-studio" className="mt-6 inline-flex items-center gap-2 rounded-pill bg-ink px-4 py-2 text-sm font-bold text-white transition-transform hover:-translate-y-px">
          <ArrowLeft className="size-4" aria-hidden />
          {t('nav.overview')}
        </Link>
      </div>
    </div>
  );
}
