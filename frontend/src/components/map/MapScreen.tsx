'use client';

import { useEffect, useMemo, useState } from 'react';
import { LoaderCircle, LocateFixed } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { fetchPlaces } from '@/lib/api/places';
import { DEMO_PLACES } from '@/lib/demo-places';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn } from '@/lib/utils';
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
  // Vị trí người dùng: chỉ giữ trong bộ nhớ trình duyệt để vẽ chấm + tính khoảng cách, không gửi đi (RULE-03)
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  async function locate() {
    setLocating(true);
    setLocError(null);
    try {
      const pos = await getCurrentPosition();
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      setLocError((e as GeolocationPositionError)?.code === 1 ? t('locDenied') : t('locFailed'));
      setTimeout(() => setLocError(null), 4000);
    } finally {
      setLocating(false);
    }
  }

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
      <MapView places={filtered} selectedId={selected?.id ?? null} onSelect={setSelected} userLocation={userLocation} locale={locale} />
      <MapTopBar query={query} onQuery={setQuery} dish={dish} onDish={setDish} locale={locale} resultCount={filtered.length} />

      {demo && (
        <p className="absolute top-[calc(max(12px,env(safe-area-inset-top))+118px)] right-4 z-10 rounded-pill bg-sun px-3 py-1 text-xs font-bold text-ink shadow-float">
          {t('demoData')}
        </p>
      )}

      {/* Không bắt buộc cấp quyền vị trí để xem bản đồ (FR-06) – chỉ xin khi bấm nút */}
      <button
        className={cn(
          'absolute right-4 bottom-31 z-10 grid size-12 place-items-center rounded-full shadow-float transition-colors active:scale-95',
          userLocation ? 'bg-sky text-white' : 'bg-card text-sky',
        )}
        aria-label={t('nearMe')}
        title={t('nearMe')}
        onClick={locate}
        disabled={locating}
      >
        {locating ? <LoaderCircle className="size-5 animate-spin" /> : <LocateFixed className="size-5" />}
      </button>

      <AnimatePresence>
        {locError && (
          <motion.p
            role="alert"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            className="absolute right-4 bottom-46 left-4 z-10 rounded-2xl bg-ink/90 px-4 py-3 text-sm font-medium text-white shadow-float"
          >
            {locError}
          </motion.p>
        )}
      </AnimatePresence>

      <PlaceSheet place={selected} onClose={() => setSelected(null)} userLocation={userLocation} onLocate={locate} locale={locale} />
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
