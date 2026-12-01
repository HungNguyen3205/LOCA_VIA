'use client';

import { useEffect, useState } from 'react';
import type { PlaceDetail, PlaceSummary } from '@locavia/shared';
import { MapPin, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ReviewStatusLabel } from '@/components/data-studio/StudioPrimitives';
import { dataStudioApi } from '@/lib/api/data-studio';

export function FoodPlaceDetailDrawer({
  placeId,
  initialSummary,
  onClose,
}: {
  placeId: string | null;
  initialSummary?: PlaceSummary | null;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'overview' | 'location' | 'menu' | 'photos' | 'quality'>('overview');
  const [detail, setDetail] = useState<(PlaceSummary & Partial<PlaceDetail>) | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!placeId) return;
    setLoading(true);
    dataStudioApi
      .fetchPlaceDetail(placeId)
      .then((res) => setDetail(res))
      .catch(() => setDetail(initialSummary ?? null))
      .finally(() => setLoading(false));
  }, [placeId, initialSummary]);

  if (!placeId) return null;
  const item: (PlaceSummary & Partial<PlaceDetail>) | null = detail ?? initialSummary ?? null;

  const missingFields: string[] = [];
  if (!item?.district) missingFields.push('district');
  if (!detail?.openingHours) missingFields.push('opening_hours');
  if (item?.priceMinVnd == null && item?.priceMaxVnd == null) missingFields.push('price_range');
  if (!item?.coverPhoto) missingFields.push('cover_photo');

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink/35 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-xl flex-col border-l border-line bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-mono text-muted">{placeId}</p>
            <h2 className="truncate text-base font-bold text-ink">{item?.name ?? 'Chi tiết quán ăn'}</h2>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Đóng">
            <X className="size-4" />
          </Button>
        </div>

        <div className="flex gap-1 overflow-x-auto border-b border-line px-5 pt-2">
          {(
            [
              ['overview', 'Tổng quan'],
              ['location', 'Địa chỉ & Vị trí'],
              ['menu', 'Menu & Giá'],
              ['photos', 'Hình ảnh'],
              ['quality', 'Chất lượng'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`whitespace-nowrap border-b-2 px-3 py-2 text-xs font-semibold cursor-pointer ${
                tab === k ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-ink'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs space-y-4">
          {loading && <p className="text-muted">Đang tải chi tiết từ backend...</p>}
          {!loading && !item && <p className="text-primary">Không tìm thấy thông tin quán.</p>}

          {item && tab === 'overview' && (
            <div className="space-y-3">
              <ReviewStatusLabel status={item.status} />
              <div className="rounded-xl border border-line bg-cream/30 p-4 space-y-2">
                <p><span className="text-muted">Danh mục món:</span> <strong>{item.dishType ?? 'Chưa rõ'}</strong></p>
                <p><span className="text-muted">Mô tả:</span> {item.description ?? 'Chưa có thông tin'}</p>
              </div>
            </div>
          )}

          {item && tab === 'location' && (
            <div className="rounded-xl border border-line bg-cream/30 p-4 space-y-2">
              <p><span className="text-muted">Địa chỉ:</span> {item.address}</p>
              <p><span className="text-muted">Khu vực:</span> {item.district ?? 'Chưa rõ'}</p>
              <p className="flex items-center gap-1 font-mono">
                <MapPin className="size-3.5 text-primary" />
                {item.location ? `${item.location.lat}, ${item.location.lng}` : 'Chưa có tọa độ'}
              </p>
            </div>
          )}

          {item && tab === 'menu' && (
            <div className="space-y-3">
              <div className="rounded-xl border border-line bg-cream/30 p-4">
                <p>
                  <span className="text-muted">Khoảng giá:</span>{' '}
                  {item.priceMinVnd != null || item.priceMaxVnd != null
                    ? `${new Intl.NumberFormat('vi-VN').format(item.priceMinVnd ?? 0)} – ${new Intl.NumberFormat('vi-VN').format(item.priceMaxVnd ?? 0)} ₫`
                    : 'Chưa có thông tin'}
                </p>
              </div>
              {item.menu && item.menu.length > 0 ? (
                <ul className="divide-y divide-line rounded-xl border border-line bg-card px-4">
                  {item.menu.map((m, idx) => (
                    <li key={idx} className="flex justify-between py-2.5">
                      <span>{m.name}</span>
                      <span className="font-semibold">
                        {m.priceVnd ? `${new Intl.NumberFormat('vi-VN').format(m.priceVnd)} ₫` : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted">Chưa có danh sách món ăn chi tiết trong menu_items.</p>
              )}
            </div>
          )}

          {item && tab === 'photos' && (
            <div className="rounded-xl border border-dashed border-line p-6 text-center text-muted">
              {item.photos && item.photos.length > 0
                ? `${item.photos.length} hình ảnh đã lưu.`
                : 'Chưa có hình ảnh nào được lưu trong place_photos.'}
            </div>
          )}

          {item && tab === 'quality' && (
            <div className="rounded-xl border border-line bg-cream/30 p-4 space-y-2">
              <p className="font-semibold text-ink">Các trường còn thiếu:</p>
              <p className="text-muted">
                {missingFields.length > 0 ? missingFields.join(', ') : 'Đầy đủ các trường cơ bản.'}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
