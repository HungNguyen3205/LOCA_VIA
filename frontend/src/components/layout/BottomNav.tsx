'use client';

import { Map, MessageCircleHeart, History, UserRound, UsersRound } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/utils';

const ITEMS = [
  { href: '/', key: 'map', Icon: Map },
  { href: '/guides', key: 'guides', Icon: UsersRound },
  { href: '/assistant', key: 'assistant', Icon: MessageCircleHeart },
  { href: '/history', key: 'history', Icon: History },
  { href: '/profile', key: 'profile', Icon: UserRound },
] as const;

/** Thanh điều hướng nổi dưới đáy, nút đang chọn có nền "viên thuốc" trượt theo */
export function BottomNav() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  // Ẩn ở các bước cần tập trung (check-in, viết feedback) để không che nút hành động
  if (/^\/places\/[^/]+\/(checkin|feedback)/.test(pathname)) return null;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 mx-auto flex h-16 max-w-lg items-center justify-around rounded-3xl glass-strong px-2 shadow-float"
    >
      {ITEMS.map(({ href, key, Icon }) => {
        const active = isActive(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold transition-colors',
              active ? 'text-primary' : 'text-muted',
            )}
          >
            {active && (
              <motion.span
                layoutId="nav-pill"
                className="absolute inset-0 rounded-2xl bg-primary-soft"
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <Icon className="relative size-5" strokeWidth={active ? 2.4 : 2} />
            <span className="relative whitespace-nowrap max-[360px]:text-[10px]">{t(key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
