'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  ChartColumnIncreasing,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Flag,
  History,
  ImagePlus,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  MessageSquareHeart,
  PlusCircle,
  Store,
  UsersRound,
  UserRoundCog,
  X,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

type NavItem = { href: string; key: string; Icon: typeof Store; exact?: boolean; soon?: boolean };

/** Điều hướng khu quản trị, chia nhóm. `soon` = trang chưa làm (hiện nhãn "Sắp có", vẫn bấm được) */
const NAV_GROUPS: { key: string; items: NavItem[] }[] = [
  {
    key: 'data',
    items: [
      { href: '/admin/data-studio', key: 'overview', Icon: LayoutDashboard, exact: true },
      { href: '/admin/data-studio/input', key: 'input', Icon: PlusCircle },
      { href: '/admin/data-studio/add', key: 'add', Icon: ImagePlus },
      { href: '/admin/data-studio/review', key: 'review', Icon: CheckSquare },
      { href: '/admin/data-studio/places', key: 'places', Icon: Store },
      { href: '/admin/data-studio/intelligence', key: 'intelligence', Icon: ChartColumnIncreasing },
      { href: '/admin/data-studio/history', key: 'history', Icon: History },
    ],
  },
  {
    key: 'community',
    items: [
      { href: '/admin/moderation', key: 'moderation', Icon: MessageSquareHeart },
      { href: '/admin/guides', key: 'guides', Icon: UsersRound, soon: true },
      { href: '/admin/users', key: 'users', Icon: UserRoundCog, soon: true },
      { href: '/admin/reports', key: 'reports', Icon: Flag, soon: true },
    ],
  },
];

const isActive = (pathname: string, item: NavItem) => (item.exact ? pathname === item.href : pathname.startsWith(item.href));

/**
 * Khung chung cho toàn bộ /admin:
 * - Thanh bên tối màu "cà phê đêm" với hoạ tiết sông Hàn + cầu, nhóm menu, thẻ tài khoản admin ở đáy
 * - Đầu trang kính mờ: đường dẫn (nhóm / trang), ngày hôm nay, nút mở bản đồ
 * - Nền ngà có lưới chấm nhẹ
 */
