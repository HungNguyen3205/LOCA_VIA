'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import type { PlaceDetail, PlaceSummary } from '@locavia/shared';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import {
  DataStudioPageHeader,
  ErrorState,
  LoadingSkeleton,
  ReviewStatusLabel,
} from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';

export default function FoodPlaceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const [data, setData] = useState<(PlaceSummary & Partial<PlaceDetail>) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    dataStudioApi
      .fetchPlaceDetail(id)
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Không tìm thấy quán ăn.'))
      .finally(() => setLoading(false));
  }, [id]);

  return (
    <div className="space-y-5">
      <DataStudioPageHeader
        breadcrumb={`Thư viện quán ăn / ${id}`}
        title={data?.name ?? 'Chi tiết quán ăn'}
        description="Thông tin chi tiết quán ăn từ API /api/places/:id."
        actions={
          <Link href="/admin/data-studio/places">
            <Button variant="outline" size="sm">
              <ArrowLeft className="size-4" />
              Quay lại thư viện
            </Button>
          </Link>
        }
      />

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : error || !data ? (
        <ErrorState message={error ?? 'Không tìm thấy dữ liệu quán ăn.'} />
      ) : (
        <div className="rounded-2xl border border-line bg-card p-5 space-y-4 text-xs">
          <ReviewStatusLabel status={data.status} />
          <p><span className="text-muted">Địa chỉ:</span> {data.address}</p>
          <p><span className="text-muted">Khu vực:</span> {data.district ?? 'Chưa rõ'}</p>
          <p><span className="text-muted">Tọa độ:</span> {data.location ? `${data.location.lat}, ${data.location.lng}` : 'Chưa có'}</p>
          <p><span className="text-muted">Mô tả:</span> {data.description ?? 'Chưa có thông tin'}</p>
        </div>
      )}
    </div>
  );
}
