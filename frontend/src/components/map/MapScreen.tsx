'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Box, LoaderCircle, LocateFixed, MapPin, RotateCcw, SearchX, Square, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { matchesFilter, type GeoPoint, type PlaceSummary, type PriceBand } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/components/place/place-bits';
import { ApiError } from '@/lib/api/client';
import { fetchPlaces } from '@/lib/api/places';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn } from '@/lib/utils';
import { dishVars, getDish } from './dish-icons';
import { MapTopBar } from './MapTopBar';
import { MapView } from './MapView';
import { PlaceSheet } from './PlaceSheet';

type LoadState = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; network: boolean };

const TILT_KEY = 'locavia:map-tilted';

/**
 * Màn hình chính map-first: bản đồ + tìm kiếm không dấu + lọc món/giá + thẻ quán.
 * Trạng thái riêng cho: đang tải, lỗi mạng/máy chủ (KHÔNG hiện như "không có quán"), không có quán khớp bộ lọc,
 * bản đồ không tải được (hiện danh sách thay thế), từ chối quyền vị trí (vẫn xem bản đồ bình thường).
 */
export function MapScreen() {
  const t = useTranslations('map');
  const locale = useLocale() as 'vi' | 'en';
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });
  const [query, setQuery] = useState('');
  const [dish, setDish] = useState<string | null>(null);
  const [price, setPrice] = useState<PriceBand | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tilted, setTilted] = useState(true);
  const [mapFailed, setMapFailed] = useState(false);
  // Vị trí người dùng: chỉ giữ trong bộ nhớ trình duyệt để vẽ chấm + tính khoảng cách, không gửi đi (RULE-03)
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoad({ kind: 'loading' });
    fetchPlaces()
      .then((data) => {
        setPlaces(data);
        setLoad({ kind: 'ready' });
      })
      .catch((e) => setLoad({ kind: 'error', network: e instanceof ApiError && e.isNetwork }));
  }, []);

  useEffect(() => {
    reload();
    try {
      // Nhớ lựa chọn góc nhìn trên máy này (tiện ích; lỗi thì bỏ qua) + người bật "giảm chuyển động" mặc định nhìn phẳng
      const saved = localStorage.getItem(TILT_KEY);
      if (saved != null) setTilted(saved === '1');
      else if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTilted(false);
    } catch {
      // bỏ qua
    }
  }, [reload]);

  function toggleTilt() {
    setTilted((v) => {
      try {
        localStorage.setItem(TILT_KEY, v ? '0' : '1');
      } catch {
        // bỏ qua
      }
      return !v;
    });
  }

  async function locate() {
    setLocating(true);
    setLocError(null);
    try {
      const pos = await getCurrentPosition();
      setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch (e) {
      setLocError((e as GeolocationPositionError)?.code === 1 ? t('locDenied') : t('locFailed'));
      setTimeout(() => setLocError(null), 5000);
    } finally {
      setLocating(false);
    }
  }

  const filtered = useMemo(() => places.filter((p) => matchesFilter(p, { q: query, dish, price })), [places, query, dish, price]);

  // Quán đang chọn không còn trong kết quả lọc → bỏ chọn để thẻ quán không lệch với bản đồ
  const selected = useMemo(() => filtered.find((p) => p.id === selectedId) ?? null, [filtered, selectedId]);
  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selectedId, selected]);

  const clearFilters = () => {
    setQuery('');
    setDish(null);
    setPrice(null);
  };
  const hasDemo = places.some((p) => p.isDemo);
  const empty = load.kind === 'ready' && filtered.length === 0;

  return (
    <div className="relative h-full overflow-hidden">
      {mapFailed ? (
        <PlaceList places={filtered} locale={locale} onRetry={() => window.location.reload()} />
      ) : (
        <MapView
          places={filtered}
          selectedId={selected?.id ?? null}
          onSelect={(p) => setSelectedId(p.id)}
          userLocation={userLocation}
          locale={locale}
          tilted={tilted}
          onMapError={() => setMapFailed(true)}
        />
      )}
      <MapTopBar
        query={query}
        onQuery={setQuery}
        dish={dish}
        onDish={setDish}
        price={price}
        onPrice={setPrice}
        locale={locale}
        resultCount={load.kind === 'ready' ? filtered.length : null}
      />

      {/* Thông báo trạng thái: nằm dưới thanh lọc, không che bản đồ quá nhiều */}
      <div className="pointer-events-none absolute inset-x-3 top-[calc(max(12px,env(safe-area-inset-top))+150px)] z-10 flex flex-col items-center gap-2">
        {load.kind === 'loading' && (
          <p role="status" className="pointer-events-auto flex items-center gap-2 rounded-pill bg-card/95 px-4 py-2 text-sm font-semibold shadow-float">
            <LoaderCircle className="size-4 animate-spin text-primary" />
            {t('loading')}
          </p>
        )}
        {load.kind === 'error' && (
          <div role="alert" className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-card/95 p-3 shadow-float">
            <WifiOff className="size-5 shrink-0 text-berry" />
            <p className="min-w-0 flex-1 text-sm font-medium">{t(load.network ? 'errorNetwork' : 'errorServer')}</p>
            <Button size="sm" variant="soft" onClick={reload}>
              <RotateCcw />
              {t('retry')}
            </Button>
          </div>
        )}
        {empty && (
          <div role="status" className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-card/95 p-3 shadow-float">
            <SearchX className="size-5 shrink-0 text-muted" />
            <p className="min-w-0 flex-1 text-sm font-medium">{places.length === 0 ? t('noPlaces') : price ? t('noMatchPrice') : t('noMatch')}</p>
            {places.length > 0 && (
              <Button size="sm" variant="soft" onClick={clearFilters}>
                {t('clearFilters')}
              </Button>
            )}
          </div>
        )}
        {hasDemo && load.kind === 'ready' && !empty && (
          <p className="rounded-pill bg-sun px-3 py-1 text-xs font-bold text-ink shadow-float">{t('demoData')}</p>
        )}
      </div>

      {!mapFailed && (
        <div className="absolute right-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 min-[380px]:right-4">
          {/* Nghiêng 2.5D ↔ nhìn phẳng; giữ nguyên vị trí và mức zoom */}
          <button
            className="grid size-12 place-items-center rounded-full bg-card text-ink shadow-float active:scale-95"
            aria-label={t(tilted ? 'viewFlat' : 'viewTilted')}
            title={t(tilted ? 'viewFlat' : 'viewTilted')}
            aria-pressed={!tilted}
            onClick={toggleTilt}
          >
            {tilted ? <Square className="size-5" /> : <Box className="size-5" />}
          </button>
          {/* Không bắt buộc cấp quyền vị trí để xem bản đồ (FR-06) – chỉ xin khi bấm nút */}
          <button
            className={cn(
              'grid size-12 place-items-center rounded-full shadow-float transition-colors active:scale-95',
              userLocation ? 'bg-sky text-white' : 'bg-card text-sky',
            )}
            aria-label={t('nearMe')}
            title={t('nearMe')}
            onClick={locate}
            disabled={locating}
          >
            {locating ? <LoaderCircle className="size-5 animate-spin" /> : <LocateFixed className="size-5" />}
          </button>
        </div>
      )}

      <AnimatePresence>
        {locError && (
          <motion.p
            role="alert"
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 12, opacity: 0 }}
            className="absolute right-3 bottom-[calc(216px+env(safe-area-inset-bottom))] left-3 z-10 rounded-2xl bg-ink/90 px-4 py-3 text-sm font-medium text-white shadow-float"
          >
            {locError}
          </motion.p>
        )}
      </AnimatePresence>

      <PlaceSheet place={selected} onClose={() => setSelectedId(null)} userLocation={userLocation} onLocate={locate} locale={locale} />
    </div>
  );
}

