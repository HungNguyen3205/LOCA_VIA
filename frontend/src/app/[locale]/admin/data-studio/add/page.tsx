'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, Trash2, Upload } from 'lucide-react';
import { normalizeVi } from '@locavia/shared';
import { DISHES, loadCustomDishes, type Dish } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import { DataStudioPageHeader } from '@/components/data-studio/StudioPrimitives';
import { StudioToast, type ToastMessage } from '@/components/data-studio/StudioToast';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

const COLOR_PRESETS = [
  { label: 'Cam đất', color: '#c2410c', soft: '#ffedd5' },
  { label: 'Vàng hổ phách', color: '#b45309', soft: '#fef3c7' },
  { label: 'Xanh biển', color: '#0369a1', soft: '#e0f2fe' },
  { label: 'Xanh lá', color: '#15803d', soft: '#dcfce7' },
  { label: 'Đỏ dâu', color: '#be123c', soft: '#ffe4e6' },
  { label: 'Tím nho', color: '#7e22ce', soft: '#f3e8ff' },
  { label: 'Xanh ngọc', color: '#0f766e', soft: '#ccfbf1' },
  { label: 'Nâu cà phê', color: '#78350f', soft: '#f5e6d8' },
] as const;

const inputCls =
  'h-10 w-full rounded-xl border border-line bg-card px-3 text-sm text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft';

function toSlugKey(name: string): string {
  return normalizeVi(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38);
}

