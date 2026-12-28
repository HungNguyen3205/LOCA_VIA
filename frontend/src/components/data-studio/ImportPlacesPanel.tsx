'use client';

import { Fragment, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FileUp,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
  XCircle,
} from 'lucide-react';
import { useDishes } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api/client';
import { cn } from '@/lib/utils';

interface ParsedImportPlace {
  name: string;
  address: string;
  district: string | null;
  lat: number;
  lng: number;
  mealCategory: 'bua-chinh' | 'an-vat' | 'quan-nuoc';
  dishType: string | null;
  signatureDish: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  openingHoursText: string | null;
  sourceUrl: string | null;
  description: string | null;
  isLocal?: boolean;
  menuItems: { name: string; priceVnd: number | null; isSignature: boolean; itemType?: 'main' | 'side' }[];
}

interface ImportPreviewDraft {
  name: string;
  address: string;
  district: string | null;
  lat: number | null;
  lng: number | null;
  mealCategory: 'bua-chinh' | 'an-vat' | 'quan-nuoc';
  dishType: string | null;
  signatureDish: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  openingHoursText: string | null;
  sourceUrl: string | null;
  description: string | null;
  isLocal?: boolean;
  menuItems: { name: string; priceVnd: number | null; isSignature: boolean; itemType?: 'main' | 'side' }[];
}

interface ImportPreviewRow {
  rowNumber: number;
  status: 'valid' | 'duplicate' | 'error';
  errors: string[];
  duplicateOf?: { id: string; name: string; address: string; status: string } | null;
  place: ParsedImportPlace | null;
  draft?: ImportPreviewDraft;
  rawName: string;
  rawAddress: string;
}

interface ImportPreviewResult {
  fileName: string;
  totalRows: number;
  validCount: number;
  duplicateCount: number;
  errorCount: number;
  rows: ImportPreviewRow[];
}

interface MenuDraftItem {
  id: string;
  name: string;
  priceVnd: string;
  isSignature: boolean;
  itemType: 'main' | 'side';
}

