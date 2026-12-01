'use client';

import { useEffect, useState } from 'react';
import type { ImportJobRecord } from '@locavia/shared';
import { FileUp } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import {
  DataStudioPageHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';

export default function ImportHistoryPage() {
  const [jobs, setJobs] = useState<ImportJobRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await dataStudioApi.fetchImportJobs();
      setJobs(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải lịch sử nhập.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <DataStudioPageHeader
        breadcrumb="Lịch sử nhập"
        title="Lịch sử nhập dữ liệu (import_jobs)"
        description="Theo dõi các phiên nhập CSV/JSON đã xác nhận vào hệ thống."
        actions={
          <Link href="/admin/data-studio/imports">
            <Button variant="primary" size="sm">
              <FileUp className="size-4" />
              Tạo phiên nhập mới
            </Button>
          </Link>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : jobs.length === 0 ? (
        <EmptyState
          title="Chưa có lịch sử nhập dữ liệu"
          description="Endpoint /api/imports hiện trả về danh sách trống (chưa có phiên confirm import nào được lưu vào bảng import_jobs)."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-line bg-cream/60 text-[11px] font-bold uppercase text-muted">
              <tr>
                <th className="px-4 py-3">Job ID</th>
                <th className="px-4 py-3">Tên tệp</th>
                <th className="px-4 py-3">Tổng dòng</th>
                <th className="px-4 py-3">Hợp lệ</th>
                <th className="px-4 py-3">Ngày thực hiện</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="px-4 py-3 font-mono">{j.id}</td>
                  <td className="px-4 py-3 font-semibold">{j.fileName}</td>
                  <td className="px-4 py-3">{j.totalRows ?? '—'}</td>
                  <td className="px-4 py-3">{j.okRows ?? '—'}</td>
                  <td className="px-4 py-3">{new Date(j.createdAt).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