export default function AddDishIconPage() {
  const [nameVi, setNameVi] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [key, setKey] = useState('');
  const [keyTouched, setKeyTouched] = useState(false);
  const [emoji, setEmoji] = useState('🍽️');
  const [color, setColor] = useState<string>(COLOR_PRESETS[0].color);
  const [soft, setSoft] = useState<string>(COLOR_PRESETS[0].soft);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [customIcons, setCustomIcons] = useState<Dish[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const showToast = (type: 'success' | 'error', title: string, description?: string) => {
    setToast({ id: Date.now(), type, title, description });
  };
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshCustomIcons = async () => {
    try {
      const items = await api<Dish[]>('/moderation/dish-icons');
      setCustomIcons(items);
      await loadCustomDishes(true);
    } catch {
      // bỏ qua nếu chưa tải được
    }
  };

  useEffect(() => {
    void refreshCustomIcons();
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleNameViChange = (val: string) => {
    setNameVi(val);
    if (!keyTouched) setKey(toSlugKey(val));
  };

  const handleFileChange = (next: File | null) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setPreviewUrl(next ? URL.createObjectURL(next) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const cleanKey = (key || toSlugKey(nameVi)).trim().toLowerCase();
    if (!nameVi.trim()) {
      const msg = 'Vui lòng nhập tên món (Tiếng Việt).';
      setError(msg);
      showToast('error', 'Thêm icon thất bại', msg);
      return;
    }
    if (!/^[a-z0-9][a-z0-9-]{0,38}$/.test(cleanKey)) {
      const msg = 'Mã icon chỉ gồm chữ thường không dấu, số và dấu gạch ngang (vd: tra-sua).';
      setError(msg);
      showToast('error', 'Thêm icon thất bại', msg);
      return;
    }
    if (!file) {
      const msg = 'Vui lòng chọn file ảnh icon (.png, .webp, .svg hoặc .jpg).';
      setError(msg);
      showToast('error', 'Thêm icon thất bại', msg);
      return;
    }

    const body = new FormData();
    body.append('key', cleanKey);
    body.append('nameVi', nameVi.trim());
    if (nameEn.trim()) body.append('nameEn', nameEn.trim());
    if (emoji.trim()) body.append('emoji', emoji.trim());
    body.append('color', color);
    body.append('soft', soft);
    body.append('image', file);

    setSubmitting(true);
    try {
      const saved = await api<Dish>('/moderation/dish-icons', {
        method: 'POST',
        body,
      });
      const okMsg = `Đã thêm icon "${saved.vi}" (${saved.key}). Bạn có thể chọn ngay trong mục Nhập dữ liệu và trên bản đồ!`;
      setNotice(okMsg);
      showToast('success', 'Thêm icon thành công', okMsg);
      setNameVi('');
      setNameEn('');
      setKey('');
      setKeyTouched(false);
      setEmoji('🍽️');
      handleFileChange(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      await refreshCustomIcons();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể lưu icon mới.';
      setError(msg);
      showToast('error', 'Thêm icon thất bại', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (iconKey: string) => {
    setDeletingKey(iconKey);
    setError(null);
    setNotice(null);
    try {
      await api(`/moderation/dish-icons/${encodeURIComponent(iconKey)}`, { method: 'DELETE' });
      const okMsg = `Đã xóa icon tùy chỉnh "${iconKey}".`;
      setNotice(okMsg);
      showToast('success', 'Xóa icon thành công', okMsg);
      await refreshCustomIcons();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể xóa icon.';
      setError(msg);
      showToast('error', 'Xóa icon thất bại', msg);
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      <StudioToast toast={toast} onClose={() => setToast(null)} />
      <DataStudioPageHeader
        breadcrumb="Thêm"
        title="Thêm icon món ăn mới"
        description="Tải ảnh icon món ăn và chọn màu hiển thị. Icon sau khi tạo sẽ tự động xuất hiện trong form Nhập dữ liệu, thanh lọc món và marker trên bản đồ."
      />

      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-leaf/40 bg-leaf-soft/70 px-4 py-3 text-sm font-semibold text-leaf-deep"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-2xl border border-berry/30 bg-berry-soft/60 px-4 py-3 text-sm font-medium text-berry">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        {/* Form tạo icon */}
        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-line bg-card p-5 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5">
              <span className="text-xs font-bold text-ink">
                Tên món (Tiếng Việt) <span className="text-berry">*</span>
              </span>
              <input
                required
                value={nameVi}
                onChange={(e) => handleNameViChange(e.target.value)}
                placeholder="Ví dụ: Trà sữa, Bún bò Huế..."
                className={inputCls}
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-bold text-ink">
                Mã icon (key) <span className="text-berry">*</span>
              </span>
              <input
                required
                value={key}
                onChange={(e) => {
                  setKeyTouched(true);
                  setKey(e.target.value.toLowerCase());
                }}
                placeholder="tra-sua"
                className={cn(inputCls, 'font-mono')}
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-bold text-ink">Tên tiếng Anh (tùy chọn)</span>
              <input
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Ví dụ: Milk tea"
                className={inputCls}
              />
            </label>

            <label className="space-y-1.5">
              <span className="text-xs font-bold text-ink">Emoji dự phòng</span>
              <input
                value={emoji}
                onChange={(e) => setEmoji(e.target.value)}
                placeholder="🧋"
                className={inputCls}
              />
            </label>
          </div>

          {/* Tải ảnh icon */}
          <div className="space-y-2">
            <span className="text-xs font-bold text-ink">
              Ảnh icon món ăn <span className="text-berry">*</span>
            </span>
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line bg-cream/35 p-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/webp,image/svg+xml,image/jpeg"
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                className="hidden"
                id="dish-icon-file"
              />
              <label
                htmlFor="dish-icon-file"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-card px-3.5 py-2 text-xs font-bold text-ink shadow-xs transition-colors hover:bg-cream"
              >
                <Upload className="size-4 text-primary" />
                {file ? 'Đổi ảnh khác' : 'Chọn ảnh (.png, .webp, .svg)'}
              </label>
              <span className="text-xs text-muted">
                {file ? `${file.name} (${Math.round(file.size / 1024)} KB)` : 'Khuyên dùng PNG nền trong suốt, vuông 256×256 px'}
              </span>
            </div>
          </div>

          {/* Chọn màu */}
          <div className="space-y-2.5">
            <span className="text-xs font-bold text-ink">Màu chủ đạo &amp; nền vòng tròn marker</span>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((preset) => {
                const active = color.toLowerCase() === preset.color && soft.toLowerCase() === preset.soft;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setColor(preset.color);
                      setSoft(preset.soft);
                    }}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1.5 rounded-pill border px-2.5 py-1 text-xs font-semibold transition-all',
                      active ? 'border-ink bg-cream shadow-xs' : 'border-line bg-card hover:bg-cream/50',
                    )}
                  >
                    <span className="size-3.5 rounded-full ring-2 ring-white" style={{ backgroundColor: preset.color }} />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted">
              <label className="flex items-center gap-2">
                <span>Màu chữ / viền:</span>
                <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent" />
              </label>
              <label className="flex items-center gap-2">
                <span>Nền pastel:</span>
                <input type="color" value={soft} onChange={(e) => setSoft(e.target.value)} className="h-7 w-10 cursor-pointer rounded border border-line bg-transparent" />
              </label>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <Button type="submit" variant="primary" disabled={submitting}>
              <ImagePlus className="size-4" />
              {submitting ? 'Đang lưu icon...' : 'Tạo icon món ăn'}
            </Button>
          </div>
        </form>

        {/* Xem trước trực tiếp */}
        <aside className="flex flex-col items-center justify-center gap-5 rounded-2xl border border-line bg-cream/45 p-6 text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Xem trước trên bản đồ</p>

          {/* Marker preview */}
          <div className="flex flex-col items-center">
            <div
              className="grid size-16 place-items-center rounded-full shadow-float ring-4 ring-white"
              style={{ backgroundColor: soft }}
            >
              {previewUrl ? (
                <img src={previewUrl} alt="Xem trước icon" className="size-13 object-contain" />
              ) : (
                <span className="text-3xl leading-none">{emoji || '🍽️'}</span>
              )}
            </div>
            <div className="-mt-1 h-3.5 w-1.5 rounded-b-full" style={{ backgroundColor: color }} />
            <div className="h-1.5 w-7 rounded-full bg-black/15 blur-[1px]" />
          </div>

          {/* Chip preview */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-medium text-muted">Chip lọc món</p>
            <span
              className="inline-flex items-center gap-1.5 rounded-pill px-3.5 py-1.5 text-xs font-bold text-white shadow-sm"
              style={{ backgroundColor: color }}
            >
              <span>{emoji || '🍽️'}</span>
              <span>{nameVi.trim() || 'Tên món mới'}</span>
            </span>
          </div>
        </aside>
      </div>

      {/* Danh sách icon tùy chỉnh đã tạo */}
      <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-ink">Icon tùy chỉnh bạn đã thêm ({customIcons.length})</h2>
        </div>

        {customIcons.length === 0 ? (
          <p className="text-xs text-muted">Chưa có icon tùy chỉnh nào. Hãy tạo icon đầu tiên ở biểu mẫu phía trên.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {customIcons.map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-cream/30 p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className="grid size-12 shrink-0 place-items-center rounded-full ring-2 ring-white shadow-xs"
                    style={{ backgroundColor: item.soft }}
                  >
                    <img src={item.icon} alt={item.vi} className="size-9 object-contain" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ink">
                      {item.emoji} {item.vi}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted">{item.key}</p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deletingKey === item.key}
                  onClick={() => void handleDelete(item.key)}
                  aria-label={`Xóa icon ${item.vi}`}
                  title="Xóa icon tùy chỉnh"
                  className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-xl border border-line bg-card text-muted transition-colors hover:border-berry/40 hover:text-berry disabled:opacity-40"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Xem nhanh các icon mặc định */}
      <section className="space-y-3 rounded-2xl border border-line bg-card p-5">
        <h2 className="text-sm font-extrabold text-ink">Icon có sẵn trong hệ thống ({DISHES.length})</h2>
        <div className="flex flex-wrap gap-2">
          {DISHES.map((d) => (
            <div
              key={d.key}
              className="inline-flex items-center gap-2 rounded-pill border border-line bg-cream/35 py-1 pr-3 pl-1.5 text-xs font-semibold text-ink"
            >
              <span
                className="grid size-7 place-items-center rounded-full"
                style={{ backgroundColor: d.soft }}
              >
                <img src={d.icon} alt={d.vi} className="size-5 object-contain" />
              </span>
              <span>{d.vi}</span>
              <span className="font-mono text-[10px] text-muted">({d.key})</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
