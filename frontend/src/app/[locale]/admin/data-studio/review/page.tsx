'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  EyeOff,
  MapPin,
  Pencil,
  Plus,
  PlusCircle,
  RefreshCw,
  Save,
  Star,
  Trash2,
  UtensilsCrossed,
  X,
  XCircle,
} from 'lucide-react';
import { Link } from '@/i18n/routing';
import { useDishes } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import {
  DataStudioPageHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '@/components/data-studio/StudioPrimitives';
import { ConfirmDeleteDialog } from '@/components/data-studio/ConfirmDeleteDialog';
import { StudioToast, type ToastMessage } from '@/components/data-studio/StudioToast';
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
  isLocal?: boolean;
  status: PlaceStatus;
  updatedAt: string;
  menu?: { name: string; priceVnd: number | null; isSignature: boolean; itemType?: 'main' | 'side' }[];
}

interface MenuDraftItem {
  id: string;
  name: string;
  priceVnd: string;
  isSignature: boolean;
  itemType: 'main' | 'side';
}

interface PlaceEditFormState {
  name: string;
  address: string;
  district: string;
  lat: string;
  lng: string;
  mealCategory: 'bua-chinh' | 'an-vat' | 'quan-nuoc';
  dishType: string;
  signatureDish: string;
  priceMinVnd: string;
  priceMaxVnd: string;
  openingHoursText: string;
  sourceUrl: string;
  description: string;
  isLocal: boolean;
  menuItems: MenuDraftItem[];
}

const WARDS = [
  'Hòa Khánh',
  'Hải Vân',
  'Liên Chiểu',
  'Cẩm Lệ',
  'Hòa Xuân',
  'Hải Châu',
  'Hòa Cường',
  'Thanh Khê',
  'An Khê',
  'An Hải',
  'Sơn Trà',
  'Ngũ Hành Sơn',
];

type ReviewTab = PlaceStatus | 'INCOMPLETE' | 'ALL';

const TABS: { key: ReviewTab; label: string }[] = [
  { key: 'PENDING', label: 'Chờ duyệt' },
  { key: 'INCOMPLETE', label: 'Cần bổ sung' },
  { key: 'APPROVED', label: 'Đã lên bản đồ' },
  { key: 'HIDDEN', label: 'Đã ẩn' },
  { key: 'REJECTED', label: 'Từ chối' },
  { key: 'ALL', label: 'Tất cả' },
];

function isIncompletePlace(p: AdminPlaceRow): boolean {
  const missingPrice = p.priceMinVnd == null || p.priceMaxVnd == null;
  const hasHours = Boolean(p.openingHours && Object.values(p.openingHours).some((v) => typeof v === 'string' && v.trim().length > 0));
  return missingPrice || !hasHours;
}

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

const fieldInputCls =
  'h-9 w-full rounded-xl border border-line bg-card px-2.5 text-xs text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft';

const createMenuDraftItem = (isSignature = false): MenuDraftItem => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: '',
  priceVnd: '',
  isSignature,
  itemType: 'main',
});

function toMenuDrafts(
  items?: { name: string; priceVnd: number | null; isSignature: boolean; itemType?: 'main' | 'side' }[] | null,
): MenuDraftItem[] {
  if (!items || items.length === 0) return [createMenuDraftItem(true)];
  return items.map((m, idx) => ({
    id: `${idx}-${m.name}-${Math.random().toString(36).slice(2, 6)}`,
    name: m.name,
    priceVnd: m.priceVnd != null ? String(m.priceVnd) : '',
    isSignature: Boolean(m.isSignature),
    itemType: m.itemType === 'side' ? 'side' : 'main',
  }));
}

function parseOptionalInt(raw: string): number | null {
  const cleaned = raw.replace(/[^\d]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

function cleanMenuDrafts(
  rows: MenuDraftItem[],
): { name: string; priceVnd: number | null; isSignature: boolean; itemType: 'main' | 'side' }[] {
  return rows
    .map((m) => ({
      name: m.name.trim(),
      priceVnd: parseOptionalInt(m.priceVnd),
      isSignature: m.isSignature,
      itemType: m.itemType,
    }))
    .filter((m) => m.name.length > 0);
}

function extractCoordsFromPaste(raw: string): { lat: string; lng: string } | null {
  const s = raw.trim();
  if (!s) return null;
  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        return { lat: m[1], lng: m[2] };
      }
    }
  }
  return null;
}

