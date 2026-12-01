'use client';

import { useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  CopyCheck,
  FileUp,
  History,
  LayoutDashboard,
  Menu,
  ShieldAlert,
  Store,
  UploadCloud,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/routing';
import { cn } from '@/lib/utils';

const STUDIO_NAV = [
  { href: '/admin/data-studio', key: 'overview', Icon: LayoutDashboard, exact: true },
  { href: '/admin/data-studio/collector', key: 'collector', Icon: UploadCloud },
  { href: '/admin/data-studio/imports', key: 'imports', Icon: FileUp },
  { href: '/admin/data-studio/places', key: 'places', Icon: Store },
  { href: '/admin/data-studio/review', key: 'review', Icon: CheckSquare },
  { href: '/admin/data-studio/duplicates', key: 'duplicates', Icon: CopyCheck },
  { href: '/admin/data-studio/history', key: 'history', Icon: History },
] as const;

export function StudioShell({ children }: { children: ReactNode }) {
  const t = useTranslations('dataStudio');
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-dvh bg-cream/40 text-ink">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-ink/30 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-line bg-card transition-all duration-200 lg:static',
          collapsed ? 'lg:w-[72px]' : 'lg:w-[250px]',
          mobileOpen ? 'w-[250px] translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-line px-3.5">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary text-xs font-extrabold text-white">
              LV
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-ink">{t('brand')}</p>
                <p className="truncate text-[10px] text-muted">Admin Workspace</p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:grid size-7 place-items-center rounded-lg text-muted hover:bg-cream hover:text-ink cursor-pointer"
            aria-label="Thu gọn hoặc mở rộng thanh bên"
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden grid size-7 place-items-center rounded-lg text-muted hover:bg-cream"
            aria-label="Đóng menu"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4" aria-label={t('navGroup')}>
          {!collapsed && (
            <p className="px-2.5 pb-1.5 text-[10px] font-bold tracking-wider text-muted uppercase">
              {t('navGroup')}
            </p>
          )}
          {STUDIO_NAV.map((item) => {
            const active =
              'exact' in item && item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
            const Icon = item.Icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? t(`nav.${item.key}`) : undefined}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                  active
                    ? 'bg-primary-soft text-primary'
                    : 'text-ink/80 hover:bg-cream hover:text-ink',
                )}
              >
                <Icon className="size-4 shrink-0" />
                {!collapsed && <span className="truncate">{t(`nav.${item.key}`)}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-line p-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-muted hover:bg-cream hover:text-ink"
          >
            <ArrowLeft className="size-4 shrink-0" />
            {!collapsed && <span>{t('backToMap')}</span>}
          </Link>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-card/95 px-4 backdrop-blur-sm lg:px-6">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5 text-ink hover:bg-cream"
              aria-label="Mở điều hướng"
            >
              <Menu className="size-5" />
            </button>
            <span className="text-xs font-medium text-muted">{t('subtitle')}</span>
          </div>

          <div
            className="flex items-center gap-1.5 rounded-pill border border-sun/40 bg-sun-soft px-3 py-1 text-[11px] font-semibold text-ink"
            title="AuthGuard JWT chưa hoàn thiện ở backend — chỉ dùng trong môi trường phát triển nội bộ"
          >
            <ShieldAlert className="size-3.5 text-primary" />
            <span className="hidden sm:inline">Dev Local (Chưa bật AuthGuard JWT)</span>
            <span className="sm:hidden">Dev Local</span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