export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations('dataStudio');
  const locale = useLocale();
  const pathname = usePathname();
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [today, setToday] = useState('');

  // Ngày hiển thị tính ở trình duyệt (tránh lệch giờ giữa máy chủ và máy người dùng)
  useEffect(() => {
    setToday(new Date().toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }));
  }, [locale]);

  // Đổi trang thì đóng menu trên điện thoại
  useEffect(() => setMobileOpen(false), [pathname]);

  const current = NAV_GROUPS.flatMap((g) => g.items.map((item) => ({ group: g.key, item }))).find(({ item }) => isActive(pathname, item));
  const name = user?.displayName || user?.email?.split('@')[0] || 'Admin';
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="admin-canvas flex min-h-dvh text-ink">
      {mobileOpen && <div className="fixed inset-0 z-40 bg-ink/40 backdrop-blur-[2px] lg:hidden" onClick={() => setMobileOpen(false)} />}

      <aside
        className={cn(
          'admin-sidebar fixed inset-y-0 left-0 z-50 flex flex-col overflow-hidden text-white transition-[width,translate] duration-300 lg:sticky lg:top-0 lg:h-dvh',
          collapsed ? 'lg:w-[76px]' : 'lg:w-[264px]',
          mobileOpen ? 'w-[264px] translate-x-0' : 'w-[264px] -translate-x-full lg:translate-x-0',
        )}
      >
        <RiverArt />

        <div className="relative flex h-16 items-center justify-between gap-2 px-4">
          <Link href="/admin/data-studio" className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-linear-to-br from-primary via-[#ff8a4c] to-sun text-lg font-black text-white shadow-[0_8px_20px_-6px_rgb(232_87_42/0.7)]">
              L
            </span>
            {(!collapsed || mobileOpen) && (
              <span className="min-w-0">
                <span className="block truncate text-sm font-extrabold tracking-tight">Locavia Studio</span>
                <span className="block truncate text-[11px] text-white/55">{t('workspace')}</span>
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="grid size-8 cursor-pointer place-items-center rounded-xl text-white/70 hover:bg-white/10 lg:hidden"
            aria-label={t('closeMenu')}
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="relative flex-1 space-y-5 overflow-y-auto px-3 py-3" aria-label={t('workspace')}>
          {NAV_GROUPS.map((group) => (
            <div key={group.key}>
              {!collapsed || mobileOpen ? (
                <p className="px-3 pb-2 text-[10px] font-bold tracking-[0.14em] text-white/35 uppercase">{t(`navGroups.${group.key}`)}</p>
              ) : (
                <span aria-hidden className="mx-auto mb-2 block h-px w-6 bg-white/15" />
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(pathname, item);
                  const label = t(`nav.${item.key}`);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? label : undefined}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[13px] font-semibold transition-colors duration-150',
                          active ? 'bg-white/12 text-white' : 'text-white/65 hover:bg-white/6 hover:text-white',
                        )}
                      >
                        {active && <span aria-hidden className="absolute top-2 bottom-2 -left-3 w-1 rounded-r-full bg-linear-to-b from-sun to-primary" />}
                        <item.Icon className={cn('size-[18px] shrink-0 transition-colors', active ? 'text-sun' : 'text-white/55 group-hover:text-white/85')} />
                        {(!collapsed || mobileOpen) && (
                          <>
                            <span className="truncate">{label}</span>
                            {item.soon && (
                              <span className="ml-auto rounded-pill bg-white/10 px-2 py-0.5 text-[10px] font-bold text-white/55">{t('soon')}</span>
                            )}
                          </>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="relative space-y-2 border-t border-white/10 p-3">
          <div className={cn('flex items-center gap-3 rounded-2xl bg-white/6 p-2', collapsed && !mobileOpen && 'justify-center')}>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br from-sky to-grape text-xs font-extrabold">{initials}</span>
            {(!collapsed || mobileOpen) && (
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold">{name}</span>
                <span className="mt-0.5 inline-flex items-center rounded-pill bg-sun/20 px-1.5 text-[10px] font-bold tracking-wide text-sun">ADMIN</span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-xs font-semibold text-white/55 transition-colors hover:bg-white/6 hover:text-white lg:flex"
            aria-label={t(collapsed ? 'expand' : 'collapse')}
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
            {!collapsed && <span>{t('collapse')}</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line/60 bg-[#fbf7ef]/75 px-4 backdrop-blur-xl lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid size-9 cursor-pointer place-items-center rounded-xl text-ink hover:bg-ink/5 lg:hidden"
              aria-label={t('openMenu')}
            >
              <Menu className="size-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              {current && (
                <>
                  <span className="hidden truncate text-muted sm:inline">{t(`navGroups.${current.group}`)}</span>
                  <ChevronRight className="hidden size-3.5 shrink-0 text-muted/60 sm:block" aria-hidden />
                  <span className="truncate font-bold text-ink">{t(`nav.${current.item.key}`)}</span>
                </>
              )}
            </nav>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {today && (
              <span className="hidden items-center gap-1.5 rounded-pill border border-line bg-card/80 px-3 py-1.5 text-xs font-semibold text-muted capitalize md:flex">
                <CalendarDays className="size-3.5" aria-hidden />
                {today}
              </span>
            )}
            <Link
              href="/"
              className="flex items-center gap-1.5 rounded-pill bg-ink px-3.5 py-2 text-xs font-bold text-white transition-transform hover:-translate-y-px active:translate-y-0"
            >
              <MapIcon className="size-3.5" aria-hidden />
              <span className="hidden sm:inline">{t('openMap')}</span>
              <ArrowUpRight className="size-3.5 opacity-70" aria-hidden />
            </Link>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

/** Hoạ tiết trang trí thanh bên: dòng sông Hàn uốn lượn + cây cầu vòm, rất mờ */
function RiverArt() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-[420px] w-full opacity-60" viewBox="0 0 264 420" preserveAspectRatio="none">
      <defs>
        <linearGradient id="admin-river" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38bdf8" stopOpacity="0" />
          <stop offset="1" stopColor="#38bdf8" stopOpacity="0.28" />
        </linearGradient>
      </defs>
      <path d="M150 0 C 110 90, 210 150, 150 240 S 120 360, 170 420 L 230 420 C 180 360, 190 300, 210 240 S 170 90, 200 0 Z" fill="url(#admin-river)" />
      <path d="M96 300 Q 175 250 262 300" fill="none" stroke="#ffb72b" strokeOpacity="0.35" strokeWidth="3" strokeLinecap="round" />
      <path d="M90 304 L 264 304" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="4" />
    </svg>
  );
}
