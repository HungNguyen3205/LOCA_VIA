import type { ReactNode } from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { ContentStatus } from '@locavia/shared';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function DataStudioPageHeader({
  breadcrumb,
  title,
  description,
  actions,
  filters,
}: {
  breadcrumb: string;
  title: string;
  description: string;
  actions?: ReactNode;
  filters?: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-pill bg-primary-soft px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-primary uppercase">
            <span aria-hidden className="size-1.5 rounded-full bg-primary" />
            {breadcrumb}
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-[28px]">{title}</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {filters && <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line/70 bg-card/70 p-2 backdrop-blur-sm">{filters}</div>}
    </div>
  );
}

const METRIC_TONES = {
  primary: 'from-primary/15 to-sun/15 text-primary',
  sun: 'from-sun/25 to-sun/5 text-[#b7791f]',
  sky: 'from-sky/15 to-water/10 text-sky',
  leaf: 'from-leaf/20 to-leaf/5 text-leaf-deep',
  grape: 'from-grape/15 to-berry/10 text-grape',
} as const;

export function DataMetricCard({
  label,
  value,
  hint,
  icon,
  tone = 'primary',
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
  tone?: keyof typeof METRIC_TONES;
}) {
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-line/70 bg-card p-4 shadow-[0_1px_2px_rgb(91_60_20/0.05)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-float">
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-muted">{label}</span>
        {icon && <span className={cn('grid size-9 shrink-0 place-items-center rounded-xl bg-linear-to-br', METRIC_TONES[tone])}>{icon}</span>}
      </div>
      <p className="mt-1 text-[28px] leading-tight font-extrabold tracking-tight text-ink tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-2xl border border-line/70 bg-card p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-xl bg-linear-to-r from-cream/90 via-cream/50 to-cream/90" />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-card/70 px-6 py-14 text-center">
      <div className="grid size-14 place-items-center rounded-2xl bg-linear-to-br from-sun/30 to-primary/15 text-primary">
        <Inbox className="size-6" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-primary/30 bg-primary-soft/40 px-6 py-10 text-center">
      <AlertCircle className="size-6 text-primary" />
      <h3 className="mt-2 text-sm font-semibold text-ink">Không thể tải dữ liệu</h3>
      <p className="mt-1 max-w-md text-xs text-muted">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw className="size-3.5" />
          Thử lại
        </Button>
      )}
    </div>
  );
}

const STATUS_BADGE_MAP: Record<ContentStatus, { label: string; cls: string }> = {
  [ContentStatus.Draft]: { label: 'Bản nháp (DRAFT)', cls: 'bg-cream text-muted border-line' },
  [ContentStatus.Pending]: { label: 'Chờ duyệt (PENDING)', cls: 'bg-sun-soft text-ink border-sun/40' },
  [ContentStatus.Approved]: { label: 'Đã duyệt (APPROVED)', cls: 'bg-leaf-soft text-leaf-deep border-leaf/40' },
  [ContentStatus.Rejected]: { label: 'Từ chối (REJECTED)', cls: 'bg-primary-soft text-primary border-primary/30' },
  [ContentStatus.Hidden]: { label: 'Đã ẩn (HIDDEN)', cls: 'bg-cream-deep text-muted border-line' },
};

export function ReviewStatusLabel({ status }: { status?: ContentStatus }) {
  const cfg = status ? STATUS_BADGE_MAP[status] : STATUS_BADGE_MAP[ContentStatus.Draft];
  return (
    <span className={cn('inline-flex items-center rounded-pill border px-2.5 py-0.5 text-[11px] font-semibold', cfg.cls)}>
      {cfg.label}
    </span>
  );
}
