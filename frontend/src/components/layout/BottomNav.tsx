'use client';

import { Map, MessageCircleHeart, History, Sparkles, UserRound, UsersRound } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { useAssistantChat } from '@/components/assistant/AssistantChatWidget';
import { cn } from '@/lib/utils';
import { PANEL_QUERY, useMediaQuery } from '@/lib/use-media-query';

const ITEMS = [
  { href: '/', key: 'map', Icon: Map },
  { href: '/guides', key: 'guides', Icon: UsersRound },
  { href: '/assistant', key: 'assistant', Icon: MessageCircleHeart },
  { href: '/history', key: 'history', Icon: History },
  { href: '/profile', key: 'profile', Icon: UserRound },
] as const;

/**
 * Điều hướng chính, 2 kiểu:
 * - `floating` (mặc định): dock bo tròn nổi dưới đáy. Từ tablet (≥ 768 px) ở màn bản đồ thì ẩn – đã có bản `panel`
 *   (ẩn bằng cả CSS `md:hidden` để lần vẽ đầu từ server không nháy thanh điều hướng).
 * - `panel`: hàng tab gọn trong bảng khám phá bên trái (tablet / máy tính).
 * Mục đang chọn: màu cam đất + nền "viên thuốc" trượt theo; "Hỏi AI" có huy hiệu lấp lánh nhỏ.
 */
export function BottomNav({ variant = 'floating', className }: { variant?: 'floating' | 'panel'; className?: string }) {
  const hasPanel = useMediaQuery(PANEL_QUERY);
  const panel = variant === 'panel';
  const t = useTranslations('nav');
  const pathname = usePathname();
  const router = useRouter();
  const { isOpen: assistantOpen, open: openAssistant, close: closeAssistant, toggle: toggleAssistant } = useAssistantChat();

  const isActive = (key: (typeof ITEMS)[number]['key'], href: string) => {
    if (key === 'assistant') return (pathname === '/' && assistantOpen) || pathname.startsWith('/assistant');
    if (href === '/') return pathname === '/' && !assistantOpen;
    return pathname.startsWith(href);
  };

  // Ẩn ở trang chi tiết quán (có thanh hành động riêng), xem lộ trình, check-in, feedback và toàn bộ khu quản trị (có thanh bên riêng)
  if (!panel && pathname === '/' && hasPanel) return null;
  if (pathname.startsWith('/admin')) return null;
  if (/^\/places\/(?!suggest$)[^/]+(\/(checkin|feedback|route))?$/.test(pathname)) return null;
  // Màn đăng nhập/đăng ký: bàn phím + nút gửi ở cuối form, thanh điều hướng sẽ che nút
  if (/^\/(login|register)$/.test(pathname)) return null;

  return (
    <nav
      aria-label="Main"
      className={cn(
        panel
          ? 'flex items-center gap-0.5 rounded-2xl bg-ink/[0.04] p-1'
          : 'map-chrome fixed inset-x-3 bottom-[max(14px,env(safe-area-inset-bottom))] z-40 mx-auto flex h-14 max-w-md items-center justify-around gap-1 rounded-full glass-strong px-2 shadow-float',
        !panel && pathname === '/' && 'md:hidden',
        className,
      )}
    >
      {ITEMS.map(({ href, key, Icon }) => {
        const active = isActive(key, href);
        const content = (
          <>
            {active && (
              <motion.span
                layoutId={`nav-pill-${variant}`}
                className={cn('absolute inset-0 bg-primary-soft', panel ? 'rounded-xl' : 'rounded-full')}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <span className="relative">
              <Icon className={cn('size-5 transition-colors duration-200', active ? 'text-primary' : 'text-muted')} strokeWidth={active ? 2.4 : 2} />
              {key === 'assistant' && (
                <span aria-hidden className="absolute -top-1.5 -right-2 grid size-3.5 place-items-center rounded-full bg-linear-to-br from-sun via-berry-strong to-grape-strong ring-2 ring-card">
                  <Sparkles className="size-2 text-white" strokeWidth={3} />
                </span>
              )}
            </span>
            <span className={cn('relative transition-colors duration-200 max-[360px]:text-[10px] max-[360px]:tracking-tight', panel ? 'max-w-full truncate' : 'whitespace-nowrap', active ? 'text-primary' : 'text-muted')}>{t(key)}</span>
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
              className={cn('relative flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', panel ? 'h-12 rounded-xl' : 'h-11 rounded-full')}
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
            className={cn('relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold', panel ? 'h-12 rounded-xl hover:bg-ink/5' : 'h-11 rounded-full')}
          >
            {content}
          </Link>
        );
      })}
    </nav>
  );
}
