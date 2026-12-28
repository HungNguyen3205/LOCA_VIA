'use client';

import { useEffect, useMemo, useState } from 'react';
import type { PlaceSummary } from '@locavia/shared';
import { Eye, Search } from 'lucide-react';
import { useDishes } from '@/components/map/dish-icons';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/components/place/place-bits';
import { FoodPlaceDetailDrawer } from '@/components/data-studio/FoodPlaceDetailDrawer';
import { StudioToast, type ToastMessage } from '@/components/data-studio/StudioToast';
import {
  DataStudioPageHeader,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';

export default function FoodPlacesLibraryPage() {
  const dishes = useDishes();
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [districtFilter, setDistrictFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [iconFilter, setIconFilter] = useState('all');
  const [localOnly, setLocalOnly] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<PlaceSummary | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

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

  const dishMap = useMemo(() => new Map(dishes.map((d) => [d.key, d])), [dishes]);

  const iconCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of places) {
      const k = p.iconKey ?? p.dishType ?? '__none__';
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  }, [places]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return places.filter((p) => {
      if (localOnly && !p.isLocal) return false;
      if (districtFilter !== 'all' && p.district !== districtFilter) return false;
      if (categoryFilter !== 'all' && p.mealCategory !== categoryFilter) return false;
      const placeIcon = p.iconKey ?? p.dishType ?? '__none__';
      if (iconFilter !== 'all' && placeIcon !== iconFilter) return false;
      if (q) {
        const dishVi = dishMap.get(placeIcon)?.vi ?? '';
        const hay = `${p.name} ${p.address} ${p.dishType ?? ''} ${dishVi} ${p.district ?? ''} ${p.isLocal ? '#local local' : ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [places, search, districtFilter, categoryFilter, iconFilter, localOnly, dishMap]);

  return (
    <div className="space-y-5">
      <DataStudioPageHeader
        breadcrumb="Thư viện quán ăn"
        title="Thư viện quán ăn (food_places)"
        description="Danh sách quán ăn lấy trực tiếp từ Places API (/api/places)."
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
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 rounded-xl border border-line bg-card px-3 text-xs focus:border-primary focus:outline-none"
            >
              <option value="all">Tất cả phân loại</option>
              <option value="bua-chinh">🍜 Ăn no</option>
              <option value="an-vat">🍢 Ăn vặt</option>
              <option value="quan-nuoc">☕ Đồ uống</option>
            </select>
            <select
              value={iconFilter}
              onChange={(e) => setIconFilter(e.target.value)}
              aria-label="Lọc theo icon món ăn"
              className="h-9 rounded-xl border border-line bg-card px-3 text-xs focus:border-primary focus:outline-none"
            >
              <option value="all">Tất cả icon ({places.length})</option>
              {dishes.map((d) => {
                const count = iconCounts.get(d.key) ?? 0;
                return (
                  <option key={d.key} value={d.key}>
                    {d.vi} ({count})
                  </option>
                );
              })}
              {(iconCounts.get('__none__') ?? 0) > 0 && (
                <option value="__none__">Chưa gắn icon ({iconCounts.get('__none__')})</option>
              )}
            </select>
            <select
              value={districtFilter}
              onChange={(e) => setDistrictFilter(e.target.value)}
              className="h-9 rounded-xl border border-line bg-card px-3 text-xs focus:border-primary focus:outline-none"
            >
              <option value="all">Tất cả phường / khu vực</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setLocalOnly((v) => !v)}
              className={`h-9 cursor-pointer rounded-xl border px-3 text-xs font-extrabold transition-colors ${
                localOnly
                  ? 'border-primary bg-primary text-white'
                  : 'border-line bg-card text-muted hover:border-primary/40 hover:text-ink'
              }`}
            >
              #Local ({places.filter((p) => p.isLocal).length})
            </button>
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
          description="Thư viện sẽ hiển thị quán sau khi dữ liệu quán ăn được nạp vào hệ thống."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-cream/60 text-[11px] font-bold uppercase text-muted">
                <tr>
                  <th className="px-4 py-3">Tên quán</th>
                  <th className="px-4 py-3">Phân loại</th>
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
                    <td className="px-4 py-3 font-semibold text-ink">
                      <span>{p.name}</span>
                      {p.isLocal && (
                        <span className="ml-1.5 rounded-pill border border-primary/40 bg-primary-soft px-1.5 py-0.5 text-[10px] font-extrabold text-primary">
                          #Local
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink">
                      {p.mealCategory === 'bua-chinh'
                        ? '🍜 Ăn no'
                        : p.mealCategory === 'an-vat'
                          ? '🍢 Ăn vặt'
                          : p.mealCategory === 'quan-nuoc'
                            ? '☕ Đồ uống'
                            : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {(() => {
                        const key = p.iconKey ?? p.dishType;
                        const dish = key ? dishMap.get(key) : null;
                        if (dish) {
                          return (
                            <span className="inline-flex items-center gap-1.5 text-ink">
                              {dish.icon ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={dish.icon} alt="" className="size-4 shrink-0 object-contain" />
                              ) : (
                                <span>{dish.emoji}</span>
                              )}
                              <span>{dish.vi}</span>
                            </span>
                          );
                        }
                        return <span className="text-muted">{key ?? '—'}</span>;
                      })()}
                    </td>
                    <td className="px-4 py-3 text-muted">{p.address}</td>
                    <td className="px-4 py-3">{p.district ?? '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {formatPrice(p) ?? <span className="text-muted">Chưa có</span>}
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="sm" onClick={() => setSelectedPlace(p)}>
                        <Eye className="size-3.5" />
                        Xem
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StudioToast toast={toast} onClose={() => setToast(null)} />
      <FoodPlaceDetailDrawer
        placeId={selectedPlace?.id ?? null}
        initialSummary={selectedPlace}
        onClose={() => setSelectedPlace(null)}
        onSaved={() => void load()}
        onDeleted={(placeName) => {
          setSelectedPlace(null);
          setToast({
            id: Date.now(),
            type: 'success',
            title: 'Xóa quán thành công',
            description: `Đã xóa vĩnh viễn quán "${placeName}".`,
          });
          void load();
        }}
      />
    </div>
  );
}
