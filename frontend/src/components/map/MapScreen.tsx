'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Compass, Layers, LoaderCircle, LocateFixed, MapPin, Minus, Moon, Plus, RotateCcw, SearchX, Sun, WifiOff } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { matchesFilter, normalizeVi, type GeoPoint, type MealCategory, type PlaceSummary, type PriceBand, type RelevanceDimension } from '@locavia/shared';
import { Link, usePathname, useRouter } from '@/i18n/routing';
import { useAssistantChat } from '@/components/assistant/AssistantChatWidget';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/components/place/place-bits';
import { ApiError } from '@/lib/api/client';
import { fetchPlaces } from '@/lib/api/places';
import { getCurrentPosition } from '@/lib/geolocation';
import { dishVars, getDish } from './dish-icons';
import { MapTopBar } from './MapTopBar';
import { MapDock } from './MapDock';
import { MapView, type MapControls } from './MapView';
import { PlaceSheet } from './PlaceSheet';

type LoadState = { kind: 'loading' } | { kind: 'ready' } | { kind: 'error'; network: boolean };

const TILT_KEY = 'locavia:map-tilted';
const THEME_KEY = 'locavia:map-theme';
const MODELS_KEY = 'locavia:map-3d-models';

/**
 * Màn hình chính map-first: bản đồ + tìm kiếm không dấu + lọc món/giá + thẻ quán.
 * Trạng thái riêng cho: đang tải, lỗi mạng/máy chủ (KHÔNG hiện như "không có quán"), không có quán khớp bộ lọc,
 * bản đồ không tải được (hiện danh sách thay thế), từ chối quyền vị trí (vẫn xem bản đồ bình thường).
 */
