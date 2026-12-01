'use client';

import type { ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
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

  if (user === undefined) return <LoaderCircle className="mx-auto mt-20 size-8 animate-spin text-primary" />;
  if (!user || user.role !== Role.Admin) {
    return (
      <div className="px-4 pt-20 text-center">
        <p className="font-semibold">{t('forbidden')}</p>
        {!user && (
          <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonVariants({ className: 'mt-4' })}>
            {t('login')}
          </Link>
        )}
      </div>
    );
  }
  return <>{children}</>;
}
