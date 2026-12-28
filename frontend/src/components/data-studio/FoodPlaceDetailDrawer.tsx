'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PlaceDetail, PlaceSummary } from '@locavia/shared';
import { ExternalLink, MapPin, Pencil, Plus, Save, Star, Trash2, UtensilsCrossed, X } from 'lucide-react';
import { useDishes } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import { ReviewStatusLabel } from '@/components/data-studio/StudioPrimitives';
import { ConfirmDeleteDialog } from '@/components/data-studio/ConfirmDeleteDialog';
import { StudioToast, type ToastMessage } from '@/components/data-studio/StudioToast';
import { api } from '@/lib/api/client';
import { dataStudioApi } from '@/lib/api/data-studio';
import { cn } from '@/lib/utils';

type DrawerTab = 'overview' | 'edit' | 'location' | 'menu' | 'photos' | 'quality';

interface MenuDraftItem {
  id: string;
  name: string;
  priceVnd: string;
  isSignature: boolean;
  itemType: 'main' | 'side';
}

interface EditFormState {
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

const fieldInputCls =
  'h-9 w-full rounded-xl border border-line bg-card px-2.5 text-xs text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft';

const createMenuDraftItem = (isSignature = false): MenuDraftItem => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: '',
  priceVnd: '',
  isSignature,
  itemType: 'main',
});