function googleMapsSearchUrl(name: string, address: string): string {
  const q = `${name} ${address}`.trim() || 'Đà Nẵng';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function formatPrice(min: number | null, max: number | null): string {
  if (min == null && max == null) return 'Chưa có';
  const fmt = (n: number) => `${n.toLocaleString('vi-VN')}đ`;
  if (min != null && max != null) return min === max ? fmt(min) : `${fmt(min)} – ${fmt(max)}`;
  return fmt((min ?? max)!);
}

export default function PlaceModerationPage() {
  const dishes = useDishes();
  const [tab, setTab] = useState<ReviewTab>('PENDING');

  useEffect(() => {
    const raw = new URLSearchParams(window.location.search).get('tab')?.toUpperCase();
    if (raw === 'PENDING' || raw === 'INCOMPLETE' || raw === 'APPROVED' || raw === 'HIDDEN' || raw === 'REJECTED' || raw === 'ALL') {
      setTab(raw as ReviewTab);
    }
  }, []);
  const [rows, setRows] = useState<AdminPlaceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const [editingPlaceId, setEditingPlaceId] = useState<string | null>(null);
  const [placeEditForm, setPlaceEditForm] = useState<PlaceEditFormState | null>(null);
  const [placeCoordPaste, setPlaceCoordPaste] = useState('');
  const [placeEditError, setPlaceEditError] = useState<string | null>(null);
  const [savingPlace, setSavingPlace] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminPlaceRow | null>(null);
  const [deletingPlace, setDeletingPlace] = useState(false);

  const showToast = (type: 'success' | 'error', title: string, description?: string) => {
    setToast({ id: Date.now(), type, title, description });
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const q = tab === 'ALL' ? '' : tab === 'INCOMPLETE' ? '?status=APPROVED' : `?status=${tab}`;
      const data = await api<AdminPlaceRow[]>(`/moderation/places${q}`);
      setRows(tab === 'INCOMPLETE' ? data.filter(isIncompletePlace) : data);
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
    setActionError(null);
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
      const okMsg = `Quán "${place.name}" ${verb}.`;
      setNotice(okMsg);
      showToast(
        'success',
        nextStatus === 'APPROVED'
          ? 'Duyệt lên bản đồ thành công'
          : nextStatus === 'REJECTED'
            ? 'Đã từ chối quán'
            : 'Đã ẩn quán khỏi bản đồ',
        okMsg,
      );
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể cập nhật trạng thái quán.';
      setActionError(msg);
      showToast('error', 'Kiểm duyệt thất bại', msg);
    } finally {
      setBusyId(null);
    }
  };

  const openPlaceEditor = (p: AdminPlaceRow) => {
    const hours = p.openingHours ? Object.values(p.openingHours).find(Boolean) ?? '' : '';
    setEditingPlaceId(p.id);
    setPlaceCoordPaste('');
    setPlaceEditError(null);
    setPlaceEditForm({
      name: p.name ?? '',
      address: p.address ?? '',
      district: p.district ?? '',
      lat: p.lat != null ? String(p.lat) : '',
      lng: p.lng != null ? String(p.lng) : '',
      mealCategory: p.mealCategory ?? 'bua-chinh',
      dishType: p.dishType ?? '',
      signatureDish: p.signatureDish ?? '',
      priceMinVnd: p.priceMinVnd != null ? String(p.priceMinVnd) : '',
      priceMaxVnd: p.priceMaxVnd != null ? String(p.priceMaxVnd) : '',
      openingHoursText: hours,
      sourceUrl: '',
      description: p.description ?? '',
      isLocal: Boolean(p.isLocal),
      menuItems: toMenuDrafts(p.menu),
    });
  };

  const savePlaceEdit = async (placeId: string) => {
    if (!placeEditForm) return;
    const name = placeEditForm.name.trim();
    const address = placeEditForm.address.trim();
    const lat = Number(placeEditForm.lat.trim());
    const lng = Number(placeEditForm.lng.trim());
    const cleanedMenu = cleanMenuDrafts(placeEditForm.menuItems);
    const priceMinVnd = parseOptionalInt(placeEditForm.priceMinVnd);
    const priceMaxVnd = parseOptionalInt(placeEditForm.priceMaxVnd);
    const openingHoursText = placeEditForm.openingHoursText.trim();

    if (!name || !address) {
      const msg = 'Vui lòng nhập đầy đủ Tên quán và Địa chỉ.';
      setPlaceEditError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      const msg = 'Vĩ độ (lat) và Kinh độ (lng) không hợp lệ.';
      setPlaceEditError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (!openingHoursText) {
      const msg = 'Vui lòng nhập Giờ mở cửa.';
      setPlaceEditError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (priceMinVnd == null || priceMaxVnd == null) {
      const msg = 'Vui lòng nhập đầy đủ Giá từ và Giá đến (VNĐ).';
      setPlaceEditError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (priceMinVnd > priceMaxVnd) {
      const msg = 'Giá tối thiểu không được lớn hơn giá tối đa.';
      setPlaceEditError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }

    setSavingPlace(true);
    setPlaceEditError(null);
    try {
      await api(`/moderation/places/${placeId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          address,
          district: placeEditForm.district.trim() || undefined,
          lat,
          lng,
          mealCategory: placeEditForm.mealCategory,
          dishType: placeEditForm.dishType.trim() || undefined,
          signatureDish: placeEditForm.signatureDish.trim() || undefined,
          priceMinVnd,
          priceMaxVnd,
          openingHoursText,
          sourceUrl: placeEditForm.sourceUrl.trim() || undefined,
          description: placeEditForm.description.trim() || undefined,
          isLocal: placeEditForm.isLocal,
          menuItems: cleanedMenu.map((m) => ({
            name: m.name,
            priceVnd: m.priceVnd ?? undefined,
            isSignature: m.isSignature,
            itemType: m.itemType,
          })),
        }),
      });
      const okMsg = `Đã cập nhật thông tin quán "${name}".`;
      setNotice(okMsg);
      showToast('success', 'Cập nhật quán thành công', okMsg);
      setEditingPlaceId(null);
      setPlaceEditForm(null);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu thay đổi.';
      setPlaceEditError(msg);
      showToast('error', 'Cập nhật quán thất bại', msg);
    } finally {
      setSavingPlace(false);
    }
  };

  const updatePlaceMenuRow = (id: string, patch: Partial<Omit<MenuDraftItem, 'id'>>) => {
    setPlaceEditForm((prev) => {
      if (!prev) return prev;
      const nextMenu = prev.menuItems.map((row) => (row.id === id ? { ...row, ...patch } : row));
      if ('itemType' in patch || 'priceVnd' in patch) {
        const mainPrices = nextMenu
          .filter((m) => m.itemType !== 'side' && m.name.trim().length > 0)
          .map((m) => parseOptionalInt(m.priceVnd))
          .filter((p): p is number => p != null);
        if (mainPrices.length > 0) {
          return {
            ...prev,
            menuItems: nextMenu,
            priceMinVnd: String(Math.min(...mainPrices)),
            priceMaxVnd: String(Math.max(...mainPrices)),
          };
        }
      }
      return { ...prev, menuItems: nextMenu };
    });
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeletingPlace(true);
    setActionError(null);
    try {
      await api(`/moderation/places/${deleteTarget.id}`, { method: 'DELETE' });
      const okMsg = `Đã xóa vĩnh viễn quán "${deleteTarget.name}".`;
      setNotice(okMsg);
      showToast('success', 'Xóa quán thành công', okMsg);
      if (editingPlaceId === deleteTarget.id) {
        setEditingPlaceId(null);
        setPlaceEditForm(null);
      }
      setDeleteTarget(null);
      await load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể xóa quán ăn.';
      setActionError(msg);
      showToast('error', 'Xóa quán thất bại', msg);
    } finally {
      setDeletingPlace(false);
    }
  };

  return (
    <div className="space-y-5">
      <StudioToast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDeleteDialog
        open={deleteTarget !== null}
        placeName={deleteTarget?.name ?? ''}
        busy={deletingPlace}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />
      <DataStudioPageHeader
        breadcrumb="Kiểm duyệt"
        title="Kiểm duyệt quán ăn lên bản đồ"
        description="Xác nhận, chỉnh sửa hoặc từ chối các quán ăn từ mục Nhập dữ liệu trước khi công khai lên bản đồ Locavia."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('size-3.5', loading && 'animate-spin')} />
              Làm mới
            </Button>
            <Link href="/admin/data-studio/input">
              <Button variant="primary" size="sm">
                <PlusCircle className="size-3.5" />
                Nhập dữ liệu / Nạp file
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

      {actionError && (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-berry/30 bg-berry-soft/70 px-4 py-2.5 text-sm font-semibold text-berry">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            aria-label="Đóng thông báo lỗi"
            className="grid size-6 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-berry/10"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={load} />}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : rows.length === 0 ? (
        <EmptyState
          title={
            tab === 'PENDING'
              ? 'Không có quán nào đang chờ duyệt'
              : tab === 'INCOMPLETE'
                ? 'Tuyệt vời! Tất cả quán đã có đủ giá và giờ mở cửa'
                : 'Chưa có quán nào trong mục này'
          }
          description={
            tab === 'PENDING'
              ? 'Hãy sang mục Nhập dữ liệu để nhập từng quán hoặc dùng chức năng Nạp file (.csv, .json).'
              : tab === 'INCOMPLETE'
                ? 'Không còn quán nào đang công bố bị thiếu thông tin giá hoặc giờ mở cửa.'
                : 'Thử chuyển sang trạng thái khác để xem danh sách.'
          }
          action={
            tab === 'PENDING' ? (
              <Link href="/admin/data-studio/input">
                <Button size="sm" variant="primary">
                  <PlusCircle className="size-3.5" />
                  Sang Nhập dữ liệu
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
            const isEditingCard = editingPlaceId === p.id && placeEditForm !== null;

            return (
              <div key={p.id} className="space-y-4 rounded-2xl border border-line bg-card p-4">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-extrabold text-ink">{p.name}</h3>
                      {p.isLocal && (
                        <span className="rounded-pill border border-primary/40 bg-primary-soft px-2 py-0.5 text-[11px] font-extrabold text-primary">
                          #Local
                        </span>
                      )}
                      <span className={cn('rounded-pill border px-2.5 py-0.5 text-[11px] font-bold', badge.cls)}>
                        {badge.label}
                      </span>
                      {p.mealCategory && MEAL_CAT_LABEL[p.mealCategory] && (
                        <span className="rounded-pill border border-line bg-cream px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                          {MEAL_CAT_LABEL[p.mealCategory]}
                        </span>
                      )}
                      {p.source === 'google_maps_file' && (
                        <span className="rounded-pill border border-water/40 bg-water-soft/60 px-2 py-0.5 text-[10px] font-bold text-sky">
                          Từ file
                        </span>
                      )}
                      {(p.priceMinVnd == null || p.priceMaxVnd == null) && (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-berry/30 bg-berry-soft px-2 py-0.5 text-[10px] font-bold text-berry">
                          <AlertTriangle className="size-3" />
                          Thiếu giá
                        </span>
                      )}
                      {!hours && (
                        <span className="inline-flex items-center gap-1 rounded-pill border border-berry/30 bg-berry-soft px-2 py-0.5 text-[10px] font-bold text-berry">
                          <AlertTriangle className="size-3" />
                          Thiếu giờ mở cửa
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
                              item.itemType === 'side'
                                ? 'border-water/40 bg-water-soft/50 text-sky'
                                : item.isSignature
                                  ? 'border-sun/60 bg-sun-soft/70 text-ink'
                                  : 'border-line bg-cream/50 text-ink/80',
                            )}
                          >
                            {item.itemType === 'side' && <span className="text-[10px] font-bold">[Ăn kèm]</span>}
                            {item.isSignature && item.itemType !== 'side' && <span>★</span>}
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
                    <Button
                      size="sm"
                      variant={tab === 'INCOMPLETE' ? 'primary' : 'outline'}
                      disabled={isBusy}
                      onClick={() => (isEditingCard ? setEditingPlaceId(null) : openPlaceEditor(p))}
                    >
                      <Pencil className="size-3.5" />
                      {isEditingCard ? 'Đóng' : tab === 'INCOMPLETE' ? 'Bổ sung ngay' : 'Sửa'}
                    </Button>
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
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(p)}
                      className="border-berry/30 text-berry hover:bg-berry-soft/60"
                    >
                      <Trash2 className="size-3.5" />
                      Xóa
                    </Button>
                  </div>
                </div>

                {isEditingCard && placeEditForm && (
                  <div className="space-y-3 rounded-xl border border-primary/30 bg-cream/40 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-extrabold text-ink">Chỉnh sửa thông tin quán</p>
                      <a
                        href={googleMapsSearchUrl(placeEditForm.name, placeEditForm.address)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-pill border border-primary/30 bg-primary-soft/60 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary-soft"
                      >
                        <ExternalLink className="size-3" />
                        Tìm trên Google Maps
                      </a>
                    </div>

                    <div className="rounded-xl border border-dashed border-line bg-card/80 p-2.5">
                      <label className="mb-1 block text-[11px] font-bold text-muted">
                        Dán nhanh tọa độ hoặc link Google Maps (tự tách Vĩ độ &amp; Kinh độ)
                      </label>
                      <input
                        type="text"
                        value={placeCoordPaste}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPlaceCoordPaste(val);
                          const coords = extractCoordsFromPaste(val);
                          if (coords) {
                            setPlaceEditForm((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    lat: coords.lat,
                                    lng: coords.lng,
                                    sourceUrl: /^https?:\/\//i.test(val.trim()) ? val.trim() : prev.sourceUrl,
                                  }
                                : prev,
                            );
                            setPlaceEditError(null);
                          }
                        }}
                        placeholder="VD: 16.06520, 108.15230 hoặc link Google Maps"
                        className={fieldInputCls}
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Tên quán *</label>
                        <input
                          type="text"
                          value={placeEditForm.name}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, name: e.target.value } : prev))}
                          className={fieldInputCls}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-[11px] font-bold text-muted">Địa chỉ *</label>
                        <input
                          type="text"
                          value={placeEditForm.address}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, address: e.target.value } : prev))}
                          className={fieldInputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Vĩ độ (lat) *</label>
                        <input
                          type="text"
                          value={placeEditForm.lat}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, lat: e.target.value } : prev))}
                          className={fieldInputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Kinh độ (lng) *</label>
                        <input
                          type="text"
                          value={placeEditForm.lng}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, lng: e.target.value } : prev))}
                          className={fieldInputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Phường</label>
                        <select
                          value={placeEditForm.district}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, district: e.target.value } : prev))}
                          className={fieldInputCls}
                        >
                          <option value="">— Chưa chọn —</option>
                          {WARDS.map((w) => (
                            <option key={w} value={w}>
                              {w}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Phân loại</label>
                        <select
                          value={placeEditForm.mealCategory}
                          onChange={(e) =>
                            setPlaceEditForm((prev) =>
                              prev ? { ...prev, mealCategory: e.target.value as PlaceEditFormState['mealCategory'] } : prev,
                            )
                          }
                          className={fieldInputCls}
                        >
                          <option value="bua-chinh">🍜 Ăn no</option>
                          <option value="an-vat">🍢 Ăn vặt</option>
                          <option value="quan-nuoc">☕ Đồ uống</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Nhóm món (icon)</label>
                        <select
                          value={placeEditForm.dishType}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, dishType: e.target.value } : prev))}
                          className={fieldInputCls}
                        >
                          <option value="">— Mặc định —</option>
                          {dishes.map((d) => (
                            <option key={d.key} value={d.key}>
                              {d.vi}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Món nổi bật</label>
                        <input
                          type="text"
                          value={placeEditForm.signatureDish}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, signatureDish: e.target.value } : prev))}
                          placeholder="VD: Bún đậu mắm tôm"
                          className={fieldInputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Giờ mở cửa *</label>
                        <input
                          type="text"
                          value={placeEditForm.openingHoursText}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, openingHoursText: e.target.value } : prev))}
                          placeholder="VD: 06:00-21:00"
                          className={fieldInputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Giá từ (VNĐ) *</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={placeEditForm.priceMinVnd}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, priceMinVnd: e.target.value } : prev))}
                          className={fieldInputCls}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-muted">Giá đến (VNĐ) *</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={placeEditForm.priceMaxVnd}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, priceMaxVnd: e.target.value } : prev))}
                          className={fieldInputCls}
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3">
                        <label className="mb-1 block text-[11px] font-bold text-muted">Mô tả ngắn</label>
                        <input
                          type="text"
                          value={placeEditForm.description}
                          onChange={(e) => setPlaceEditForm((prev) => (prev ? { ...prev, description: e.target.value } : prev))}
                          placeholder="Mô tả ngắn gọn về quán..."
                          className={fieldInputCls}
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-card/80 px-3 py-2">
                        <span className="text-[11px] font-bold text-ink">
                          Đánh dấu quán chuẩn địa phương (<span className="text-primary">#Local</span>)
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={placeEditForm.isLocal}
                          onClick={() => setPlaceEditForm((prev) => (prev ? { ...prev, isLocal: !prev.isLocal } : prev))}
                          className={cn(
                            'inline-flex h-8 cursor-pointer items-center gap-1 rounded-pill border px-3 text-[11px] font-extrabold transition-colors',
                            placeEditForm.isLocal
                              ? 'border-primary bg-primary text-white'
                              : 'border-line bg-card text-muted hover:border-primary/40 hover:text-ink',
                          )}
                        >
                          #Local {placeEditForm.isLocal ? '· Đang bật' : '· Chưa bật'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2 rounded-xl border border-line bg-card/70 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink">
                          <UtensilsCrossed className="size-3.5 text-primary" />
                          <span>Thực đơn quán (nhập nhiều món)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPlaceEditForm((prev) =>
                              prev ? { ...prev, menuItems: [...prev.menuItems, createMenuDraftItem(false)] } : prev,
                            )
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-pill border border-primary/40 bg-card px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary-soft/50"
                        >
                          <Plus className="size-3" />
                          Thêm món
                        </button>
                      </div>

                      <div className="space-y-1.5">
                        {placeEditForm.menuItems.map((row, idx) => (
                          <div key={row.id} className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1fr_120px_auto_auto_auto]">
                            <input
                              type="text"
                              value={row.name}
                              onChange={(e) => updatePlaceMenuRow(row.id, { name: e.target.value })}
                              placeholder={`Tên món #${idx + 1}`}
                              className={fieldInputCls}
                            />
                            <input
                              type="text"
                              inputMode="numeric"
                              value={row.priceVnd}
                              onChange={(e) => updatePlaceMenuRow(row.id, { priceVnd: e.target.value })}
                              placeholder="Giá (VNĐ)"
                              className={fieldInputCls}
                            />
                            <button
                              type="button"
                              onClick={() => updatePlaceMenuRow(row.id, { isSignature: !row.isSignature })}
                              title="Đánh dấu món nổi bật"
                              className={cn(
                                'inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2.5 text-[11px] font-bold transition-colors',
                                row.isSignature
                                  ? 'border-sun/60 bg-sun-soft text-ink'
                                  : 'border-line bg-card text-muted hover:text-ink',
                              )}
                            >
                              <Star className={cn('size-3', row.isSignature && 'fill-primary text-primary')} />
                              Nổi bật
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updatePlaceMenuRow(row.id, {
                                  itemType: row.itemType === 'side' ? 'main' : 'side',
                                })
                              }
                              title="Đồ ăn kèm / gọi thêm (AI không tính làm món chính)"
                              className={cn(
                                'inline-flex h-9 cursor-pointer items-center justify-center rounded-xl border px-2.5 text-[11px] font-bold transition-colors',
                                row.itemType === 'side'
                                  ? 'border-water/60 bg-water-soft/80 text-sky'
                                  : 'border-line bg-card text-muted hover:text-ink',
                              )}
                            >
                              Ăn kèm
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPlaceEditForm((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        menuItems:
                                          prev.menuItems.length > 1
                                            ? prev.menuItems.filter((m) => m.id !== row.id)
                                            : [createMenuDraftItem(true)],
                                      }
                                    : prev,
                                )
                              }
                              title="Xóa món này"
                              aria-label={`Xóa món #${idx + 1}`}
                              className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl border border-line bg-card text-muted hover:border-berry/40 hover:bg-berry-soft/50 hover:text-berry"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {placeEditError && <p className="text-xs font-semibold text-berry">{placeEditError}</p>}

                    <div className="flex items-center justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={savingPlace}
                        onClick={() => {
                          setEditingPlaceId(null);
                          setPlaceEditForm(null);
                          setPlaceEditError(null);
                        }}
                      >
                        Hủy
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={savingPlace}
                        onClick={() => void savePlaceEdit(p.id)}
                      >
                        <Save className="size-3.5" />
                        {savingPlace ? 'Đang lưu...' : 'Lưu thay đổi'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