export function MapScreen() {
  const t = useTranslations('map');
  const locale = useLocale() as 'vi' | 'en';
  const router = useRouter();
  const pathname = usePathname();
  const otherLocale = locale === 'vi' ? 'en' : 'vi';
  const [places, setPlaces] = useState<PlaceSummary[]>([]);
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });
  const food = useTranslations('foodStudio');
  const [nearRecommendations, setNearRecommendations] = useState(false);
  const [query, setQuery] = useState('');
  const [dish, setDish] = useState<string | null>(null);
  const [mealCategory, setMealCategory] = useState<MealCategory | null>(null);
  const [price, setPrice] = useState<PriceBand | null>(null);
  const [district, setDistrict] = useState<string | null>(null);
  const [characteristic, setCharacteristic] = useState<RelevanceDimension | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tilted, setTilted] = useState(true);
  const [mapTheme, setMapTheme] = useState<'light' | 'dark'>('light');
  // Mô hình 3D cột mốc (GLB): mặc định BẬT; tắt qua nút "lớp bản đồ" (nhớ lựa chọn), bật Tiết kiệm dữ liệu thì tắt sẵn
  const [models3d, setModels3d] = useState(true);
  const [bearing, setBearing] = useState(0);
  const mapControls = useRef<MapControls | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  // Vị trí người dùng: chỉ giữ trong bộ nhớ trình duyệt để vẽ chấm + tính khoảng cách, không gửi đi (RULE-03)
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const { focusedPlace, clearFocusedPlace } = useAssistantChat();

  const reload = useCallback((signal?: AbortSignal) => {
    setLoad({ kind: 'loading' });
    setPlaces([]);
    fetchPlaces(nearRecommendations)
      .then((data) => {
        if (signal?.aborted) return;
        setPlaces(data);
        setLoad({ kind: 'ready' });
      })
      .catch((e) => { if (!signal?.aborted) setLoad({ kind: 'error', network: e instanceof ApiError && e.isNetwork }); });
  }, [nearRecommendations]);

  useEffect(() => {
    const request = new AbortController();
    reload(request.signal);
    return () => request.abort();
  }, [reload]);

  useEffect(() => {
    try {
      // Nhớ lựa chọn góc nhìn trên máy này (tiện ích; lỗi thì bỏ qua) + người bật "giảm chuyển động" mặc định nhìn phẳng
      const saved = localStorage.getItem(TILT_KEY);
      if (saved != null) setTilted(saved === '1');
      else if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTilted(false);
      // Bản đồ sáng/tối: lựa chọn đã lưu, chưa có thì theo chế độ tối của máy
      const theme = localStorage.getItem(THEME_KEY);
      if (theme === 'dark' || theme === 'light') setMapTheme(theme);
      else if (window.matchMedia('(prefers-color-scheme: dark)').matches) setMapTheme('dark');
      const models = localStorage.getItem(MODELS_KEY);
      const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
      if (models === '0' || (models == null && saveData)) setModels3d(false);
    } catch {
      // bỏ qua
    }
  }, []);

  // Bản đồ tối → thanh tìm kiếm, nút bên phải và thanh điều hướng (class `map-chrome`) đổi theo; rời màn bản đồ thì trả lại
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.mapTheme = mapTheme;
    return () => {
      delete root.dataset.mapTheme;
    };
  }, [mapTheme]);

  function toggleModels() {
    setModels3d((v) => {
      try {
        localStorage.setItem(MODELS_KEY, v ? '0' : '1');
      } catch {
        // bỏ qua
      }
      return !v;
    });
  }

  function toggleTheme() {
    setMapTheme((v) => {
      const next = v === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_KEY, next);
      } catch {
        // bỏ qua
      }
      return next;
    });
  }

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

  const districts = useMemo(() => [...new Set(places.map((item) => item.district).filter((value): value is string => !!value))].sort(), [places]);
  const categories = useMemo(() => [...new Set(places.map((item) => item.iconKey ?? item.dishType).filter((value): value is string => !!value))].sort(), [places]);
  const characteristics = useMemo(() => [...new Set(places.flatMap((item) => item.localCharacteristics ?? []))], [places]);
  const filtered = useMemo(() => places.filter((p) => matchesFilter(p, { q: query, dish, mealCategory, price, district, characteristic })),
    [places, query, dish, mealCategory, price, district, characteristic]);

  // Quán đang chọn không còn trong kết quả lọc → bỏ chọn để thẻ quán không lệch với bản đồ
  const selected = useMemo(() => filtered.find((p) => p.id === selectedId) ?? null, [filtered, selectedId]);
  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selectedId, selected]);

  const clearFilters = useCallback(() => {
    setQuery('');
    setDish(null);
    setMealCategory(null);
    setPrice(null);
    setDistrict(null);
    setCharacteristic(null);
  }, []);

  // Khi người dùng bấm vào một quán trong khung Hỏi AI → khớp quán trên bản đồ, gỡ bộ lọc nếu đang che và bay tới quán đó
  useEffect(() => {
    if (!focusedPlace || places.length === 0) return;
    const targetName = normalizeVi(focusedPlace.restaurant);
    // AI trả về đúng id quán trong database (danh mục do backend dựng) → khớp theo id trước
    const matched =
      places.find((p) => p.id === focusedPlace.restaurant_id) ??
      places.find((p) => normalizeVi(p.name) === targetName) ??
      places.find((p) => {
        const pn = normalizeVi(p.name);
        return pn.includes(targetName) || targetName.includes(pn);
      }) ??
      places
        .map((p) => ({
          place: p,
          d: Math.hypot(p.location.lat - focusedPlace.latitude, p.location.lng - focusedPlace.longitude),
        }))
        .sort((a, b) => a.d - b.d)
        .find((item) => item.d < 0.002)?.place;

    if (matched) {
      if (!matchesFilter(matched, { q: query, dish, mealCategory, price, district, characteristic })) {
        clearFilters();
      }
      setSelectedId(matched.id);
    }
    clearFocusedPlace();
  }, [focusedPlace, places, query, dish, mealCategory, price, district, characteristic, clearFilters, clearFocusedPlace]);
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
          theme={mapTheme}
          models3d={models3d}
          controls={mapControls}
          onBearing={setBearing}
          onMapError={() => setMapFailed(true)}
        />
      )}
      <MapTopBar
        query={query}
        onQuery={setQuery}
        dish={dish}
        onDish={setDish}
        mealCategory={mealCategory}
        onMealCategory={setMealCategory}
        price={price}
        onPrice={setPrice}
        categories={categories}
        local={nearRecommendations}
        onLocal={setNearRecommendations}
        district={district}
        districts={districts}
        onDistrict={setDistrict}
        characteristic={characteristic}
        characteristics={characteristics}
        onCharacteristic={setCharacteristic}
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
            <Button size="sm" variant="soft" onClick={() => reload()}>
              <RotateCcw />
              {t('retry')}
            </Button>
          </div>
        )}
        {empty && (
          <div role="status" className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-card/95 p-3 shadow-float">
            <SearchX className="size-5 shrink-0 text-muted" />
            <p className="min-w-0 flex-1 text-sm font-medium">{places.length === 0 ? (nearRecommendations ? food('noRecommendations') : t('noPlaces')) : price ? t('noMatchPrice') : t('noMatch')}</p>
            {places.length > 0 && (
              <Button size="sm" variant="soft" onClick={clearFilters}>
                {t('clearFilters')}
              </Button>
            )}
          </div>
        )}

      </div>

      {!mapFailed && (
        <MapDock
          label={t('mapControls')}
          items={[
            { key: 'zoom-in', label: t('zoomIn'), icon: <Plus className="size-5" />, onClick: () => mapControls.current?.zoomIn(), compact: true },
            { key: 'zoom-out', label: t('zoomOut'), icon: <Minus className="size-5" />, onClick: () => mapControls.current?.zoomOut(), compact: true, divider: true },
            {
              key: 'tilt',
              label: t(tilted ? 'viewFlat' : 'viewTilted'),
              icon: <span className="text-[11px] font-extrabold tracking-tight">{tilted ? '2D' : '3D'}</span>,
              onClick: toggleTilt,
              pressed: !tilted,
            },
            {
              key: 'models',
              label: t(models3d ? 'landmarks3dOff' : 'landmarks3dOn'),
              icon: <Layers className="size-5" />,
              onClick: toggleModels,
              pressed: models3d,
              active: models3d,
            },
            {
              key: 'theme',
              label: t(mapTheme === 'dark' ? 'themeLight' : 'themeDark'),
              icon: mapTheme === 'dark' ? <Sun className="size-5" /> : <Moon className="size-5" />,
              onClick: toggleTheme,
              pressed: mapTheme === 'dark',
              divider: true,
            },
            {
              // Không bắt buộc cấp quyền vị trí để xem bản đồ (FR-06) – chỉ xin khi bấm nút
              key: 'locate',
              label: t('nearMe'),
              icon: locating ? <LoaderCircle className="size-5 animate-spin" /> : <LocateFixed className="size-5" />,
              onClick: locate,
              disabled: locating,
              active: !!userLocation,
              tone: 'sky',
            },
            {
              key: 'compass',
              label: t('compass'),
              icon: (
                <Compass
                  className="size-5 transition-transform duration-200"
                  style={{ transform: `rotate(${-45 - bearing}deg)` }}
                />
              ),
              onClick: () => mapControls.current?.resetNorth(),
              divider: true,
            },
            {
              // Đổi ngôn ngữ Việt ↔ Anh (giữ nguyên trang đang xem)
              key: 'lang',
              label: t('switchLanguage'),
              icon: (
                <span lang={otherLocale} className="text-[11px] font-extrabold uppercase">
                  {otherLocale}
                </span>
              ),
              onClick: () => router.replace(pathname, { locale: otherLocale }),
            },
          ]}
        />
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
