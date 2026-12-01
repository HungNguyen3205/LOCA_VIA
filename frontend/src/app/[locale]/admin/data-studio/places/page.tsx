'use client';

import { useEffect, useMemo, useState } from 'react';
import type { PlaceSummary } from '@locavia/shared';
import { Eye, FileUp, Search } from 'lucide-react';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { FoodPlaceDetailDrawer } from '@/components/data-studio/FoodPlaceDetailDrawer';
import {
  DataStudioPageHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';

export default function FoodPlacesLibraryPage() {
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [selectedPlace, setSelectedPlace] = useState<PlaceSummary | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await dataStudioApi.fetchPlaces();
      setPlaces(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kết nối API /api/places.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const districts = useMemo(
    () => Array.from(new Set(places.map((p) => p.district).filter(Boolean))) as string[],
    [places],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return places.filter((p) => {
      if (districtFilter !== 'all' && p.district !== districtFilter) return false;
      if (q) {
        const hay = `${p.name} ${p.address} ${p.dishType ?? ''} ${p.district ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [places, search, districtFilter]);

  return (
    <div className="space-y-5">
      <DataStudioPageHeader
        breadcrumb="Thư viện quán ăn"
        title="Thư viện quán ăn (food_places)"
        description="Danh sách quán ăn lấy trực tiếp từ Places API (/api/places)."
        actions={
          <Link href="/admin/data-studio/imports">
            <Button variant="primary" size="sm">
              <FileUp className="size-4" />
              Nhập từ CSV/JSON
            </Button>
          </Link>
        }
        filters={
          <>
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên quán, địa chỉ, món..."
                className="h-9 w-full rounded-xl border border-line bg-card pl-9 pr-3 text-xs focus:border-primary focus:outline-none"
              />
            </div>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="h-9 rounded-xl border border-line bg-card px-3 text-xs focus:border-primary focus:outline-none"
            >
              <option value="all">Tất cả khu vực</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </>
        }
      />

      {loading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Chưa có quán ăn nào từ backend"
          description="Backend /api/places hiện trả về danh sách trống (DatabaseModule đang chờ kết nối PostgreSQL). Bạn có thể kiểm tra dữ liệu mẫu tại bước Nhập dữ liệu."
          action={
            <Link href="/admin/data-studio/imports">
              <Button variant="primary" size="sm">
                Đi tới Nhập dữ liệu CSV/JSON
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-cream/60 text-[11px] font-bold uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Tên quán</th>
                  <th className="px-4 py-3">Món / Danh mục</th>
                  <th className="px-4 py-3">Địa chỉ</th>
                  <th className="px-4 py-3">Khu vực</th>
                  <th className="px-4 py-3">Khoảng giá</th>
                  <th className="px-4 py-3">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedPlace(p)}
                    className="cursor-pointer hover:bg-cream/30"
                  >
                    <td className="px-4 py-3 font-semibold text-ink">{p.name}</td>
                    <td className="px-4 py-3 text-muted">{p.dishType ?? '—'}</td>
                    <td className="px-4 py-3 text-muted">{p.address}</td>
                    <td className="px-4 py-3">{p.district ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {p.priceMinVnd != null || p.priceMaxVnd != null
                        ? `${p.priceMinVnd ?? '?'} – ${p.priceMaxVnd ?? '?'} ₫`
                        : 'Chưa có'}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedPlace(p)}>
                          <Eye className="size-3.5" />
                          Xem
                        </Button>
                        <Link href={`/admin/data-studio/places/${p.id}`} className="text-primary font-semibold hover:underline">
                          Trang chi tiết
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <FoodPlaceDetailDrawer
        placeId={selectedPlace?.id ?? null}
        initialSummary={selectedPlace}
        onClose={() => setSelectedPlace(null)}
      />
    </div>
  );
}
