'use client';

import type { ReactNode } from 'react';
import { LoaderCircle, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Role } from '@locavia/shared';
import { Link, usePathname } from '@/i18n/routing';
import { buttonVariants } from '@/components/ui/button';
import { useAuth } from '@/lib/auth';

/**
 * Cổng giao diện cho khu quản trị: chỉ hiện nội dung khi đã đăng nhập tài khoản ADMIN.
 * Chỉ là lớp hiển thị – quyền thật luôn do backend kiểm tra (AuthGuard + @Roles(ADMIN)).
 */
export function AdminGate({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const { user } = useAuth();
  const pathname = usePathname();

  if (user === undefined) {
    return (
      <div className="admin-canvas grid min-h-dvh place-items-center">
        <LoaderCircle className="size-8 animate-spin text-primary" />
      </div>
    );
  }
  if (!user || user.role !== Role.Admin) {
    return (
      <div className="admin-canvas grid min-h-dvh place-items-center px-4">
        <div className="w-full max-w-sm rounded-[28px] border border-line/70 bg-card p-8 text-center shadow-float">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-linear-to-br from-primary to-sun text-white">
            <Lock className="size-6" aria-hidden />
          </span>
          <p className="mt-4 text-lg font-extrabold tracking-tight">Locavia Studio</p>
          <p className="mt-1 text-sm text-muted">{t('forbidden')}</p>
          {!user && (
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonVariants({ className: 'mt-5 w-full' })}>
              {t('login')}
            </Link>
          )}
        </div>
      </div>
    );
  }
  return <>{children}</>;
}
