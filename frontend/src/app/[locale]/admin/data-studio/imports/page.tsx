'use client';

import { useMemo, useState } from 'react';
import type { ImportDryRunResponse, NormalizedPlaceCandidate } from '@locavia/shared';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Search,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DataMetricCard,
  DataQualityIndicator,
  DataStudioPageHeader,
  EmptyState,
  ErrorState,
} from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';
import { cn } from '@/lib/utils';

const MAX_FILE_BYTES = 2 * 1024 * 1024;

function sanitizeCsvCell(val: string | number): string {
  const str = String(val);
  // Chống CSV formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export default function DataImportWorkspacePage() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileSize, setFileSize] = useState<number>(0);
  const [fileType, setFileType] = useState<'csv' | 'json'>('csv');
  const [fileContent, setFileContent] = useState<string>('');
  const [fileError, setFileError] = useState<string | null>(null);

  const [loadingDryRun, setLoadingDryRun] = useState(false);
  const [dryRunError, setDryRunError] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportDryRunResponse | null>(null);

  const [search, setSearch] = useState('');
  const [rowFilter, setRowFilter] = useState<'all' | 'valid' | 'warning' | 'error' | 'duplicate'>('all');
  const [showRawRow, setShowRawRow] = useState<NormalizedPlaceCandidate | null>(null);

  const handleFile = async (file: File) => {
    setFileError(null);
    setDryRunError(null);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.json')) {
      setFileError('Chỉ hỗ trợ tệp .csv hoặc .json. Hiện chưa hỗ trợ parser Excel (.xlsx/.xls).');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFileError('Kích thước tệp vượt quá giới hạn 2 MB.');
      return;
    }
    const text = await file.text();
    setFileName(file.name);
    setFileSize(file.size);
    setFileType(lower.endsWith('.json') ? 'json' : 'csv');
    setFileContent(text);
    setPreview(null);
  };

  const runDryRun = async () => {
    if (!fileName || !fileContent) return;
    setLoadingDryRun(true);
    setDryRunError(null);
    try {
      const res = await dataStudioApi.dryRunImport({
        fileName,
        fileType,
        content: fileContent,
      });
      setPreview(res);
      setStep(2);
    } catch (err) {
      setDryRunError(err instanceof Error ? err.message : 'Lỗi khi kiểm tra dữ liệu trên máy chủ.');
    } finally {
      setLoadingDryRun(false);
    }
  };

  const filteredRows = useMemo(() => {
    if (!preview) return [];
    const q = search.trim().toLowerCase();
    return preview.rows.filter((r) => {
      if (rowFilter === 'valid' && r.rowStatus !== 'valid') return false;
      if (rowFilter === 'warning' && r.rowStatus !== 'warning') return false;
      if (rowFilter === 'error' && r.rowStatus !== 'error') return false;
      if (rowFilter === 'duplicate' && r.duplicateSuspectOfRow === null) return false;
      if (q) {
        const hay = `${r.name} ${r.address} ${r.district ?? ''} ${r.signatureDishes.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [preview, search, rowFilter]);

  const exportIssuesCsv = () => {
    if (!preview || preview.issues.length === 0) return;
    const header = ['rowNumber', 'field', 'code', 'severity', 'message', 'suggestion'].join(',');
    const body = preview.issues
      .map((i) =>
        [
          sanitizeCsvCell(i.rowNumber),
          sanitizeCsvCell(i.field),
          sanitizeCsvCell(i.code),
          sanitizeCsvCell(i.severity),
          sanitizeCsvCell(i.message),
          sanitizeCsvCell(i.suggestion ?? ''),
        ].join(','),
      )
      .join('\n');
    const blob = new Blob([`\uFEFF${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `import-issues-${preview.previewToken}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <DataStudioPageHeader
        breadcrumb="Nhập dữ liệu"
        title="Không gian nhập dữ liệu CSV / JSON"
        description="Quy trình 4 bước: Tải dữ liệu → Kiểm tra (Dry-run) → Xem trước chuẩn hóa → Xác nhận nhập."
        actions={
          <a href={dataStudioApi.getImportTemplateUrl()} download="locavia-places-template.csv">
            <Button variant="outline" size="sm">
              <Download className="size-4" />
              Tải CSV Template
            </Button>
          </a>
        }
      />

      {/* Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(
          [
            [1, 'Bước 1: Tải dữ liệu'],
            [2, 'Bước 2: Kiểm tra (Dry-run)'],
            [3, 'Bước 3: Xem trước dữ liệu'],
            [4, 'Bước 4: Xác nhận nhập'],
          ] as const
        ).map(([s, label]) => {
          const disabled = s > 1 && !preview;
          return (
            <button
              key={s}
              type="button"
              disabled={disabled}
              onClick={() => setStep(s)}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
                step === s
                  ? 'border-primary bg-primary-soft text-primary'
                  : 'border-line bg-card text-ink/80 hover:bg-cream',
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* STEP 1 */}
      {step === 1 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-2xl border border-line bg-card p-6 space-y-4">
            <label
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) void handleFile(f);
              }}
              className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-cream/30 px-6 py-12 text-center cursor-pointer hover:border-primary/60 transition-colors"
            >
              <UploadCloud className="size-8 text-primary" />
              <p className="mt-3 text-sm font-semibold text-ink">Kéo thả tệp CSV hoặc JSON vào đây</p>
              <p className="mt-1 text-xs text-muted">Hoặc bấm để chọn tệp từ máy tính (tối đa 2 MB, 500 dòng)</p>
              <input
                type="file"
                accept=".csv,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleFile(f);
                }}
              />
            </label>

            {fileError && <ErrorState message={fileError} />}
            {dryRunError && <ErrorState message={dryRunError} onRetry={runDryRun} />}

            {fileName && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-cream/40 px-4 py-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <FileSpreadsheet className="size-4 text-primary" />
                  <div>
                    <p className="font-semibold text-ink">{fileName}</p>
                    <p className="text-muted">
                      {(fileSize / 1024).toFixed(1)} KB • Định dạng {fileType.toUpperCase()}
                    </p>
                  </div>
                </div>
                <Button variant="primary" size="sm" onClick={runDryRun} disabled={loadingDryRun}>
                  {loadingDryRun ? 'Đang kiểm tra...' : 'Chạy kiểm tra Dry-run'}
                </Button>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-card p-5 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-ink">Hướng dẫn chuẩn bị dữ liệu</h3>
            <ul className="list-disc pl-4 space-y-1.5 text-muted">
              <li>Sử dụng CSV UTF-8 hoặc JSON mảng đối tượng.</li>
              <li>Cột bắt buộc: <code className="text-ink">name</code>, <code className="text-ink">address</code>.</li>
              <li>Không điền tọa độ hoặc giá giả nếu chưa xác minh — để trống nếu thiếu.</li>
              <li>Dry-run chỉ kiểm tra và chuẩn hóa, <strong>không ghi</strong> vào database.</li>
              <li>Chưa hỗ trợ đọc trực tiếp file Excel (.xlsx) ở backend.</li>
            </ul>
          </div>
        </div>
      )}

      {/* STEP 2 */}
      {step === 2 && preview && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <DataMetricCard label="Tổng số dòng" value={preview.totalRows} />
            <DataMetricCard label="Dòng hợp lệ" value={preview.validRows} />
            <DataMetricCard label="Có cảnh báo" value={preview.warningRows} />
            <DataMetricCard label="Dòng lỗi" value={preview.errorRows} />
            <DataMetricCard label="Nghi ngờ trùng" value={preview.duplicateSuspectRows} />
            <DataMetricCard label="Đủ điều kiện duyệt" value={preview.eligibleForReviewRows} />
          </div>

          <div className="rounded-2xl border border-line bg-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-ink">
                Danh sách lỗi & cảnh báo ({preview.issues.length})
              </h3>
              <div className="flex gap-2">
                {preview.issues.length > 0 && (
                  <Button variant="outline" size="sm" onClick={exportIssuesCsv}>
                    <Download className="size-3.5" />
                    Xuất báo cáo lỗi (.csv)
                  </Button>
                )}
                <Button variant="primary" size="sm" onClick={() => setStep(3)}>
                  Xem bảng dữ liệu chuẩn hóa →
                </Button>
              </div>
            </div>

            {preview.issues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-xl bg-leaf-soft/60 px-4 py-3 text-xs font-medium text-leaf-deep">
                <CheckCircle2 className="size-4" />
                Tất cả các dòng đều hợp lệ, không có lỗi hoặc cảnh báo.
              </div>
            ) : (
              <div className="max-h-96 overflow-y-auto divide-y divide-line text-xs">
                {preview.issues.map((issue, idx) => (
                  <div key={idx} className="flex items-start gap-3 py-2.5">
                    {issue.severity === 'error' ? (
                      <XCircle className="size-4 shrink-0 text-primary mt-0.5" />
                    ) : (
                      <AlertTriangle className="size-4 shrink-0 text-sun mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink">
                        Dòng #{issue.rowNumber} • Trường <code className="text-primary">{issue.field}</code> ({issue.code})
                      </p>
                      <p className="text-muted">{issue.message}</p>
                      {issue.suggestion && (
                        <p className="mt-0.5 text-[11px] text-leaf-deep">Gợi ý: {issue.suggestion}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* STEP 3 */}
      {step === 3 && preview && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-card p-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm tên quán, địa chỉ..."
                  className="h-9 rounded-xl border border-line bg-cream/30 pl-9 pr-3 text-xs focus:border-primary focus:outline-none"
                />
              </div>
              <select
                value={rowFilter}
                onChange={(e) => setRowFilter(e.target.value as typeof rowFilter)}
                className="h-9 rounded-xl border border-line bg-cream/30 px-3 text-xs focus:border-primary focus:outline-none"
              >
                <option value="all">Tất cả ({preview.totalRows})</option>
                <option value="valid">Hợp lệ ({preview.validRows})</option>
                <option value="warning">Cảnh báo ({preview.warningRows})</option>
                <option value="error">Lỗi ({preview.errorRows})</option>
                <option value="duplicate">Nghi trùng ({preview.duplicateSuspectRows})</option>
              </select>
            </div>
            <Button variant="primary" size="sm" onClick={() => setStep(4)}>
              Tiếp tục bước xác nhận →
            </Button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line bg-cream/60 text-[11px] font-bold uppercase text-muted">
                  <tr>
                    <th className="px-3 py-3">#</th>
                    <th className="px-3 py-3">Tên quán</th>
                    <th className="px-3 py-3">Danh mục / Món</th>
                    <th className="px-3 py-3">Địa chỉ & Khu vực</th>
                    <th className="px-3 py-3">Tọa độ</th>
                    <th className="px-3 py-3">Khoảng giá</th>
                    <th className="px-3 py-3">Độ đầy đủ</th>
                    <th className="px-3 py-3">Trạng thái</th>
                    <th className="px-3 py-3">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredRows.map((row) => (
                    <tr key={row.rowNumber} className="hover:bg-cream/30">
                      <td className="px-3 py-2.5 font-mono text-muted">{row.rowNumber}</td>
                      <td className="px-3 py-2.5 font-semibold text-ink">
                        {row.name || <span className="text-primary">(Thiếu tên)</span>}
                        {row.duplicateSuspectOfRow !== null && (
                          <span className="ml-1.5 rounded bg-sun-soft px-1.5 py-0.5 text-[10px] text-ink">
                            Nghi trùng #{row.duplicateSuspectOfRow}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-muted">
                        {row.dishType ?? '—'}
                        {row.signatureDishes.length > 0 && ` • ${row.signatureDishes.join(', ')}`}
                      </td>
                      <td className="px-3 py-2.5 text-muted">
                        {row.address || '—'} {row.district ? `(${row.district})` : ''}
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {row.lat !== null && row.lng !== null ? `${row.lat}, ${row.lng}` : 'Chưa có'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {row.priceMinVnd !== null || row.priceMaxVnd !== null
                          ? `${row.priceMinVnd ?? '?'} – ${row.priceMaxVnd ?? '?'} đ`
                          : 'Chưa có'}
                      </td>
                      <td className="px-3 py-2.5">
                        <DataQualityIndicator score={row.completenessScore} />
                      </td>
                      <td className="px-3 py-2.5">
                        {row.rowStatus === 'valid' && <span className="text-leaf-deep font-semibold">Hợp lệ</span>}
                        {row.rowStatus === 'warning' && <span className="text-sun font-semibold">Cảnh báo</span>}
                        {row.rowStatus === 'error' && <span className="text-primary font-semibold">Lỗi</span>}
                      </td>
                      <td className="px-3 py-2.5">
                        <Button variant="ghost" size="sm" onClick={() => setShowRawRow(row)}>
                          Gốc / Chuẩn hóa
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {showRawRow && (
            <div className="rounded-2xl border border-line bg-card p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-ink">So sánh dữ liệu dòng #{showRawRow.rowNumber}</h4>
                <Button variant="ghost" size="sm" onClick={() => setShowRawRow(null)}>
                  Đóng
                </Button>
              </div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <pre className="overflow-x-auto rounded-xl bg-cream/50 p-3 font-mono text-[11px]">
                  {JSON.stringify(showRawRow.raw, null, 2)}
                </pre>
                <pre className="overflow-x-auto rounded-xl bg-leaf-soft/40 p-3 font-mono text-[11px]">
                  {JSON.stringify(
                    {
                      name: showRawRow.name,
                      address: showRawRow.address,
                      district: showRawRow.district,
                      lat: showRawRow.lat,
                      lng: showRawRow.lng,
                      dishType: showRawRow.dishType,
                      priceMinVnd: showRawRow.priceMinVnd,
                      priceMaxVnd: showRawRow.priceMaxVnd,
                      missingFields: showRawRow.missingFields,
                    },
                    null,
                    2,
                  )}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}

      {/* STEP 4 */}
      {step === 4 && preview && (
        <div className="rounded-2xl border border-line bg-card p-6 space-y-4">
          <h3 className="text-base font-bold text-ink">Xác nhận nhập dữ liệu vào hệ thống</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <DataMetricCard label="Đủ điều kiện nhập (DRAFT/PENDING)" value={preview.eligibleForReviewRows} />
            <DataMetricCard label="Bản ghi bị loại do lỗi" value={preview.errorRows} />
            <DataMetricCard label="Cảnh báo cần lưu ý" value={preview.warningRows} />
          </div>

          {!preview.confirmSupported && (
            <div className="flex items-start gap-3 rounded-xl border border-sun/40 bg-sun-soft/60 p-4 text-xs text-ink">
              <Lock className="size-4 shrink-0 text-primary mt-0.5" />
              <div>
                <p className="font-bold">Thao tác ghi database đang được vô hiệu hóa an toàn</p>
                <p className="mt-1 text-muted">{preview.confirmBlockedReason}</p>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setStep(3)}>
              ← Quay lại xem trước
            </Button>
            <Button variant="primary" size="sm" disabled={!preview.confirmSupported}>
              Xác nhận nhập dữ liệu
            </Button>
          </div>
        </div>
      )}

      {step > 1 && !preview && (
        <EmptyState
          title="Chưa có dữ liệu kiểm tra"
          description="Vui lòng quay lại Bước 1 để tải tệp CSV/JSON và chạy Dry-run."
        />
      )}
    </div>
  );
}
