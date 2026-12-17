'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, EyeOff, MapPin, PlusCircle, RefreshCw, XCircle } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { useDishes } from '@/components/map/dish-icons';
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

interface AdminPlaceRow {
  id: string;
  name: string;
  address: string;
  district: string | null;
  lat: number | null;
  lng: number | null;
  dishType: string | null;
  mealCategory: 'bua-chinh' | 'an-vat' | 'quan-nuoc' | null;
  signatureDish: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  openingHours: Record<string, string> | null;
  description: string | null;
  source: string | null;
  status: PlaceStatus;
  updatedAt: string;
  menu?: { name: string; priceVnd: number | null; isSignature: boolean }[];
}

const TABS: { key: PlaceStatus | 'ALL'; label: string }[] = [
  { key: 'PENDING', label: 'Chờ duyệt' },
  { key: 'APPROVED', label: 'Đã lên bản đồ' },
  { key: 'HIDDEN', label: 'Đã ẩn' },
  { key: 'REJECTED', label: 'Từ chối' },
  { key: 'ALL', label: 'Tất cả' },
];

const MEAL_CAT_LABEL: Record<string, string> = {
  'bua-chinh': '🍜 Ăn no',
  'an-vat': '🍢 Ăn vặt',
  'quan-nuoc': '☕ Đồ uống',
};

const STATUS_STYLE: Record<PlaceStatus, { label: string; cls: string }> = {
  PENDING: { label: 'Chờ duyệt', cls: 'bg-sun-soft text-ink border-sun/40' },
  APPROVED: { label: 'Đã lên bản đồ', cls: 'bg-leaf-soft text-leaf-deep border-leaf/40' },
  HIDDEN: { label: 'Đã ẩn', cls: 'bg-cream text-muted border-line' },
  REJECTED: { label: 'Từ chối', cls: 'bg-berry-soft text-berry border-berry/30' },
};

function formatPrice(min: number | null, max: number | null): string {
  if (min == null && max == null) return 'Chưa có';
  const fmt = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
  if (min != null && max != null) return min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;
  return fmt((min ?? max)!);
}

export default function PlaceModerationPage() {
  const dishes = useDishes();
  const [tab, setTab] = useState<PlaceStatus | 'ALL'>('PENDING');
  const [rows, setRows] = useState<AdminPlaceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = tab === 'ALL' ? '' : `?status=${tab}`;
      const data = await api<AdminPlaceRow[]>(`/moderation/places${q}`);
      setRows(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải danh sách kiểm duyệt.');
    } finally {
      setLoading(false);
    }
  }, [tab]);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (place: AdminPlaceRow, nextStatus: PlaceStatus) => {
    setBusyId(place.id);
    setError(null);
    setNotice(null);
    try {
      await api(`/moderation/places/${place.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      const verb =
        nextStatus === 'APPROVED'
          ? 'đã được đưa lên bản đồ'
          : nextStatus === 'REJECTED'
            ? 'đã bị từ chối'
            : 'đã được ẩn khỏi bản đồ';
      setNotice(`Quán "${place.name}" ${verb}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể cập nhật trạng thái quán.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <DataStudioPageHeader
        breadcrumb="Kiểm duyệt"
        title="Kiểm duyệt quán ăn lên bản đồ"
        description="Xác nhận các quán ăn mới nhập để công khai lên bản đồ Locavia, hoặc ẩn/từ chối quán chưa đạt."
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
              Làm mới
            </Button>
            <Link href="/admin/data-studio/input">
              <Button variant="primary" size="sm">
                <PlusCircle className="size-3.5" />
                Nhập quán mới
              </Button>
            </Link>
          </div>
        }
      />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              'cursor-pointer rounded-pill border px-3.5 py-1.5 text-xs font-bold transition-colors',
              tab === t.key
                ? 'border-primary bg-primary text-white'
                : 'border-line bg-card text-muted hover:bg-cream hover:text-ink',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div role="status" className="rounded-2xl border border-leaf/40 bg-leaf-soft/70 px-4 py-2.5 text-sm font-semibold text-leaf-deep">
          {notice}
        </div>
      )}

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={tab === 'PENDING' ? 'Không có quán nào đang chờ duyệt' : 'Chưa có quán nào trong mục này'}
          description={
            tab === 'PENDING'
              ? 'Hãy vào mục Nhập dữ liệu để thêm quán ăn mới, quán sẽ xuất hiện ở đây để bạn duyệt lên bản đồ.'
              : 'Thử chuyển sang trạng thái khác để xem danh sách.'
          }
          action={
            tab === 'PENDING' ? (
              <Link href="/admin/data-studio/input">
                <Button size="sm" variant="primary">
                  <PlusCircle className="size-3.5" />
                  Nhập dữ liệu ngay
                </Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-3">
          {rows.map((p) => {
            const badge = STATUS_STYLE[p.status] ?? STATUS_STYLE.PENDING;
            const dishLabel = dishes.find((d) => d.key === p.dishType)?.vi ?? p.dishType ?? 'Chưa phân loại';
            const hours = p.openingHours ? Object.values(p.openingHours).find(Boolean) : null;
            const isBusy = busyId === p.id;

            return (
              <div
                key={p.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-card p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold text-ink">{p.name}</h3>
                    <span className={cn('rounded-pill border px-2.5 py-0.5 text-[11px] font-bold', badge.cls)}>
                      {badge.label}
                    </span>
                    {p.mealCategory && MEAL_CAT_LABEL[p.mealCategory] && (
                      <span className="rounded-pill border border-line bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                        {MEAL_CAT_LABEL[p.mealCategory]}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-muted">
                    {p.address}
                    {p.district ? ` · ${p.district}` : ''}
                  </p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-ink/80">
                    <span>
                      <strong>Món:</strong> {p.signatureDish ? `${p.signatureDish} (${dishLabel})` : dishLabel}
                    </span>
                    <span>
                      <strong>Giá:</strong> {formatPrice(p.priceMinVnd, p.priceMaxVnd)}
                    </span>
                    {hours && (
                      <span>
                        <strong>Giờ:</strong> {hours}
                      </span>
                    )}
                    {p.lat != null && p.lng != null && (
                      <span className="inline-flex items-center gap-1 text-muted">
                        <MapPin className="size-3" />
                        {Number(p.lat).toFixed(5)}, {Number(p.lng).toFixed(5)}
                      </span>
                    )}
                  </div>
                  {p.menu && p.menu.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {p.menu.map((item, idx) => (
                        <span
                          key={`${item.name}-${idx}`}
                          className={cn(
                            'inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium',
                            item.isSignature
                              ? 'border-sun/60 bg-sun-soft/70 text-ink'
                              : 'border-line bg-cream/50 text-ink/80',
                          )}
                        >
                          {item.isSignature && <span>★</span>}
                          <span>{item.name}</span>
                          {item.priceVnd != null && (
                            <span className="text-muted">· {item.priceVnd.toLocaleString('vi-VN')}đ</span>
                          )}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {p.status !== 'APPROVED' && (
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={isBusy}
                      onClick={() => void decide(p, 'APPROVED')}
                    >
                      <Check className="size-3.5" />
                      Duyệt lên bản đồ
                    </Button>
                  )}
                  {p.status === 'PENDING' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => void decide(p, 'REJECTED')}
                    >
                      <XCircle className="size-3.5 text-berry" />
                      Từ chối
                    </Button>
                  )}
                  {p.status === 'APPROVED' && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => void decide(p, 'HIDDEN')}
                    >
                      <EyeOff className="size-3.5 text-muted" />
                      Ẩn khỏi bản đồ
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