interface RowEditFormState {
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

const MEAL_CAT_LABEL: Record<string, string> = {
  'bua-chinh': '🍜 Ăn no',
  'an-vat': '🍢 Ăn vặt',
  'quan-nuoc': '☕ Đồ uống',
};

const CSV_TEMPLATE = [
  'name,address,district,lat,lng,meal_category,dish_type,opening_hours,price_min_vnd,price_max_vnd,menu,google_maps_url,description',
  '"Bún bò Huế Bà Rơi","55 Nguyễn Hữu Thọ, Hải Châu, Đà Nẵng","Hải Châu",16.05012,108.21045,"bua-chinh","bun-bo","06:00-11:00",35000,50000,"Bún bò tái nạm: 40000; Bún giò heo: 45000","https://www.google.com/maps/search/?api=1&query=16.05012,108.21045","Quán sáng đông khách địa phương"',
  '"Cà phê Trình","25 Phạm Hồng Thái, Hải Châu, Đà Nẵng","Hải Châu",16.06884,108.22191,"quan-nuoc","ca-phe","06:30-22:30",25000,45000,"Cà phê bơ: 35000; Bạc xỉu: 30000","https://www.google.com/maps/search/?api=1&query=16.06884,108.22191","Cà phê bơ nổi tiếng"',
].join('\r\n');

const fieldInputCls =
  'h-9 w-full rounded-xl border border-line bg-card px-2.5 text-xs text-ink placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary-soft';

function downloadCsvTemplate() {
  const blob = new Blob([`\uFEFF${CSV_TEMPLATE}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'locavia-mau-nap-file-quan-an.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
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

function parseOptionalInt(raw: string): number | null {
  const cleaned = raw.replace(/[^\d]/g, '');
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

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

function recountPreview(prev: ImportPreviewResult, nextRows: ImportPreviewRow[]): ImportPreviewResult {
  return {
    ...prev,
    totalRows: nextRows.length,
    validCount: nextRows.filter((r) => r.status === 'valid').length,
    duplicateCount: nextRows.filter((r) => r.status === 'duplicate').length,
    errorCount: nextRows.filter((r) => r.status === 'error').length,
    rows: nextRows,
  };
}

export function ImportPlacesPanel({
  onClose,
  onToast,
  onImported,
}: {
  onClose: () => void;
  onToast: (type: 'success' | 'error', title: string, description?: string) => void;
  onImported?: (info: { createdCount: number; skippedCount: number; fileName: string }) => void;
}) {
  const dishes = useDishes();
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreviewResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingRow, setEditingRow] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<RowEditFormState | null>(null);
  const [coordPaste, setCoordPaste] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const handleFileSelect = async (file: File | null) => {
    if (!file) return;
    setImportBusy(true);
    setImportError(null);
    setPreview(null);
    setEditingRow(null);
    setEditForm(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await api<ImportPreviewResult>('/moderation/places/import-preview', {
        method: 'POST',
        body: form,
      });
      setPreview(res);
      onToast(
        'success',
        'Đã đọc file thành công',
        `${res.fileName}: ${res.validCount} hợp lệ · ${res.duplicateCount} trùng · ${res.errorCount} cần bổ sung.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không đọc được file đã chọn.';
      setImportError(msg);
      onToast('error', 'Đọc file thất bại', msg);
    } finally {
      setImportBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) return;
    const validItems = preview.rows
      .filter((r) => r.status === 'valid' && r.place)
      .map((r) => r.place!);
    if (validItems.length === 0) return;

    setImportBusy(true);
    setImportError(null);
    try {
      const res = await api<{ jobId: string; createdCount: number; skippedCount?: number; errorCount: number }>(
        '/moderation/places/import-confirm',
        {
          method: 'POST',
          body: JSON.stringify({
            fileName: preview.fileName,
            totalRows: preview.totalRows,
            items: validItems,
          }),
        },
      );
      const skipNote = res.skippedCount ? ` (bỏ qua ${res.skippedCount} quán bị trùng)` : '';
      const okMsg = `Đã tách và đưa ${res.createdCount} quán từ file "${preview.fileName}" vào mục Kiểm duyệt${skipNote}.`;
      onToast(
        res.createdCount > 0 ? 'success' : 'error',
        res.createdCount > 0 ? 'Nạp file thành công' : 'Không có quán mới nào được nạp',
        okMsg,
      );
      onImported?.({
        createdCount: res.createdCount,
        skippedCount: res.skippedCount ?? 0,
        fileName: preview.fileName,
      });
      setPreview(null);
      setEditingRow(null);
      setEditForm(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể đưa dữ liệu vào hàng chờ kiểm duyệt.';
      setImportError(msg);
      onToast('error', 'Nạp file thất bại', msg);
    } finally {
      setImportBusy(false);
    }
  };

  const openRowEditor = (r: ImportPreviewRow) => {
    const src = r.place ?? r.draft;
    setEditingRow(r.rowNumber);
    setCoordPaste('');
    setEditError(null);
    setEditForm({
      name: src?.name ?? r.rawName ?? '',
      address: src?.address ?? r.rawAddress ?? '',
      district: src?.district ?? '',
      lat: src?.lat != null ? String(src.lat) : '',
      lng: src?.lng != null ? String(src.lng) : '',
      mealCategory: src?.mealCategory ?? 'bua-chinh',
      dishType: src?.dishType ?? '',
      signatureDish: src?.signatureDish ?? '',
      priceMinVnd: src?.priceMinVnd != null ? String(src.priceMinVnd) : '',
      priceMaxVnd: src?.priceMaxVnd != null ? String(src.priceMaxVnd) : '',
      openingHoursText: src?.openingHoursText ?? '',
      sourceUrl: src?.sourceUrl ?? '',
      description: src?.description ?? '',
      isLocal: Boolean(src?.isLocal),
      menuItems: toMenuDrafts(src?.menuItems),
    });
  };

  const saveRowEdit = (rowNumber: number) => {
    if (!preview || !editForm) return;
    const name = editForm.name.trim();
    const address = editForm.address.trim();
    const latNum = editForm.lat.trim() === '' ? NaN : Number(editForm.lat.trim());
    const lngNum = editForm.lng.trim() === '' ? NaN : Number(editForm.lng.trim());
    const cleanedMenu = cleanMenuDrafts(editForm.menuItems);
    const priceMinVnd = parseOptionalInt(editForm.priceMinVnd);
    const priceMaxVnd = parseOptionalInt(editForm.priceMaxVnd);
    const openingHoursText = editForm.openingHoursText.trim();

    const errs: string[] = [];
    if (!name) errs.push('Thiếu tên quán');
    if (!address) errs.push('Thiếu địa chỉ');
    const validCoord =
      Number.isFinite(latNum) &&
      Number.isFinite(lngNum) &&
      latNum >= -90 &&
      latNum <= 90 &&
      lngNum >= -180 &&
      lngNum <= 180;
    if (!validCoord) errs.push('Thiếu hoặc sai tọa độ (lat, lng)');
    if (!openingHoursText) errs.push('Thiếu giờ mở cửa');
    if (priceMinVnd == null || priceMaxVnd == null) errs.push('Thiếu giá từ / giá đến');
    if (priceMinVnd != null && priceMaxVnd != null && priceMinVnd > priceMaxVnd) {
      errs.push('Giá tối thiểu lớn hơn giá tối đa');
    }

    if (errs.length > 0) {
      const msg = errs.join(' · ');
      setEditError(msg);
      onToast('error', `Lưu dòng #${rowNumber} thất bại`, msg);
      return;
    }

    const nextRows = preview.rows.map((row): ImportPreviewRow => {
      if (row.rowNumber !== rowNumber) return row;
      const sigDish =
        editForm.signatureDish.trim() ||
        cleanedMenu.find((m) => m.isSignature)?.name ||
        cleanedMenu[0]?.name ||
        null;
      const updatedPlace: ParsedImportPlace = {
        name,
        address,
        district: editForm.district.trim() || null,
        lat: latNum,
        lng: lngNum,
        mealCategory: editForm.mealCategory,
        dishType: editForm.dishType.trim() || null,
        signatureDish: sigDish,
        priceMinVnd,
        priceMaxVnd,
        openingHoursText,
        sourceUrl: editForm.sourceUrl.trim() || null,
        description: editForm.description.trim() || null,
        isLocal: editForm.isLocal,
        menuItems: cleanedMenu,
      };
      return {
        ...row,
        status: 'valid',
        errors: [],
        duplicateOf: null,
        place: updatedPlace,
        draft: updatedPlace,
        rawName: name,
        rawAddress: address,
      };
    });

    setPreview(recountPreview(preview, nextRows));
    setEditingRow(null);
    setEditForm(null);
    setCoordPaste('');
    setEditError(null);
    onToast('success', `Đã lưu dòng #${rowNumber}`, `Quán "${name}" đã chuyển sang trạng thái Hợp lệ.`);
  };

  const deleteRow = (rowNumber: number) => {
    if (!preview) return;
    const nextRows = preview.rows.filter((r) => r.rowNumber !== rowNumber);
    setPreview(recountPreview(preview, nextRows));
    if (editingRow === rowNumber) {
      setEditingRow(null);
      setEditForm(null);
    }
  };

  const recalcPricesFromMain = (menuItems: MenuDraftItem[]) => {
    const mainPrices = menuItems
      .filter((m) => m.itemType !== 'side' && m.name.trim().length > 0)
      .map((m) => parseOptionalInt(m.priceVnd))
      .filter((p): p is number => p != null);
    if (mainPrices.length === 0) return null;
    return {
      priceMinVnd: String(Math.min(...mainPrices)),
      priceMaxVnd: String(Math.max(...mainPrices)),
    };
  };

  const updateMenuRow = (id: string, patch: Partial<Omit<MenuDraftItem, 'id'>>) => {
    setEditForm((prev) => {
      if (!prev) return prev;
      const nextMenu = prev.menuItems.map((row) => (row.id === id ? { ...row, ...patch } : row));
      const prices = 'itemType' in patch || 'priceVnd' in patch ? recalcPricesFromMain(nextMenu) : null;
      return {
        ...prev,
        menuItems: nextMenu,
        ...(prices ?? {}),
      };
    });
  };

  return (
    <section className="space-y-4 rounded-2xl border border-primary/30 bg-card p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink">
            <FileUp className="size-4 text-primary" />
            Nạp file (Google Maps / CSV / JSON)
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Tải lên file <code>.csv</code> (Excel / Google Sheets), <code>.json</code> hoặc <code>.geojson</code> (Google Takeout).
            Hệ thống tự tách tên quán, địa chỉ, tọa độ, thực đơn đi kèm và kiểm tra trùng trước khi đưa vào mục Kiểm duyệt.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng nạp file"
          className="grid size-8 cursor-pointer place-items-center rounded-xl text-muted hover:bg-cream hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line bg-cream/40 p-4">
        <input
          ref={fileInputRef}
          id="input-places-import-file"
          type="file"
          accept=".csv,.json,.geojson,text/csv,application/json"
          onChange={(e) => void handleFileSelect(e.target.files?.[0] ?? null)}
          className="hidden"
        />
        <label
          htmlFor="input-places-import-file"
          className={cn(
            'inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-white shadow-xs transition-all hover:brightness-105',
            importBusy && 'pointer-events-none opacity-60',
          )}
        >
          <Upload className="size-4" />
          {importBusy ? 'Đang tách dữ liệu...' : 'Chọn file (.csv, .json, .geojson)'}
        </label>

        <Button type="button" variant="outline" size="sm" onClick={downloadCsvTemplate}>
          <Download className="size-3.5" />
          Tải file mẫu (.csv)
        </Button>

        <span className="text-[11px] text-muted">
          Tối đa 300 quán / file · Hỗ trợ cột tiếng Việt &amp; tiếng Anh
        </span>
      </div>

      {importError && (
        <div role="alert" className="rounded-xl border border-berry/30 bg-berry-soft/60 px-3.5 py-2.5 text-xs font-semibold text-berry">
          {importError}
        </div>
      )}

      {preview && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-pill bg-cream px-3 py-1 text-ink">
                File: {preview.fileName} ({preview.totalRows} dòng)
              </span>
              <span className="inline-flex items-center gap-1 rounded-pill bg-leaf-soft px-3 py-1 text-leaf-deep">
                <CheckCircle2 className="size-3.5" />
                Hợp lệ: {preview.validCount}
              </span>
              {preview.duplicateCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-pill bg-sun-soft px-3 py-1 text-ink">
                  <AlertTriangle className="size-3.5 text-primary" />
                  Trùng lặp (bỏ qua): {preview.duplicateCount}
                </span>
              )}
              {preview.errorCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-pill bg-berry-soft px-3 py-1 text-berry">
                  <XCircle className="size-3.5" />
                  Lỗi: {preview.errorCount}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={importBusy}
                onClick={() => setPreview(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                disabled={importBusy || preview.validCount === 0}
                onClick={() => void handleConfirmImport()}
              >
                <Check className="size-3.5" />
                Đưa {preview.validCount} quán hợp lệ vào Kiểm duyệt
              </Button>
            </div>
          </div>

          <div className="max-h-[480px] overflow-auto rounded-xl border border-line">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-line bg-cream text-[11px] font-bold uppercase text-muted">
                <tr>
                  <th className="px-3 py-2">#</th>
                  <th className="px-3 py-2">Trạng thái</th>
                  <th className="px-3 py-2">Tên quán</th>
                  <th className="px-3 py-2">Địa chỉ</th>
                  <th className="px-3 py-2">Tọa độ</th>
                  <th className="px-3 py-2">Ghi chú / Lỗi</th>
                  <th className="px-3 py-2 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {preview.rows.map((r) => {
                  const isEditing = editingRow === r.rowNumber && editForm !== null;
                  return (
                    <Fragment key={r.rowNumber}>
                      <tr className={cn('bg-card', isEditing && 'bg-primary-soft/20')}>
                        <td className="px-3 py-2 font-mono text-muted">{r.rowNumber}</td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {r.status === 'valid' ? (
                            <span className="rounded-pill bg-leaf-soft px-2 py-0.5 text-[10px] font-bold text-leaf-deep">
                              Hợp lệ
                            </span>
                          ) : r.status === 'duplicate' ? (
                            <span className="rounded-pill bg-sun-soft px-2 py-0.5 text-[10px] font-bold text-ink">
                              Trùng
                            </span>
                          ) : (
                            <span className="rounded-pill bg-berry-soft px-2 py-0.5 text-[10px] font-bold text-berry">
                              Lỗi
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-semibold text-ink">
                          <span>{r.place?.name || r.draft?.name || r.rawName || '—'}</span>
                          {(r.place?.isLocal || r.draft?.isLocal) && (
                            <span className="ml-1.5 rounded-pill bg-primary-soft px-1.5 py-0.5 text-[10px] font-extrabold text-primary">
                              #Local
                            </span>
                          )}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-2 text-muted">{r.place?.address || r.draft?.address || r.rawAddress || '—'}</td>
                        <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap text-muted">
                          {r.place
                            ? `${r.place.lat.toFixed(5)}, ${r.place.lng.toFixed(5)}`
                            : r.draft?.lat != null && r.draft?.lng != null
                              ? `${r.draft.lat.toFixed(5)}, ${r.draft.lng.toFixed(5)}`
                              : '—'}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-muted">
                          {r.errors.length > 0 ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span>{r.errors.join(' · ')}</span>
                              {(r.draft?.menuItems.length ?? 0) > 0 && (
                                <span className="rounded-pill bg-sun-soft px-2 py-0.5 text-[10px] font-bold text-ink">
                                  {r.draft!.menuItems.length} món
                                </span>
                              )}
                            </div>
                          ) : r.place?.menuItems.length ? (
                            `${r.place.menuItems.length} món · ${MEAL_CAT_LABEL[r.place.mealCategory] ?? ''}`
                          ) : (
                            MEAL_CAT_LABEL[r.place?.mealCategory ?? 'bua-chinh']
                          )}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => (isEditing ? setEditingRow(null) : openRowEditor(r))}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-card px-2 py-1 text-[11px] font-semibold text-ink hover:border-primary hover:text-primary"
                            >
                              <Pencil className="size-3" />
                              {isEditing ? 'Đóng' : 'Sửa'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteRow(r.rowNumber)}
                              title="Xóa dòng này"
                              aria-label={`Xóa dòng ${r.rowNumber}`}
                              className="grid size-7 cursor-pointer place-items-center rounded-lg border border-line bg-card text-muted hover:border-berry/40 hover:bg-berry-soft/50 hover:text-berry"
                            >
                              <Trash2 className="size-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isEditing && editForm && (
                        <tr className="bg-cream/50">
                          <td colSpan={7} className="p-4">
                            <div className="space-y-3 rounded-xl border border-primary/30 bg-card p-4 shadow-xs">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-extrabold text-ink">Chỉnh sửa dòng #{r.rowNumber}</p>
                                <a
                                  href={googleMapsSearchUrl(editForm.name, editForm.address)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-pill border border-primary/30 bg-primary-soft/60 px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary-soft"
                                >
                                  <ExternalLink className="size-3" />
                                  Tìm tọa độ quán này trên Google Maps
                                </a>
                              </div>

                              <div className="rounded-xl border border-dashed border-line bg-cream/40 p-2.5">
                                <label className="mb-1 block text-[11px] font-bold text-muted">
                                  Dán nhanh tọa độ hoặc link Google Maps (tự tách Vĩ độ &amp; Kinh độ)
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
                                      setEditError(null);
                                    }
                                  }}
                                  placeholder="VD: 16.06520, 108.15230 hoặc dán link https://www.google.com/maps/..."
                                  className={fieldInputCls}
                                />
                              </div>

                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                                <div>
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
                                    placeholder="16.0652"
                                    className={fieldInputCls}
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-bold text-muted">Kinh độ (lng) *</label>
                                  <input
                                    type="text"
                                    value={editForm.lng}
                                    onChange={(e) => setEditForm((p) => (p ? { ...p, lng: e.target.value } : p))}
                                    placeholder="108.1523"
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
                                      setEditForm((p) =>
                                        p ? { ...p, mealCategory: e.target.value as RowEditFormState['mealCategory'] } : p,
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
                                    value={editForm.dishType}
                                    onChange={(e) => setEditForm((p) => (p ? { ...p, dishType: e.target.value } : p))}
                                    className={fieldInputCls}
                                  >
                                    <option value="">— Tự động / Mặc định —</option>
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
                                    placeholder="VD: 25000"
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
                                    placeholder="VD: 50000"
                                    className={fieldInputCls}
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-bold text-muted">Mô tả ngắn</label>
                                  <input
                                    type="text"
                                    value={editForm.description}
                                    onChange={(e) => setEditForm((p) => (p ? { ...p, description: e.target.value } : p))}
                                    placeholder="Ghi chú thêm về quán..."
                                    className={fieldInputCls}
                                  />
                                </div>
                                <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-cream/35 px-3 py-2">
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
                                    <span>Thực đơn quán (nhập nhiều món)</span>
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
                                    <div key={row.id} className="grid grid-cols-1 gap-1.5 sm:grid-cols-[1fr_120px_auto_auto_auto]">
                                      <input
                                        type="text"
                                        value={row.name}
                                        onChange={(e) => updateMenuRow(row.id, { name: e.target.value })}
                                        placeholder={`Tên món #${idx + 1} (VD: Mì Quảng gà, Mì Quảng tôm thịt...)`}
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
                                          updateMenuRow(row.id, {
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

                              {editError && <p className="text-xs font-semibold text-berry">{editError}</p>}

                              <div className="flex items-center justify-end gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingRow(null);
                                    setEditForm(null);
                                    setEditError(null);
                                  }}
                                >
                                  Hủy
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="primary"
                                  onClick={() => saveRowEdit(r.rowNumber)}
                                >
                                  <Save className="size-3.5" />
                                  Lưu dòng
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
