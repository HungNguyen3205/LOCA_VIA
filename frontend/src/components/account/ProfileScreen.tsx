'use client';

import { Database, LoaderCircle, LogIn, LogOut, ShieldCheck, UserPlus } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Role } from '@locavia/shared';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

/** Hồ sơ: trạng thái đăng nhập, đổi ngôn ngữ, lối vào trang kiểm duyệt (admin) */
export function ProfileScreen() {
  const t = useTranslations('profile');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-dvh bg-cream px-4 pt-[max(20px,env(safe-area-inset-top))] pb-32">
      <h1 className="text-2xl font-extrabold">{t('title')}</h1>
      <section className="mt-5 rounded-[24px] bg-card p-5 shadow-float">
        {user === undefined ? (
          <LoaderCircle className="mx-auto size-7 animate-spin text-primary" />
        ) : user ? (
          <>
            <p className="text-lg font-bold">{user.displayName || user.email}</p>
            <p className="text-sm text-muted">{user.email}</p>
            {user.role === Role.Admin && (
              <Link href="/admin/moderation" className={cn(buttonVariants({ variant: 'secondary' }), 'mt-4 w-full')}>
                <ShieldCheck />
                {t('moderation')}
              </Link>
            )}
            {user.role === Role.Admin && (
              <Link href="/admin/data-studio" className={cn(buttonVariants({ variant: 'secondary' }), 'mt-2 w-full')}>
                <Database />
                {t('dataStudio')}
              </Link>
            )}
            <Button variant="outline" className="mt-3 w-full" onClick={logout}>
              <LogOut />
              {t('logout')}
            </Button>
          </>
        ) : (
          <div className="text-center">
            <Illustration name="traveler" className="mx-auto size-24" emojiClassName="text-6xl" />
            <p className="mt-2 text-sm text-muted">{t('guest')}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link href="/login?next=%2Fprofile" className={cn(buttonVariants(), 'min-w-0 px-3')}>
                <LogIn />
                {t('login')}
              </Link>
              <Link href="/register?next=%2Fprofile" className={cn(buttonVariants({ variant: 'outline' }), 'min-w-0 px-3')}>
                <UserPlus />
                {t('register')}
              </Link>
            </div>
          </div>
        )}
      </section>
      <section className="mt-4 rounded-[24px] bg-card p-5 shadow-float">
        <p className="text-sm font-semibold">{t('language')}</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          {(['vi', 'en'] as const).map((l) => (
            <Button key={l} variant={l === locale ? 'primary' : 'soft'} onClick={() => router.replace(pathname, { locale: l })} aria-pressed={l === locale}>
              {l === 'vi' ? 'Tiếng Việt' : 'English'}
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