function parseOptionalInt(raw: string): number | null {
  const cleaned = raw.replace(/[^\d]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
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

function buildEditForm(item: PlaceSummary & Partial<PlaceDetail>): EditFormState {
  const hours = item.openingHours
    ? Object.values(item.openingHours).find((v) => typeof v === 'string' && v.trim()) ?? ''
    : '';
  const menuItems: MenuDraftItem[] =
    item.menu && item.menu.length > 0
      ? item.menu.map((m, idx) => ({
          id: `${idx}-${m.name}-${Math.random().toString(36).slice(2, 6)}`,
          name: m.name,
          priceVnd: m.priceVnd != null ? String(m.priceVnd) : '',
          isSignature: Boolean(m.isSignature),
          itemType: m.itemType === 'side' ? 'side' : 'main',
        }))
      : [createMenuDraftItem(true)];

  return {
    name: item.name ?? '',
    address: item.address ?? '',
    district: item.district ?? '',
    lat: item.location?.lat != null ? String(item.location.lat) : '',
    lng: item.location?.lng != null ? String(item.location.lng) : '',
    mealCategory: (item.mealCategory ?? 'bua-chinh') as EditFormState['mealCategory'],
    dishType: item.dishType ?? '',
    signatureDish: item.signatureDish ?? '',
    priceMinVnd: item.priceMinVnd != null ? String(item.priceMinVnd) : '',
    priceMaxVnd: item.priceMaxVnd != null ? String(item.priceMaxVnd) : '',
    openingHoursText: hours,
    sourceUrl: '',
    description: item.description ?? '',
    isLocal: Boolean(item.isLocal),
    menuItems,
  };
}

export function FoodPlaceDetailDrawer({
  placeId,
  initialSummary,
  onClose,
  onSaved,
  onDeleted,
}: {
  placeId: string | null;
  initialSummary?: PlaceSummary | null;
  onClose: () => void;
  onSaved?: () => void;
  onDeleted?: (placeName: string) => void;
}) {
  const dishes = useDishes();
  const [tab, setTab] = useState<DrawerTab>('overview');
  const [detail, setDetail] = useState<(PlaceSummary & Partial<PlaceDetail>) | null>(null);
  const [loading, setLoading] = useState(false);

  const [editForm, setEditForm] = useState<EditFormState | null>(null);
  const [coordPaste, setCoordPaste] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (type: 'success' | 'error', title: string, description?: string) => {
    setToast({ id: Date.now(), type, title, description });
  };

  const fetchDetail = useCallback(
    async (id: string) => {
      setLoading(true);
      try {
        const res = await dataStudioApi.fetchPlaceDetail(id);
        setDetail(res);
        setEditForm(buildEditForm(res));
      } catch {
        const fallback = initialSummary ?? null;
        setDetail(fallback);
        setEditForm(fallback ? buildEditForm(fallback) : null);
      } finally {
        setLoading(false);
      }
    },
    [initialSummary],
  );

  useEffect(() => {
    if (!placeId) return;
    setTab('overview');
    setSaveError(null);
    setCoordPaste('');
    void fetchDetail(placeId);
  }, [placeId, fetchDetail]);

  if (!placeId) return null;
  const item: (PlaceSummary & Partial<PlaceDetail>) | null = detail ?? initialSummary ?? null;

  const missingFields: string[] = [];
  if (!item?.district) missingFields.push('district');
  if (!detail?.openingHours) missingFields.push('opening_hours');
  if (item?.priceMinVnd == null && item?.priceMaxVnd == null) missingFields.push('price_range');
  if (!item?.coverPhoto) missingFields.push('cover_photo');

  const handleSave = async () => {
    if (!editForm) return;
    const name = editForm.name.trim();
    const address = editForm.address.trim();
    const lat = Number(editForm.lat.trim());
    const lng = Number(editForm.lng.trim());
    const priceMinVnd = parseOptionalInt(editForm.priceMinVnd);
    const priceMaxVnd = parseOptionalInt(editForm.priceMaxVnd);
    const openingHoursText = editForm.openingHoursText.trim();
    const cleanedMenu = editForm.menuItems
      .map((m) => ({
        name: m.name.trim(),
        priceVnd: parseOptionalInt(m.priceVnd),
        isSignature: m.isSignature,
        itemType: m.itemType,
      }))
      .filter((m) => m.name.length > 0);

    if (!name || !address) {
      const msg = 'Vui lòng nhập đầy đủ Tên quán và Địa chỉ.';
      setSaveError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      const msg = 'Vĩ độ (lat) và Kinh độ (lng) không hợp lệ.';
      setSaveError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (!openingHoursText) {
      const msg = 'Vui lòng nhập Giờ mở cửa.';
      setSaveError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (priceMinVnd == null || priceMaxVnd == null) {
      const msg = 'Vui lòng nhập đầy đủ Giá từ và Giá đến (VNĐ).';
      setSaveError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }
    if (priceMinVnd > priceMaxVnd) {
      const msg = 'Giá tối thiểu không được lớn hơn giá tối đa.';
      setSaveError(msg);
      showToast('error', 'Lưu thay đổi thất bại', msg);
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      await api(`/moderation/places/${placeId}`, {
        method: 'PUT',
        body: JSON.stringify({
          name,
          address,
          district: editForm.district.trim() || undefined,
          lat,
          lng,
          mealCategory: editForm.mealCategory,
          dishType: editForm.dishType.trim() || undefined,
          signatureDish: editForm.signatureDish.trim() || undefined,
          priceMinVnd,
          priceMaxVnd,
          openingHoursText,
          sourceUrl: editForm.sourceUrl.trim() || undefined,
          description: editForm.description.trim() || undefined,
          isLocal: editForm.isLocal,
          menuItems: cleanedMenu.map((m) => ({
            name: m.name,
            priceVnd: m.priceVnd ?? undefined,
            isSignature: m.isSignature,
            itemType: m.itemType,
          })),
        }),
      });
      showToast('success', 'Cập nhật quán thành công', `Đã lưu thông tin mới cho "${name}".`);
      await fetchDetail(placeId);
      onSaved?.();
      setTab('overview');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu thay đổi.';
      setSaveError(msg);
      showToast('error', 'Cập nhật quán thất bại', msg);
    } finally {
      setSaving(false);
    }
  };

  const updateMenuRow = (id: string, patch: Partial<Omit<MenuDraftItem, 'id'>>) => {
    setEditForm((prev) => {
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
    if (!placeId) return;
    setDeleting(true);
    try {
      const deletedName = item?.name ?? 'Quán ăn';
      await api(`/moderation/places/${placeId}`, { method: 'DELETE' });
      setConfirmDeleteOpen(false);
      onDeleted?.(deletedName);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể xóa quán ăn.';
      showToast('error', 'Xóa quán thất bại', msg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/35 backdrop-blur-[1px]">
      <StudioToast toast={toast} onClose={() => setToast(null)} />
      <ConfirmDeleteDialog
        open={confirmDeleteOpen}
        placeName={item?.name ?? 'quán này'}
        busy={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => void handleDeleteConfirm()}
      />
      <div className="flex h-full w-full max-w-xl flex-col border-l border-line bg-card shadow-2xl">
        <div className="flex items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-mono text-muted">{placeId}</p>
            <h2 className="truncate text-base font-bold text-ink">{item?.name ?? 'Chi tiết quán ăn'}</h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {item && (
              <>
                <Button
                  variant={tab === 'edit' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => {
                    if (!editForm && item) setEditForm(buildEditForm(item));
                    setTab((prev) => (prev === 'edit' ? 'overview' : 'edit'));
                  }}
                >
                  <Pencil className="size-3.5" />
                  {tab === 'edit' ? 'Xem lại' : 'Sửa'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="border-berry/30 text-berry hover:bg-berry-soft/60"
                >
                  <Trash2 className="size-3.5" />
                  Xóa
                </Button>
              </>
            )}
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Đóng">
              <X className="size-4" />
            </Button>
          </div>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-line px-5 pt-2">
          {(
            [
              ['overview', 'Tổng quan'],
              ['edit', 'Chỉnh sửa'],
              ['location', 'Địa chỉ & Vị trí'],
              ['menu', 'Menu & Giá'],
              ['photos', 'Hình ảnh'],
              ['quality', 'Chất lượng'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold cursor-pointer ${
                tab === k ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-4">
          {loading && <p className="text-muted">Đang tải chi tiết từ backend...</p>}
          {!loading && !item && <p className="text-primary">Không tìm thấy thông tin quán.</p>}

          {item && tab === 'overview' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <ReviewStatusLabel status={item.status} />
                {item.isLocal && (
                  <span className="rounded-pill border border-primary/40 bg-primary-soft px-2.5 py-0.5 text-[11px] font-extrabold text-primary">
                    #Local
                  </span>
                )}
              </div>
              <div className="rounded-xl border border-line bg-cream/30 p-4 space-y-2">
                <p><span className="text-muted">Danh mục món:</span> <strong>{item.dishType ?? 'Chưa rõ'}</strong></p>
                <p>
                  <span className="text-muted">Giờ mở cửa:</span>{' '}
                  <strong>
                    {(() => {
                      const vals = item.openingHours
                        ? [...new Set(Object.values(item.openingHours).map((v) => v?.trim()).filter(Boolean))]
                        : [];
                      return vals.length > 0 ? vals.join(' · ') : 'Chưa có thông tin';
                    })()}
                  </strong>
                </p>
                <p><span className="text-muted">Mô tả:</span> {item.description ?? 'Chưa có thông tin'}</p>
              </div>
            </div>
          )}

          {item && tab === 'edit' && editForm && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-ink">Chỉnh sửa thông tin quán</p>
                <a
                  href={googleMapsSearchUrl(editForm.name, editForm.address)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-pill border border-primary/30 bg-primary-soft/60 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary-soft"
                >
                  <ExternalLink className="size-3" />
                  Tìm trên Google Maps
                </a>
              </div>

              <div className="rounded-xl border border-dashed border-line bg-cream/40 p-2.5">
                <label className="mb-1 block text-[11px] font-bold text-muted">
                  Dán nhanh tọa độ hoặc link Google Maps
                </label>
                <input
                  type="text"
                  value={coordPaste}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCoordPaste(val);
                    const coords = extractCoordsFromPaste(val);
                    if (coords) {
                      setEditForm((prev) =>
                        prev
                          ? {
                              ...prev,
                              lat: coords.lat,
                              lng: coords.lng,
                              sourceUrl: /^https?:\/\//i.test(val.trim()) ? val.trim() : prev.sourceUrl,
                            }
                          : prev,
                      );
                      setSaveError(null);
                    }
                  }}
                  placeholder="VD: 16.06520, 108.15230 hoặc link Google Maps"
                  className={fieldInputCls}
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-muted">Tên quán *</label>
                  <input
                    type="text"
                    value={editForm.name}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, name: e.target.value } : p))}
                    className={fieldInputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-muted">Địa chỉ *</label>
                  <input
                    type="text"
                    value={editForm.address}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, address: e.target.value } : p))}
                    className={fieldInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">Vĩ độ (lat) *</label>
                  <input
                    type="text"
                    value={editForm.lat}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, lat: e.target.value } : p))}
                    className={fieldInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">Kinh độ (lng) *</label>
                  <input
                    type="text"
                    value={editForm.lng}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, lng: e.target.value } : p))}
                    className={fieldInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">Phường</label>
                  <select
                    value={editForm.district}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, district: e.target.value } : p))}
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
                    value={editForm.mealCategory}
                    onChange={(e) =>
                      setEditForm((p) => (p ? { ...p, mealCategory: e.target.value as EditFormState['mealCategory'] } : p))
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
                    value={editForm.dishType}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, dishType: e.target.value } : p))}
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
                  <label className="mb-1 block text-[11px] font-bold text-muted">Giờ mở cửa *</label>
                  <input
                    type="text"
                    value={editForm.openingHoursText}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, openingHoursText: e.target.value } : p))}
                    placeholder="VD: 06:00-21:00"
                    className={fieldInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">Giá từ (VNĐ) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editForm.priceMinVnd}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, priceMinVnd: e.target.value } : p))}
                    className={fieldInputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-muted">Giá đến (VNĐ) *</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={editForm.priceMaxVnd}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, priceMaxVnd: e.target.value } : p))}
                    className={fieldInputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-bold text-muted">Mô tả ngắn</label>
                  <input
                    type="text"
                    value={editForm.description}
                    onChange={(e) => setEditForm((p) => (p ? { ...p, description: e.target.value } : p))}
                    placeholder="Mô tả ngắn gọn về quán..."
                    className={fieldInputCls}
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-cream/35 px-3 py-2">
                  <span className="text-[11px] font-bold text-ink">
                    Đánh dấu quán chuẩn địa phương (<span className="text-primary">#Local</span>)
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={editForm.isLocal}
                    onClick={() => setEditForm((p) => (p ? { ...p, isLocal: !p.isLocal } : p))}
                    className={cn(
                      'inline-flex h-8 cursor-pointer items-center gap-1 rounded-pill border px-3 text-[11px] font-extrabold transition-colors',
                      editForm.isLocal
                        ? 'border-primary bg-primary text-white'
                        : 'border-line bg-card text-muted hover:border-primary/40 hover:text-ink',
                    )}
                  >
                    #Local {editForm.isLocal ? '· Đang bật' : '· Chưa bật'}
                  </button>
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-line bg-cream/35 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-ink">
                    <UtensilsCrossed className="size-3.5 text-primary" />
                    <span>Thực đơn quán (nhiều món)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditForm((prev) =>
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
                  {editForm.menuItems.map((row, idx) => (
                    <div key={row.id} className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1fr_100px_auto_auto_auto]">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateMenuRow(row.id, { name: e.target.value })}
                        placeholder={`Tên món #${idx + 1}`}
                        className={fieldInputCls}
                      />
                      <input
                        type="text"
                        inputMode="numeric"
                        value={row.priceVnd}
                        onChange={(e) => updateMenuRow(row.id, { priceVnd: e.target.value })}
                        placeholder="Giá (VNĐ)"
                        className={fieldInputCls}
                      />
                      <button
                        type="button"
                        onClick={() => updateMenuRow(row.id, { isSignature: !row.isSignature })}
                        title="Đánh dấu món nổi bật"
                        className={cn(
                          'inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-xl border px-2 text-[11px] font-bold transition-colors',
                          row.isSignature ? 'border-sun/60 bg-sun-soft text-ink' : 'border-line bg-card text-muted hover:text-ink',
                        )}
                      >
                        <Star className={cn('size-3', row.isSignature && 'fill-primary text-primary')} />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateMenuRow(row.id, {
                            itemType: row.itemType === 'side' ? 'main' : 'side',
                          })
                        }
                        title="Đồ ăn kèm / gọi thêm (AI không tính làm món chính)"
                        className={cn(
                          'inline-flex h-9 cursor-pointer items-center justify-center rounded-xl border px-2 text-[11px] font-bold transition-colors',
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
                          setEditForm((prev) =>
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

              {saveError && <p className="text-xs font-semibold text-berry">{saveError}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => setTab('overview')}>
                  Hủy
                </Button>
                <Button type="button" size="sm" variant="primary" disabled={saving} onClick={() => void handleSave()}>
                  <Save className="size-3.5" />
                  {saving ? 'Đang lưu...' : 'Lưu thay đổi'}
                </Button>
              </div>
            </div>
          )}

          {item && tab === 'location' && (
            <div className="rounded-xl border border-line bg-cream/30 p-4 space-y-2">
              <p><span className="text-muted">Địa chỉ:</span> {item.address}</p>
              <p><span className="text-muted">Phường / Khu vực:</span> {item.district ?? 'Chưa rõ'}</p>
              <p className="flex items-center gap-1 font-mono">
                <MapPin className="size-3.5 text-primary" />
                {item.location ? `${item.location.lat}, ${item.location.lng}` : 'Chưa có tọa độ'}
              </p>
            </div>
          )}

          {item && tab === 'menu' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-line bg-cream/30 p-4">
                <p>
                  <span className="text-muted">Khoảng giá:</span>{' '}
                  {item.priceMinVnd != null || item.priceMaxVnd != null
                    ? `${new Intl.NumberFormat('vi-VN').format(item.priceMinVnd ?? 0)} – ${new Intl.NumberFormat('vi-VN').format(item.priceMaxVnd ?? 0)} ₫`
                    : 'Chưa có thông tin'}
                </p>
              </div>
              {item.menu && item.menu.length > 0 ? (
                <ul className="divide-y divide-line rounded-xl border border-line bg-card px-4">
                  {item.menu.map((m, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="flex items-center gap-1.5">
                        <span>{m.name}</span>
                        {m.itemType === 'side' && (
                          <span className="rounded-pill bg-water-soft/70 px-2 py-0.5 text-[10px] font-bold text-sky">
                            Ăn kèm
                          </span>
                        )}
                      </span>
                      <span className="font-semibold">
                        {m.priceVnd ? `${new Intl.NumberFormat('vi-VN').format(m.priceVnd)} ₫` : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">Chưa có danh sách món ăn chi tiết trong menu_items.</p>
              )}
            </div>
          )}

          {item && tab === 'photos' && (
            <div className="rounded-xl border border-dashed border-line p-6 text-center text-muted">
              {item.photos && item.photos.length > 0
                ? `${item.photos.length} hình ảnh đã lưu.`
                : 'Chưa có hình ảnh nào được lưu trong place_photos.'}
            </div>
          )}

          {item && tab === 'quality' && (
            <div className="rounded-xl border border-line bg-cream/30 p-4 space-y-2">
              <p className="font-semibold text-ink">Các trường còn thiếu:</p>
              <p className="text-muted">
                {missingFields.length > 0 ? missingFields.join(', ') : 'Đầy đủ các trường cơ bản.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
