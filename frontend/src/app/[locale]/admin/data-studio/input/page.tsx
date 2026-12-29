'use client';

import { useState } from 'react';
import { CheckCircle2, MapPin, Plus, PlusCircle, Star, Trash2, UtensilsCrossed } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { MAP_DISHES } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import { DataStudioPageHeader } from '@/components/data-studio/StudioPrimitives';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

const DISTRICTS = [
  'Hải Châu',
  'Thanh Khê',
  'Sơn Trà',
  'Ngũ Hành Sơn',
  'Cẩm Lệ',
  'Liên Chiểu',
  'Hòa Vang',
];

interface MenuDraftRow {
  id: string;
  name: string;
  priceVnd: string;
  isSignature: boolean;
}

const createMenuRow = (isSignature = false): MenuDraftRow => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: '',
  priceVnd: '',
  isSignature,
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
};

const inputCls =
  'h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft';

export default function ManualPlaceInputPage() {
  const [form, setForm] = useState(INITIAL);
  const [menuRows, setMenuRows] = useState<MenuDraftRow[]>(() => [createMenuRow(true)]);
  const [coordPaste, setCoordPaste] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ id: string; name: string } | null>(null);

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
      setError('Vui lòng nhập đầy đủ Tên quán và Địa chỉ.');
      return;
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setError('Vĩ độ (lat) và Kinh độ (lng) không hợp lệ.');
      return;
    }

    const parsedMenu: { name: string; priceVnd?: number; isSignature: boolean }[] = [];
    for (const row of menuRows) {
      const dishName = row.name.trim();
      if (!dishName) continue;
      const rawPrice = row.priceVnd.trim();
      if (rawPrice) {
        const p = Number(rawPrice);
        if (!Number.isInteger(p) || p < 0) {
          setError(`Giá món "${dishName}" phải là số nguyên không âm (VNĐ).`);
          return;
        }
        parsedMenu.push({ name: dishName, priceVnd: p, isSignature: row.isSignature });
      } else {
        parsedMenu.push({ name: dishName, isSignature: row.isSignature });
      }
    }

    const priceMin = form.priceMinVnd.trim() ? Number(form.priceMinVnd) : undefined;
    const priceMax = form.priceMaxVnd.trim() ? Number(form.priceMaxVnd) : undefined;
    if (
      (priceMin !== undefined && (!Number.isInteger(priceMin) || priceMin < 0)) ||
      (priceMax !== undefined && (!Number.isInteger(priceMax) || priceMax < 0))
    ) {
      setError('Khoảng giá phải là số nguyên không âm (VNĐ).');
      return;
    }
    if (priceMin !== undefined && priceMax !== undefined && priceMin > priceMax) {
      setError('Giá tối thiểu không được lớn hơn giá tối đa.');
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
          menuItems: parsedMenu.length > 0 ? parsedMenu : undefined,
        }),
      });
      setCreated({ id: res.id, name: res.name });
      setForm(INITIAL);
      setMenuRows([createMenuRow(true)]);
      setCoordPaste('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu quán ăn. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <DataStudioPageHeader
        breadcrumb="Nhập dữ liệu"
        title="Nhập quán ăn mới"
        description="Nhập tay thông tin cần thiết và thực đơn nhiều món của quán. Quán sau khi lưu sẽ vào mục Kiểm duyệt để bạn xác nhận lên bản đồ."
      />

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
            <span className="text-xs font-bold text-ink">Quận / Khu vực</span>
            <select
              value={form.district}
              onChange={(e) => setField('district', e.target.value)}
              className={inputCls}
            >
              <option value="">-- Chưa chọn --</option>
              {DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">Nhóm món chính (icon bản đồ)</span>
            <select
              value={form.dishType}
              onChange={(e) => setField('dishType', e.target.value)}
              className={inputCls}
            >
              {MAP_DISHES.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.emoji} {d.vi}
                </option>
              ))}
              <option value="default">🍽️ Món khác</option>
            </select>
          </label>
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

        {/* Thông tin tùy chọn */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">Giá tối thiểu (VNĐ – tùy chọn)</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={form.priceMinVnd}
              onChange={(e) => setField('priceMinVnd', e.target.value)}
              placeholder="Tự tính theo thực đơn nếu để trống"
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">Giá tối đa (VNĐ – tùy chọn)</span>
            <input
              type="number"
              min={0}
              step={1000}
              value={form.priceMaxVnd}
              onChange={(e) => setField('priceMaxVnd', e.target.value)}
              placeholder="Tự tính theo thực đơn nếu để trống"
              className={inputCls}
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-bold text-ink">Giờ mở cửa</span>
            <input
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
