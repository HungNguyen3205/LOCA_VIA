'use client';

import { useEffect, useState } from 'react';
import type { ModerationQueueRecord, PlaceSubmissionRecord } from '@locavia/shared';
import { Lock } from 'lucide-react';
import {
  DataStudioPageHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  ReviewStatusLabel,
} from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';

export default function ReviewCenterPage() {
  const [submissions, setSubmissions] = useState<PlaceSubmissionRecord[]>([]);
  const [moderation, setModeration] = useState<ModerationQueueRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [subs, mods] = await Promise.all([
        dataStudioApi.fetchSubmissions(),
        dataStudioApi.fetchModerationQueue(),
      ]);
      setSubmissions(subs);
      setModeration(mods);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải hàng chờ kiểm duyệt.');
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
        breadcrumb="Kiểm duyệt dữ liệu"
        title="Trung tâm kiểm duyệt & xác minh"
        description="Phân biệt rõ: Hợp lệ cấu trúc ≠ Đầy đủ ≠ Xác minh thực tế ≠ Phê duyệt nội bộ ≠ Xuất bản công khai."
      />

      <div className="flex items-start gap-2.5 rounded-2xl border border-sun/40 bg-sun-soft/60 p-4 text-xs">
        <Lock className="size-4 shrink-0 text-primary mt-0.5" />
        <div>
          <p className="font-bold text-ink">Danh sách đọc từ hàng chờ thật</p>
          <p className="text-muted">
            Quán + cảm nhận chờ duyệt lấy từ <code className="text-ink">GET /api/moderation</code>. Duyệt cảm nhận tại trang
            Kiểm duyệt cảm nhận (<code className="text-ink">/admin/moderation</code>); <code className="text-ink">SubmissionsModule</code> chưa nối DB.
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : submissions.length === 0 && moderation.length === 0 ? (
        <EmptyState
          title="Hàng chờ kiểm duyệt đang trống"
          description="Chưa có đề xuất quán ăn hoặc bản ghi cần duyệt từ /api/submissions và /api/moderation."
        />
      ) : (
        <div className="rounded-2xl border border-line bg-card divide-y divide-line text-xs">
          {submissions.map((s) => (
            <div key={s.id} className="flex items-center justify-between p-4">
              <div>
                <p className="font-semibold text-ink">Đề xuất #{s.id}</p>
                <p className="text-muted">{JSON.stringify(s.payload)}</p>
              </div>
              <ReviewStatusLabel status={s.status} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
