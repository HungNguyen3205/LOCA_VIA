'use client';

import { useState } from 'react';
import { ArrowLeft, LoaderCircle, LogIn, UserPlus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/routing';
import { Button, buttonVariants } from '@/components/ui/button';
import { Illustration } from '@/components/ui/illustration';
import { ApiError } from '@/lib/api/client';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

/** Chỉ cho quay lại đường dẫn nội bộ (chống chuyển hướng sang trang lạ) */
export function safeNext(next?: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

/** Đăng nhập / đăng ký bằng email + mật khẩu (FR-01). Xong → quay lại trang trước (`next`). */
export function AuthScreen({ mode, next }: { mode: 'login' | 'register'; next?: string }) {
  const t = useTranslations('auth');
  const router = useRouter();
  const { login, register } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const target = safeNext(next);
  const other = mode === 'login' ? 'register' : 'login';

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mode === 'login') await login({ email, password });
      else await register({ email, password, displayName: displayName.trim() || undefined });
      router.replace(target);
    } catch (err) {
      const code = err instanceof ApiError ? (err.isNetwork ? 'NETWORK' : err.status === 429 ? 'RATE_LIMITED' : err.code) : null;
      const known = ['INVALID_CREDENTIALS', 'EMAIL_TAKEN', 'ACCOUNT_LOCKED', 'NETWORK', 'RATE_LIMITED'];
      setError(t(`errors.${known.includes(code ?? '') ? code : err instanceof ApiError && err.status === 400 ? 'INVALID_INPUT' : 'UNKNOWN'}`));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh bg-linear-to-b from-primary-soft via-cream to-cream px-4 pt-[max(16px,env(safe-area-inset-top))] pb-32">
      <Link href="/" className={cn(buttonVariants({ variant: 'outline', size: 'icon' }))} aria-label={t('back')}>
        <ArrowLeft />
      </Link>
      <section className="glass mx-auto mt-4 max-w-md rounded-[28px] p-5 shadow-float">
        <Illustration name="traveler" className="mx-auto size-28" emojiClassName="text-7xl" />
        <h1 className="mt-3 text-center text-2xl font-extrabold">{t(mode === 'login' ? 'loginTitle' : 'registerTitle')}</h1>
        <p className="mt-1 text-center text-sm text-muted">{t('why')}</p>

        <form onSubmit={submit} className="mt-5 space-y-3" noValidate={false}>
          {mode === 'register' && (
            <Field label={t('displayName')} hint={t('displayNameHint')}>
              <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} maxLength={60} autoComplete="nickname" className={inputCls} />
            </Field>
          )}
          <Field label={t('email')}>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              inputMode="email"
              className={inputCls}
            />
          </Field>
          <Field label={t('password')} hint={mode === 'register' ? t('passwordHint') : undefined}>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              className={inputCls}
            />
          </Field>
          {error && (
            <p role="alert" className="rounded-2xl bg-primary-soft px-4 py-3 text-sm font-medium">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? <LoaderCircle className="animate-spin" /> : mode === 'login' ? <LogIn /> : <UserPlus />}
            {t(mode === 'login' ? 'loginButton' : 'registerButton')}
          </Button>
        </form>
        <p className="mt-4 text-center text-sm">
          {t(mode === 'login' ? 'noAccount' : 'haveAccount')}{' '}
          <Link href={`/${other}${next ? `?next=${encodeURIComponent(target)}` : ''}`} className="font-bold text-primary underline-offset-2 hover:underline">
            {t(other === 'login' ? 'loginLink' : 'registerLink')}
          </Link>
        </p>
      </section>
    </div>
  );
}

const inputCls =
  'mt-1 h-12 w-full rounded-2xl border-2 border-line bg-card px-4 text-base outline-none focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/20';

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      {children}
      {hint && <span className="mt-1 block text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}
