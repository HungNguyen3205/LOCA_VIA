'use client';

import { useEffect, useState } from 'react';
import { CheckSquare, CopyCheck, FileUp, History, Store, UploadCloud } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import {
  DataMetricCard,
  DataStudioPageHeader,
  ErrorState,
  LoadingSkeleton,
} from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';

export default function DataStudioOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState({
    places: 0,
    imports: 0,
    submissions: 0,
    moderation: 0,
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [places, imports, submissions, moderation] = await Promise.all([
        dataStudioApi.fetchPlaces(),
        dataStudioApi.fetchImportJobs(),
        dataStudioApi.fetchSubmissions(),
        dataStudioApi.fetchModerationQueue(),
      ]);
      setCounts({
        places: places.length,
        imports: imports.length,
        submissions: submissions.length,
        moderation: moderation.length,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải số liệu từ backend.');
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
        breadcrumb="Tổng quan"
        title="Tổng quan dữ liệu quán ăn"
        description="Theo dõi số liệu thực tế từ backend LOCA_VIA. Các chỉ số chưa có API sẽ hiển thị trạng thái chưa hỗ trợ."
        actions={
          <Link href="/admin/data-studio/imports">
            <Button variant="primary" size="sm">
              <FileUp className="size-4" />
              Nhập CSV / JSON
            </Button>
          </Link>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <DataMetricCard
              label="Quán ăn (APPROVED)"
              value={counts.places}
              hint="Từ GET /api/places"
              icon={<Store className="size-4 text-primary" />}
            />
            <DataMetricCard
              label="Chờ kiểm duyệt"
              value={counts.submissions + counts.moderation}
              hint="Submissions + Moderation"
              icon={<CheckSquare className="size-4 text-sun" />}
            />
            <DataMetricCard
              label="Số lần nhập dữ liệu"
              value={counts.imports}
              hint="Từ GET /api/imports"
              icon={<History className="size-4 text-water" />}
            />
            <DataMetricCard label="Đã xác minh thực tế" value="Chưa hỗ trợ" hint="Cần bổ sung schema/API" />
            <DataMetricCard label="Cần bổ sung" value="Chưa hỗ trợ" hint="Chờ DatabaseModule" />
            <DataMetricCard
              label="Nghi ngờ trùng lặp"
              value="Dry-run"
              hint="Kiểm tra tại bước Import"
              icon={<CopyCheck className="size-4 text-grape" />}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-card p-5 space-y-3">
              <h3 className="text-sm font-bold text-ink">Thao tác nhanh</h3>
              <div className="flex flex-wrap gap-2">
                <Link href="/admin/data-studio/imports">
                  <Button variant="primary" size="sm">
                    <FileUp className="size-3.5" />
                    Nhập CSV / JSON (Dry-run)
                  </Button>
                </Link>
                <Link href="/admin/data-studio/collector">
                  <Button variant="outline" size="sm">
                    <UploadCloud className="size-3.5" />
                    Tiếp nhận nguồn
                  </Button>
                </Link>
                <Link href="/admin/data-studio/places">
                  <Button variant="outline" size="sm">
                    <Store className="size-3.5" />
                    Thư viện quán ăn
                  </Button>
                </Link>
                <Link href="/admin/data-studio/review">
                  <Button variant="outline" size="sm">
                    <CheckSquare className="size-3.5" />
                    Kiểm duyệt dữ liệu
                  </Button>
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-line bg-card/60 p-5 space-y-2 text-xs">
              <h3 className="text-sm font-bold text-ink">Trạng thái tích hợp Backend</h3>
              <p className="text-muted">
                Biểu đồ phân bố danh mục, nguồn dữ liệu và nhật ký hoạt động sẽ hiển thị tự động khi{' '}
                <code className="text-ink">DatabaseModule</code> và <code className="text-ink">AnalyticsService</code>{' '}
                được kết nối PostgreSQL/PostGIS.
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
