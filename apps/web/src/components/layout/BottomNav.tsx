'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';

export function BottomNav() {
  const t = useTranslations('nav');
  const items = [
    ['/', t('map')],
    ['/assistant', t('assistant')],
    ['/guides', t('guides')],
    ['/history', t('history')],
    ['/profile', t('profile')],
  ] as const;
  return (
    <nav
      style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, height: 56, display: 'flex',
        justifyContent: 'space-around', alignItems: 'center', background: '#fff', zIndex: 10,
      }}
    >
      {items.map(([href, label]) => (
        <Link key={href} href={href}>{label}</Link>
      ))}
    </nav>
  );
}
