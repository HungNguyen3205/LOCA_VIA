'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, FileUp, MapPin, Plus, PlusCircle, Star, Trash2, UtensilsCrossed } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { useDishes } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import { DataStudioPageHeader } from '@/components/data-studio/StudioPrimitives';
import { ImportPlacesPanel } from '@/components/data-studio/ImportPlacesPanel';
import { StudioToast, type ToastMessage } from '@/components/data-studio/StudioToast';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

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

interface MenuDraftRow {
  id: string;
  name: string;
  priceVnd: string;
  isSignature: boolean;
  itemType: 'main' | 'side';
}

const createMenuRow = (isSignature = false): MenuDraftRow => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: '',
  priceVnd: '',
  isSignature,
  itemType: 'main',
});

const INITIAL = {
  name: '',
  address: '',
  district: 'Hải Châu',
  lat: '',
  lng: '',
  mealCategory: 'bua-chinh' as 'bua-chinh' | 'an-vat' | 'quan-nuoc',
  dishType: 'mi-quang',
  priceMinVnd: '',
  priceMaxVnd: '',
  openingHoursText: '',
  sourceUrl: '',
  description: '',
  isLocal: false,
};

const inputCls =
  'h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft';

export default function ManualPlaceInputPage() {
  const dishes = useDishes();
  const [form, setForm] = useState(INITIAL);
  const [dishMenuOpen, setDishMenuOpen] = useState(false);
  const dishPickerRef = useRef<HTMLDivElement | null>(null);
  const [menuRows, setMenuRows] = useState<MenuDraftRow[]>(() => [createMenuRow(true)]);

  useEffect(() => {
    if (!dishMenuOpen) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (dishPickerRef.current && !dishPickerRef.current.contains(ev.target as Node)) {
        setDishMenuOpen(false);
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setDishMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [dishMenuOpen]);
  const [coordPaste, setCoordPaste] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; name: string } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importedSummary, setImportedSummary] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = (type: 'success' | 'error', title: string, description?: string) => {
    setToast({ id: Date.now(), type, title, description });
  };

  const setField = <K extends keyof typeof INITIAL>(key: K, value: (typeof INITIAL)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateMenuRow = (id: string, patch: Partial<Omit<MenuDraftRow, 'id'>>) => {
    setMenuRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const addMenuRow = () => {
    setMenuRows((prev) => [...prev, createMenuRow(false)]);
  };

  const removeMenuRow = (id: string) => {
    setMenuRows((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : [createMenuRow(true)]));
  };

  const handleCoordPaste = (raw: string) => {
    setCoordPaste(raw);
    const match = raw.match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
    if (match) {
      setForm((prev) => ({ ...prev, lat: match[1], lng: match[2] }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setCreated(null);

    const lat = Number(form.lat);
    const lng = Number(form.lng);
    if (!form.name.trim() || !form.address.trim()) {
      const msg = 'Vui lòng nhập đầy đủ Tên quán và Địa chỉ.';
      setError(msg);
      showToast('error', 'Nhập dữ liệu thất bại', msg);
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      const msg = 'Vĩ độ (lat) và Kinh độ (lng) không hợp lệ.';
      setError(msg);
      showToast('error', 'Nhập dữ liệu thất bại', msg);
      return;
    }

    const parsedMenu: { name: string; priceVnd?: number; isSignature: boolean; itemType: 'main' | 'side' }[] = [];
    for (const row of menuRows) {
      const dishName = row.name.trim();
      if (!dishName) continue;
      const rawPrice = row.priceVnd.trim();
      if (rawPrice) {
        const p = Number(rawPrice);
        if (!Number.isInteger(p) || p < 0) {
          const msg = `Giá món "${dishName}" phải là số nguyên không âm (VNĐ).`;
          setError(msg);
          showToast('error', 'Nhập dữ liệu thất bại', msg);
          return;
        }
        parsedMenu.push({ name: dishName, priceVnd: p, isSignature: row.isSignature, itemType: row.itemType });
      } else {
        parsedMenu.push({ name: dishName, isSignature: row.isSignature, itemType: row.itemType });
      }
    }

    const priceMin = form.priceMinVnd.trim() ? Number(form.priceMinVnd) : undefined;
    const priceMax = form.priceMaxVnd.trim() ? Number(form.priceMaxVnd) : undefined;
    if (priceMin === undefined || priceMax === undefined) {
      const msg = 'Vui lòng nhập đầy đủ Giá từ và Giá đến (VNĐ).';
      setError(msg);
      showToast('error', 'Nhập dữ liệu thất bại', msg);
      return;
    }
    if (
      !Number.isInteger(priceMin) ||
      priceMin < 0 ||
      !Number.isInteger(priceMax) ||
      priceMax < 0
    ) {
      const msg = 'Khoảng giá phải là số nguyên không âm (VNĐ).';
      setError(msg);
      showToast('error', 'Nhập dữ liệu thất bại', msg);
      return;
    }
    if (priceMin > priceMax) {
      const msg = 'Giá tối thiểu không được lớn hơn giá tối đa.';
      setError(msg);
      showToast('error', 'Nhập dữ liệu thất bại', msg);
      return;
    }
    if (!form.openingHoursText.trim()) {
      const msg = 'Vui lòng nhập Giờ mở cửa của quán.';
      setError(msg);
      showToast('error', 'Nhập dữ liệu thất bại', msg);
      return;
    }

    setSubmitting(true);
    try {
      const res = await api<{ id: string; name: string; status: string }>('/moderation/places', {
        method: 'POST',
        body: JSON.stringify({
          name: form.name.trim(),
          address: form.address.trim(),
          district: form.district || undefined,
          lat,
          lng,
          mealCategory: form.mealCategory,
          dishType: form.dishType || undefined,
          priceMinVnd: priceMin,
          priceMaxVnd: priceMax,
          openingHoursText: form.openingHoursText.trim() || undefined,
          sourceUrl: form.sourceUrl.trim() || undefined,
          description: form.description.trim() || undefined,
          isLocal: form.isLocal,
          menuItems: parsedMenu.length > 0 ? parsedMenu : undefined,
        }),
      });
      setCreated({ id: res.id, name: res.name });
      showToast('success', 'Thêm quán thành công', `Quán "${res.name}" đã được đưa vào mục Kiểm duyệt.`);
      setForm(INITIAL);
      setMenuRows([createMenuRow(true)]);
      setCoordPaste('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu quán ăn. Vui lòng thử lại.';
      setError(msg);
      showToast('error', 'Thêm quán thất bại', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <StudioToast toast={toast} onClose={() => setToast(null)} />
      <DataStudioPageHeader
        breadcrumb="Nhập dữ liệu"
        title="Nhập quán ăn mới"
        description="Nhập tay từng quán hoặc bấm Nạp file (.csv, .json, .geojson) để thêm nhiều quán cùng lúc. Quán sau khi lưu sẽ vào mục Kiểm duyệt để bạn xác nhận lên bản đồ."
        actions={
          <Button
            type="button"
            variant={importOpen ? 'primary' : 'outline'}
            size="sm"
            onClick={() => setImportOpen((v) => !v)}
          >
            <FileUp className="size-3.5" />
            Nạp file
          </Button>
        }
      />

      {importOpen && (
        <ImportPlacesPanel
          onClose={() => setImportOpen(false)}
          onToast={showToast}
          onImported={({ createdCount, skippedCount, fileName }) => {
            const skipText = skippedCount > 0 ? ` (bỏ qua ${skippedCount} quán trùng)` : '';
            setImportedSummary(`Đã nạp ${createdCount} quán từ file "${fileName}" vào mục Kiểm duyệt${skipText}.`);
            setImportOpen(false);
          }}
        />
      )}

      {importedSummary && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-leaf/40 bg-leaf-soft/70 px-4 py-3 text-sm text-ink"
        >
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-4 shrink-0 text-leaf-deep" />
            <span>{importedSummary}</span>
          </div>
          <Link href="/admin/data-studio/review">
            <Button size="sm" variant="primary">
              Sang Kiểm duyệt →
            </Button>
          </Link>
        </div>
      )}

      {created && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-leaf/40 bg-leaf-soft/70 px-4 py-3 text-sm text-ink"
        >
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="size-4 shrink-0 text-leaf-deep" />
            <span>
              Đã lưu <strong>{created.name}</strong> ở trạng thái <strong>Chờ kiểm duyệt</strong>.
            </span>
          </div>
          <Link href="/admin/data-studio/review">
            <Button size="sm" variant="primary">
              Sang Kiểm duyệt →
            </Button>
          </Link>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-berry/30 bg-berry-soft/60 px-4 py-3 text-sm font-medium text-berry">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="max-w-3xl space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-bold text-ink">
              Tên quán <span className="text-berry">*</span>
            </span>
            <input
              required
              value={form.name}
              onChange={(e) => setField('name', e.target.value)}
              placeholder="Ví dụ: Bún chả cá Bà Lữ"
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-bold text-ink">
              Địa chỉ <span className="text-berry">*</span>
            </span>
            <input
              required
              value={form.address}
              onChange={(e) => setField('address', e.target.value)}
              placeholder="Ví dụ: 319 Hùng Vương, Thanh Khê, Đà Nẵng"
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">Phân loại quán</span>
            <select
              value={form.mealCategory}
              onChange={(e) => setField('mealCategory', e.target.value as 'bua-chinh' | 'an-vat' | 'quan-nuoc')}
              className={inputCls}
            >
              <option value="bua-chinh">🍜 Ăn no</option>
              <option value="an-vat">🍢 Ăn vặt</option>
              <option value="quan-nuoc">☕ Đồ uống</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">Phường</span>
            <select
              value={form.district}
              onChange={(e) => setField('district', e.target.value)}
              className={inputCls}
            >
              <option value="">-- Chưa chọn --</option>
              {WARDS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5" ref={dishPickerRef}>
            <span className="text-xs font-bold text-ink">Nhóm món chính (icon bản đồ)</span>
            <div className="relative">
              {(() => {
                const chosen = dishes.find((d) => d.key === form.dishType);
                return (
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={dishMenuOpen}
                    onClick={() => setDishMenuOpen((prev) => !prev)}
                    className={cn(
                      inputCls,
                      'flex cursor-pointer items-center justify-between gap-2 px-2.5 text-left',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span
                        className="grid size-7 shrink-0 place-items-center rounded-lg"
                        style={{ backgroundColor: chosen?.soft ?? '#fff4d6' }}
                      >
                        {chosen ? (
                          <img src={chosen.icon} alt={chosen.vi} className="size-5.5 object-contain" />
                        ) : (
                          <span className="text-sm">🍽️</span>
                        )}
                      </span>
                      <span className="truncate font-medium text-ink">
                        {chosen ? chosen.vi : 'Món khác'}
                      </span>
                    </span>
                    <ChevronDown className={cn('size-4 shrink-0 text-muted transition-transform', dishMenuOpen && 'rotate-180')} />
                  </button>
                );
              })()}

              {dishMenuOpen && (
                <div
                  role="listbox"
                  className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-2xl border border-line bg-card p-1.5 shadow-float"
                >
                  {dishes.map((d) => {
                    const active = form.dishType === d.key;
                    return (
                      <button
                        key={d.key}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onClick={() => {
                          setField('dishType', d.key);
                          setDishMenuOpen(false);
                        }}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm transition-colors',
                          active ? 'bg-primary-soft/80 font-bold text-primary' : 'text-ink hover:bg-cream/70',
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span
                            className="grid size-8 shrink-0 place-items-center rounded-full ring-1 ring-white shadow-2xs"
                            style={{ backgroundColor: d.soft }}
                          >
                            <img src={d.icon} alt={d.vi} className="size-6 object-contain" />
                          </span>
                          <span className="truncate">{d.vi}</span>
                        </span>
                        {active && <Check className="size-4 shrink-0 text-primary" />}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    role="option"
                    aria-selected={form.dishType === 'default'}
                    onClick={() => {
                      setField('dishType', 'default');
                      setDishMenuOpen(false);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-left text-sm transition-colors',
                      form.dishType === 'default' ? 'bg-primary-soft/80 font-bold text-primary' : 'text-ink hover:bg-cream/70',
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-cream text-base">
                        🍽️
                      </span>
                      <span>Món khác</span>
                    </span>
                    {form.dishType === 'default' && <Check className="size-4 shrink-0 text-primary" />}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Thực đơn nhiều món */}
        <div className="space-y-3 rounded-2xl border border-line bg-cream/35 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
                <UtensilsCrossed className="size-3.5 text-primary" />
                <span>Thực đơn / Các món của quán</span>
              </div>
              <p className="mt-0.5 text-[11px] text-muted">
                Thêm nhiều món kèm giá riêng. Nếu đã nhập giá ở đây, có thể bỏ trống 2 ô khoảng giá bên dưới (hệ thống tự tính).
              </p>
            </div>
            <Button type="button" size="sm" variant="outline" onClick={addMenuRow}>
              <Plus className="size-3.5" />
              Thêm món
            </Button>
          </div>

          <div className="space-y-2">
            {menuRows.map((row, idx) => (
              <div key={row.id} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <input
                  value={row.name}
                  onChange={(e) => updateMenuRow(row.id, { name: e.target.value })}
                  placeholder={`Tên món ${idx + 1} (vd: Bánh xèo, Bò lá lốt...)`}
                  className={cn(inputCls, 'min-w-[180px] flex-1')}
                />
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={row.priceVnd}
                  onChange={(e) => updateMenuRow(row.id, { priceVnd: e.target.value })}
                  placeholder="Giá (VNĐ)"
                  className={cn(inputCls, 'w-32 shrink-0')}
                />
                <button
                  type="button"
                  onClick={() => updateMenuRow(row.id, { isSignature: !row.isSignature })}
                  title="Đánh dấu món nổi bật của quán"
                  aria-pressed={row.isSignature}
                  className={cn(
                    'inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors',
                    row.isSignature
                      ? 'border-sun bg-sun-soft text-ink'
                      : 'border-line bg-card text-muted hover:text-ink',
                  )}
                >
                  <Star className={cn('size-3.5', row.isSignature && 'fill-sun text-sun')} />
                  <span className="hidden sm:inline">Nổi bật</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateMenuRow(row.id, { itemType: row.itemType === 'side' ? 'main' : 'side' })
                  }
                  title="Đánh dấu là đồ ăn kèm / gọi thêm (AI không tính làm món chính)"
                  aria-pressed={row.itemType === 'side'}
                  className={cn(
                    'inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition-colors',
                    row.itemType === 'side'
                      ? 'border-water/60 bg-water-soft/80 text-sky'
                      : 'border-line bg-card text-muted hover:text-ink',
                  )}
                >
                  <span>Ăn kèm</span>
                </button>
                <button
                  type="button"
                  onClick={() => removeMenuRow(row.id)}
                  aria-label="Xóa dòng món"
                  title="Xóa dòng món"
                  className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-line bg-card text-muted transition-colors hover:border-berry/40 hover:text-berry"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Tọa độ */}
        <div className="space-y-3 rounded-2xl border border-line bg-cream/40 p-4">
          <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
            <MapPin className="size-3.5 text-primary" />
            <span>
              Tọa độ trên bản đồ <span className="text-berry">*</span>
            </span>
          </div>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-muted">
              Dán nhanh từ Google Maps (chuột phải trên bản đồ → copy tọa độ)
            </span>
            <input
              value={coordPaste}
              onChange={(e) => handleCoordPaste(e.target.value)}
              placeholder="16.0652255, 108.2194342"
              className={inputCls}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-ink">Vĩ độ (lat) *</span>
              <input
                required
                type="number"
                step="any"
                value={form.lat}
                onChange={(e) => setField('lat', e.target.value)}
                placeholder="16.0652"
                className={inputCls}
              />
            </label>
            <label className="space-y-1">
              <span className="text-[11px] font-bold text-ink">Kinh độ (lng) *</span>
              <input
                required
                type="number"
                step="any"
                value={form.lng}
                onChange={(e) => setField('lng', e.target.value)}
                placeholder="108.2194"
                className={inputCls}
              />
            </label>
          </div>
        </div>

        {/* Giá & Giờ mở cửa (bắt buộc) + thông tin bổ sung */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">
              Giá từ (VNĐ) <span className="text-berry">*</span>
            </span>
            <input
              required
              type="number"
              min={0}
              step={1000}
              value={form.priceMinVnd}
              onChange={(e) => setField('priceMinVnd', e.target.value)}
              placeholder="Ví dụ: 25000"
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">
              Giá đến (VNĐ) <span className="text-berry">*</span>
            </span>
            <input
              required
              type="number"
              min={0}
              step={1000}
              value={form.priceMaxVnd}
              onChange={(e) => setField('priceMaxVnd', e.target.value)}
              placeholder="Ví dụ: 50000"
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">
              Giờ mở cửa <span className="text-berry">*</span>
            </span>
            <input
              required
              value={form.openingHoursText}
              onChange={(e) => setField('openingHoursText', e.target.value)}
              placeholder="Ví dụ: 06:30-21:00"
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">Link nguồn tham khảo (tùy chọn)</span>
            <input
              type="url"
              value={form.sourceUrl}
              onChange={(e) => setField('sourceUrl', e.target.value)}
              placeholder="https://..."
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5 sm:col-span-2">
            <span className="text-xs font-bold text-ink">Mô tả ngắn (tùy chọn)</span>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setField('description', e.target.value)}
              placeholder="Ghi chú thêm về quán..."
              className="w-full rounded-xl border border-line bg-card p-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft"
            />
          </label>

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-cream/40 px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-ink">Gắn hashtag #Local (Quán địa phương)</p>
              <p className="text-[11px] text-muted">
                Chỉ bật khi bạn đã xác nhận đây là quán địa phương chuẩn gu bản địa (mặc định tắt cho quán lấy từ Google Maps).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={form.isLocal}
              onClick={() => setField('isLocal', !form.isLocal)}
              className={cn(
                'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-pill border px-4 text-xs font-extrabold transition-colors',
                form.isLocal
                  ? 'border-primary bg-primary text-white shadow-xs'
                  : 'border-line bg-card text-muted hover:border-primary/40 hover:text-ink',
              )}
            >
              <span>#Local</span>
              <span>{form.isLocal ? '· Đang bật' : '· Chưa bật'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setForm(INITIAL);
              setMenuRows([createMenuRow(true)]);
              setCoordPaste('');
              setError(null);
            }}
            disabled={submitting}
          >
            Xóa trắng
          </Button>
          <Button type="submit" variant="primary" disabled={submitting}>
            <PlusCircle className="size-4" />
            {submitting ? 'Đang lưu...' : 'Lưu vào hàng chờ kiểm duyệt'}
          </Button>
        </div>
      </form>
    </div>
  );
}