/** Dự phòng khi bản đồ không tải được (máy không hỗ trợ WebGL / mất mạng tile): vẫn tìm & mở được quán */
function PlaceList({ places, locale, onRetry }: { places: PlaceSummary[]; locale: 'vi' | 'en'; onRetry: () => void }) {
  const t = useTranslations('map');
  const tp = useTranslations('place');
  return (
    <div className="absolute inset-0 overflow-y-auto bg-cream px-3 pt-[calc(max(12px,env(safe-area-inset-top))+200px)] pb-28 min-[380px]:px-4">
      <div role="alert" className="mb-3 flex items-center gap-3 rounded-2xl bg-card p-3 shadow-float">
        <MapPin className="size-5 shrink-0 text-berry" />
        <p className="min-w-0 flex-1 text-sm font-medium">{t('mapFailed')}</p>
        <Button size="sm" variant="soft" onClick={onRetry}>
          <RotateCcw />
          {t('retry')}
        </Button>
      </div>
      <ul className="space-y-2">
        {places.map((p) => {
          const d = getDish(p.iconKey ?? p.dishType);
          return (
            <li key={p.id}>
              <Link href={`/places/${p.id}`} className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm" style={dishVars(d)}>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-(--dish-soft) text-2xl">{d.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{(locale === 'en' && p.nameEn) || p.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {d[locale]} · {formatPrice(p) ?? tp('noInfo')}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
