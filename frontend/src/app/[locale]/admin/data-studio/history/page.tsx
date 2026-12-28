'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, EyeOff, FileUp, History, PlusCircle, RefreshCw, Search, XCircle } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import {
  DataStudioPageHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '@/components/data-studio/StudioPrimitives';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

type PlaceStatus = 'PENDING' | 'APPROVED' | 'HIDDEN' | 'REJECTED';

interface ImportedPlaceRow {
  id: string;
  name: string;
  address: string;
  district: string | null;
  source: string | null;
  status: PlaceStatus;
  createdAt?: string;
  updatedAt: string;
}

type StatusFilter = 'ALL' | 'PENDING' | 'APPROVED';

const STATUS_BADGE: Record<PlaceStatus, { label: string; cls: string; Icon: typeof CheckCircle2 }> = {
  PENDING: {
    label: 'Kiểm duyệt',
    cls: 'border-sun/50 bg-sun-soft text-ink',
    Icon: Clock,
  },
  APPROVED: {
    label: 'Thành công',
    cls: 'border-leaf/40 bg-leaf-soft text-leaf-deep',
    Icon: CheckCircle2,
  },
  HIDDEN: {
    label: 'Đã ẩn',
    cls: 'border-line bg-cream text-muted',
    Icon: EyeOff,
  },
  REJECTED: {
    label: 'Từ chối',
    cls: 'border-berry/30 bg-berry-soft text-berry',
    Icon: XCircle,
  },
};

