'use client';

import { useEffect, useMemo, useState } from 'react';
import { LocateFixed } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import type { PlaceSummary } from '@locavia/shared';
import { fetchPlaces } from '@/lib/api/places';
import { DEMO_PLACES } from '@/lib/demo-places';
import { getDish } from './dish-icons';
import { MapTopBar } from './MapTopBar';
import { MapView } from './MapView';
import { PlaceSheet } from './PlaceSheet';

/** Màn hình chính map-first: bản đồ + tìm kiếm + lọc món + thẻ quán */
export function MapScreen() {
  const t = useTranslations('map');
  const locale = useLocale() as 'vi' | 'en';
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [demo, setDemo] = useState(false);
  const [query, setQuery] = useState('');
  const [dish, setDish] = useState<string | null>(null);
  const [selected, setSelected] = useState<PlaceSummary | null>(null);

  useEffect(() => {
    fetchPlaces()
      .catch(() => [] as PlaceSummary[])
      .then((data) => {
        // Backend chưa có quán → dùng dữ liệu demo khi dev để dựng giao diện
        if (data.length === 0 && process.env.NODE_ENV !== 'production') {
          setPlaces(DEMO_PLACES);
          setDemo(true);
        } else {
          setPlaces(data);
        }
      });
  }, []);

  const filtered = useMemo(() => {
    const q = normalize(query);
    return places.filter((p) => {
      if (dish && (p.iconKey ?? p.dishType) !== dish) return false;
      if (!q) return true;
      const d = getDish(p.iconKey ?? p.dishType);
      return [p.name, p.address, p.district, d.vi, d.en].some((s) => s && normalize(s).includes(q));
    });
  }, [places, query, dish]);

  return (
    <div className="relative h-full overflow-hidden">
      <MapView places={filtered} selectedId={selected?.id ?? null} onSelect={setSelected} locale={locale} />
      <MapTopBar query={query} onQuery={setQuery} dish={dish} onDish={setDish} locale={locale} resultCount={filtered.length} />

      {demo && (
        <p className="absolute top-[calc(max(12px,env(safe-area-inset-top))+118px)] right-4 z-10 rounded-pill bg-sun px-3 py-1 text-xs font-bold text-ink shadow-float">
          {t('demoData')}
        </p>
      )}

      <button
        className="absolute right-4 bottom-31 z-10 grid size-12 place-items-center rounded-full bg-card text-water shadow-float active:scale-95"
        aria-label={t('nearMe')}
        title={t('nearMe')}
        // TODO: lấy vị trí (lib/geolocation) và bay tới; không bắt buộc để xem bản đồ (FR-06)
        onClick={() => undefined}
      >
        <LocateFixed className="size-5" />
      </button>

      <PlaceSheet place={selected} onClose={() => setSelected(null)} locale={locale} />
    </div>
  );
}

/** Bỏ dấu tiếng Việt để tìm "mi quang" ra "Mì Quảng" */
function normalize(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}
