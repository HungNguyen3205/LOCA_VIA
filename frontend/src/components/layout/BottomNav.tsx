'use client';

import { Map, MessageCircleHeart, History, UserRound, UsersRound } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { useAssistantChat } from '@/components/assistant/AssistantChatWidget';
import { cn } from '@/lib/utils';

/** Mỗi mục một màu riêng (token trong globals.css). `text` đủ đậm để chữ 11px vẫn đọc rõ. */
const ITEMS = [
  { href: '/', key: 'map', Icon: Map, text: 'text-primary', pill: 'bg-primary-soft' },
  { href: '/guides', key: 'guides', Icon: UsersRound, text: 'text-sky', pill: 'bg-sky-soft' },
  { href: '/assistant', key: 'assistant', Icon: MessageCircleHeart, text: 'text-grape', pill: 'bg-grape-soft' },
  { href: '/history', key: 'history', Icon: History, text: 'text-berry', pill: 'bg-berry-soft' },
  { href: '/profile', key: 'profile', Icon: UserRound, text: 'text-leaf-deep', pill: 'bg-leaf-soft' },
] as const;

/** Thanh điều hướng nổi dưới đáy; icon luôn mang màu riêng, mục đang chọn có nền "viên thuốc" cùng màu trượt theo */
export function BottomNav() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const { isOpen: assistantOpen, open: openAssistant, close: closeAssistant, toggle: toggleAssistant } = useAssistantChat();

  const isActive = (key: (typeof ITEMS)[number]['key'], href: string) => {
    if (key === 'assistant') return (pathname === '/' && assistantOpen) || pathname.startsWith('/assistant');
    if (href === '/') return pathname === '/' && !assistantOpen;
    return pathname.startsWith(href);
  };

  // Ẩn ở trang chi tiết quán (có thanh hành động riêng), xem lộ trình, check-in, feedback và trang quản trị Data Studio
  if (pathname.startsWith('/admin/data-studio')) return null;
  if (/^\/places\/(?!suggest$)[^/]+(\/(checkin|feedback|route))?$/.test(pathname)) return null;
  // Màn đăng nhập/đăng ký: bàn phím + nút gửi ở cuối form, thanh điều hướng sẽ che nút
  if (/^\/(login|register)$/.test(pathname)) return null;

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-40 mx-auto flex h-16 max-w-lg items-center justify-around rounded-3xl glass-strong px-2 shadow-float"
    >
      {ITEMS.map(({ href, key, Icon, text, pill }) => {
        const active = isActive(key, href);
        const content = (
          <>
            {active && (
              <motion.span
                layoutId="nav-pill"
                className={cn('absolute inset-0 rounded-2xl transition-colors', pill)}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <Icon className={cn('relative size-5 transition-opacity', text, !active && 'opacity-60')} strokeWidth={active ? 2.4 : 2} />
            <span className={cn('relative whitespace-nowrap max-[360px]:text-[10px]', active ? text : 'text-muted')}>{t(key)}</span>
          </>
        );

        if (key === 'assistant') {
          return (
            <button
              key={href}
              type="button"
              aria-expanded={pathname === '/' ? assistantOpen : undefined}
              onClick={() => {
                if (pathname === '/') {
                  toggleAssistant();
                } else {
                  openAssistant();
                  router.push('/');
                }
              }}
              className="relative flex h-12 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold"
            >
              {content}
            </button>
          );
        }

        return (
          <Link
            key={href}
            href={href}
            onClick={() => {
              if (assistantOpen) closeAssistant();
            }}
            aria-current={active ? 'page' : undefined}
            className="relative flex h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl text-[11px] font-semibold"
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