/** Lấy chuỗi ngày YYYY-MM-DD theo giờ Việt Nam (Asia/Ho_Chi_Minh) */
function toVnDateKey(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${day}`;
}

function formatVnDateHeading(dateKey: string): string {
  const [y, m, d] = dateKey.split('-');
  if (!y || !m || !d) return dateKey;
  return `Ngày ${d}/${m}/${y}`;
}

export default function ImportHistoryPage() {
  const [rows, setRows] = useState<ImportedPlaceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>(() => toVnDateKey(new Date()));
  const [allTime, setAllTime] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api<ImportedPlaceRow[]>('/moderation/places');
      // Chỉ giữ các quán do Admin nhập tay hoặc nạp hợp lệ từ file
      const imported = data
        .filter((p) => p.source === 'admin_manual' || p.source === 'google_maps_file')
        .sort((a, b) => {
          const ta = new Date(a.createdAt ?? a.updatedAt).getTime();
          const tb = new Date(b.createdAt ?? b.updatedAt).getTime();
          return tb - ta;
        });
      setRows(imported);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lịch sử nhập.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rowsInRange = useMemo(() => {
    if (allTime || !selectedDate) return rows;
    return rows.filter((r) => toVnDateKey(r.createdAt ?? r.updatedAt) === selectedDate);
  }, [rows, allTime, selectedDate]);

  const counts = useMemo(
    () => ({
      all: rowsInRange.length,
      pending: rowsInRange.filter((r) => r.status === 'PENDING').length,
      approved: rowsInRange.filter((r) => r.status === 'APPROVED').length,
    }),
    [rowsInRange],
  );

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rowsInRange.filter((r) => {
      if (filter !== 'ALL' && r.status !== filter) return false;
      if (q) {
        const hay = `${r.name} ${r.address} ${r.district ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rowsInRange, filter, search]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, ImportedPlaceRow[]>();
    for (const item of visible) {
      const key = toVnDateKey(item.createdAt ?? item.updatedAt);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [visible]);

  return (
    <div className="space-y-5">
      <DataStudioPageHeader
        breadcrumb="Lịch sử nhập"
        title="Lịch sử nhập quán ăn"
        description="Xem các quán bạn đã nhập tay hoặc nạp hợp lệ từ file theo từng ngày hoặc từ trước đến nay."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
              Làm mới
            </Button>
            <Link href="/admin/data-studio/input">
              <Button variant="primary" size="sm">
                <PlusCircle className="size-3.5" />
                Nhập dữ liệu
              </Button>
            </Link>
          </div>
        }
        filters={
          <div className="flex w-full flex-col gap-2.5">
            {/* Hàng 1: Chọn ngày (lịch) + nút Từ trước đến nay + tìm kiếm */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <Calendar className="pointer-events-none absolute left-3 size-3.5 text-primary" />
                <input
                  type="date"
                  aria-label="Chọn ngày xem lịch sử nhập"
                  value={selectedDate}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedDate(next);
                    if (next) setAllTime(false);
                  }}
                  className={cn(
                    'h-9 cursor-pointer rounded-xl border bg-card pl-8 pr-3 text-xs font-semibold text-ink focus:border-primary focus:outline-none',
                    !allTime ? 'border-primary ring-2 ring-primary-soft' : 'border-line text-muted',
                  )}
                />
              </div>

              <button
                type="button"
                onClick={() => setAllTime((v) => !v)}
                className={cn(
                  'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold transition-colors',
                  allTime
                    ? 'border-primary bg-primary text-white shadow-xs'
                    : 'border-line bg-card text-ink hover:border-primary/40 hover:bg-cream',
                )}
              >
                <History className="size-3.5" />
                Từ trước đến nay ({rows.length})
              </button>

              <div className="relative min-w-[200px] flex-1 max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm theo tên quán, địa chỉ, phường..."
                  className="h-9 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-xs focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            {/* Hàng 2: Lọc trạng thái */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['ALL', `Tất cả (${counts.all})`],
                  ['PENDING', `Kiểm duyệt (${counts.pending})`],
                  ['APPROVED', `Thành công (${counts.approved})`],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={cn(
                    'cursor-pointer rounded-pill border px-3 py-1.5 text-xs font-bold transition-colors',
                    filter === key
                      ? 'border-primary bg-primary text-white'
                      : 'border-line bg-card text-muted hover:bg-cream hover:text-ink',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : visible.length === 0 ? (
        <EmptyState
          title={
            allTime
              ? 'Chưa có quán nào trong lịch sử nhập'
              : `Không có quán nào được nhập trong ${formatVnDateHeading(selectedDate)}`
          }
          description={
            allTime
              ? 'Khi bạn nhập tay quán mới hoặc nạp file hợp lệ vào Kiểm duyệt, quán sẽ tự động hiện ở đây.'
              : 'Thử chọn ngày khác trên lịch hoặc bấm "Từ trước đến nay" để xem toàn bộ lịch sử.'
          }
          action={
            !allTime && rows.length > 0 ? (
              <Button size="sm" variant="outline" onClick={() => setAllTime(true)}>
                <History className="size-3.5" />
                Xem từ trước đến nay ({rows.length})
              </Button>
            ) : (
              <Link href="/admin/data-studio/input">
                <Button size="sm" variant="primary">
                  <PlusCircle className="size-3.5" />
                  Sang Nhập dữ liệu
                </Button>
              </Link>
            )
          }
        />
      ) : (
        <div className="space-y-5">
          {groupedByDate.map(([dateKey, items]) => (
            <section key={dateKey} className="space-y-2.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-pill border border-line bg-cream/70 px-3 py-1 text-xs font-extrabold text-ink">
                  <Calendar className="size-3.5 text-primary" />
                  {formatVnDateHeading(dateKey)}
                </span>
                <span className="text-xs font-semibold text-muted">{items.length} quán</span>
              </div>

              <div className="space-y-2">
                {items.map((p) => {
                  const badge = STATUS_BADGE[p.status] ?? STATUS_BADGE.PENDING;
                  const StatusIcon = badge.Icon;
                  const isFromFile = p.source === 'google_maps_file';
                  const timeText = new Date(p.createdAt ?? p.updatedAt).toLocaleTimeString('vi-VN', {
                    timeZone: 'Asia/Ho_Chi_Minh',
                    hour: '2-digit',
                    minute: '2-digit',
                  });

                  return (
                    <div
                      key={p.id}
                      className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-card px-4 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-extrabold text-ink">{p.name}</h3>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-pill border px-2 py-0.5 text-[10px] font-bold',
                              isFromFile
                                ? 'border-water/40 bg-water-soft/60 text-sky'
                                : 'border-line bg-cream text-muted',
                            )}
                          >
                            {isFromFile ? <FileUp className="size-3" /> : <PlusCircle className="size-3" />}
                            {isFromFile ? 'Nạp file' : 'Nhập tay'}
                          </span>
                        </div>
                        <p className="text-xs text-muted">
                          {p.address}
                          {p.district ? ` · ${p.district}` : ''} · <span className="text-ink/70">{timeText}</span>
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {p.status === 'PENDING' ? (
                          <Link
                            href="/admin/data-studio/review"
                            title="Đi tới mục Kiểm duyệt để duyệt quán này"
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-xs font-extrabold transition-all hover:brightness-95',
                              badge.cls,
                            )}
                          >
                            <StatusIcon className="size-3.5" />
                            {badge.label}
                          </Link>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-pill border px-3 py-1 text-xs font-extrabold',
                              badge.cls,
                            )}
                          >
                            <StatusIcon className="size-3.5" />
                            {badge.label}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
