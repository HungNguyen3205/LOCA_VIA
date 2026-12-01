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
    <div className="space-y-4 border-b border-line pb-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-medium text-muted">Data Studio / {breadcrumb}</p>
          <h1 className="mt-1 text-xl font-bold tracking-tight text-ink">{title}</h1>
          <p className="mt-0.5 text-sm text-muted">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {filters && <div className="flex flex-wrap items-center gap-2">{filters}</div>}
    </div>
  );
}

export function DataMetricCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4 shadow-sm">
      <div className="flex items-center justify-between text-xs font-medium text-muted">
        <span>{label}</span>
        {icon}
      </div>
      <p className="mt-2 text-2xl font-bold text-ink">{value}</p>
      {hint && <p className="mt-1 text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-card p-5">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-9 animate-pulse rounded-xl bg-cream/80" />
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
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-card/70 px-6 py-12 text-center">
      <div className="grid size-11 place-items-center rounded-full bg-cream text-muted">
        <Inbox className="size-5" />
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

export function DataQualityIndicator({ score }: { score: number }) {
  const color =
    score >= 80 ? 'bg-leaf text-white' : score >= 50 ? 'bg-sun text-ink' : 'bg-primary text-white';
  return (
    <span
      className={cn('inline-flex items-center rounded-pill px-2 py-0.5 text-[11px] font-semibold', color)}
      title="Điểm đầy đủ cấu trúc dữ liệu (không phải xác suất chính xác thực tế)"
    >
      {score}% đầy đủ
    </span>
  );
}
