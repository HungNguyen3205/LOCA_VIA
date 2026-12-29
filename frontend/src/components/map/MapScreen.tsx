'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { List, Map as MapIcon, SlidersHorizontal, Box, Compass, LoaderCircle, LocateFixed, MapPin, Pause, Play, Rotate3d, RotateCcw, RotateCw, SearchX, Square, WifiOff, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { matchesFilter, type GeoPoint, type PlaceSummary, type PriceBand } from '@locavia/shared';
import { Link } from '@/i18n/routing';
import { useAssistantChat } from '@/components/assistant/AssistantChatWidget';
import { FilterPanel, ResultsPanel, type AdvancedFilters } from './ExplorePanel';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/components/place/place-bits';
import { ApiError } from '@/lib/api/client';
import { fetchPlaces } from '@/lib/api/places';
import { canOpenDirections, hasPlaceLocation, liveSelection, reconcileDirectory } from '@/lib/place-directory';
import { googleMapsDirectionsUrl } from '@/lib/directions';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn, formatVnd } from '@/lib/utils';
import { DEV_SHOP_SITE } from './architecture-sites';
import { CART_PLACE } from './comic-pilot';
import { dishVars, getDish } from './dish-icons';
import { MapTopBar } from './MapTopBar';
import { devNoodleShop, isDevNoodleShop, focusMenuItem, summaryMenu, type MapPlace } from './map-menu';
import { MapView, type MapTrip, type MapViewHandle } from './MapView';
import { PlaceSheet } from './PlaceSheet';

type LoadState = { kind: 'loading' | 'ready' | 'cached' } | { kind: 'error'; network: boolean };

const DEV_SHOP = devNoodleShop(DEV_SHOP_SITE);
const THEME_KEY = 'locavia:map-theme';
const TILT_KEY = 'locavia:map-tilted';
const HIDE_SERVER_ERROR = process.env.NEXT_PUBLIC_HIDE_SERVER_ERROR === 'true';

/**
 * Màn hình chính map-first: bản đồ + tìm kiếm không dấu + lọc món/giá + thẻ quán.
 * Trạng thái riêng cho: đang tải, lỗi mạng/máy chủ (KHÔNG hiện như "không có quán"), không có quán khớp bộ lọc,
 * bản đồ không tải được (hiện danh sách thay thế), từ chối quyền vị trí (vẫn xem bản đồ bình thường).
 */
export function MapScreen({ comic, samples, previewDish, menuPreview }: {
  comic: boolean;
  samples: MapPlace[];
  previewDish: boolean;
  menuPreview: boolean;
}) {
  const t = useTranslations('map');
  const locale = useLocale() as 'vi' | 'en';
  const [published, setPlaces] = useState<MapPlace[] | null>(null);
  const places = published ?? samples;
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });
  const [query, setQuery] = useState('');
  const [dish, setDish] = useState<string | null>(null);
  const [price, setPrice] = useState<PriceBand | null>(null);
  const [advanced, setAdvanced] = useState<AdvancedFilters>({});
  const [panel, setPanel] = useState<'filters' | 'list' | null>(null);
  const [dark, setDark] = useState(false);
  const chat = useAssistantChat();
  const mapViewRef = useRef<MapViewHandle>(null);
  useEffect(() => {
    try { setDark(localStorage.getItem(THEME_KEY) === 'dark'); } catch { /* session only */ }
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.mapTheme = dark ? 'dark' : 'light';
    return () => { delete root.dataset.mapTheme; };
  }, [dark]);
  function toggleTheme() {
    setDark(!dark);
    try { localStorage.setItem(THEME_KEY, dark ? 'light' : 'dark'); } catch { /* session only */ }
  }
  useEffect(() => {
    if (panel !== 'list') return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(null); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [panel]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [trip, setTrip] = useState<MapTrip | null>(null);
  const [tilted, setTilted] = useState(true);
  const [orbit360, setOrbit360] = useState(false);
  const [autoSpin, setAutoSpin] = useState(false);
  const [bearing, setBearing] = useState(0);
  const compass = useRef<HTMLSpanElement>(null);
  const orbitCompass = useRef<SVGSVGElement>(null);
  const orbitDegrees = useRef<HTMLSpanElement>(null);
  const lastHeading = useRef(0);
  function updateHeading(deg: number) {
    // Keep the comic compass in sync without re-rendering all filters on each degree.
    lastHeading.current = deg;
    if (compass.current) compass.current.style.transform = `rotate(${-deg}deg)`;
    if (!comic) setBearing(deg);
    else {
      if (orbitCompass.current) orbitCompass.current.style.transform = `rotate(${-deg}deg)`;
      if (orbitDegrees.current) orbitDegrees.current.textContent = `${deg}°`;
    }
  }
  const [errorDismissed, setErrorDismissed] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  // Vị trí người dùng: chỉ giữ trong bộ nhớ trình duyệt để vẽ chấm + tính khoảng cách, không gửi đi (RULE-03)
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);

  const loading = useRef<AbortController | null>(null);
  const lastLoad = useRef(0);
  const reload = useCallback(async (background = false) => {
    if (menuPreview) {
      setLoad({ kind: 'ready' });
      return;
    }
    if (loading.current) return;
    const request = new AbortController();
    loading.current = request;
    lastLoad.current = Date.now();
    if (!background) {
      setErrorDismissed(false);
      setLoad({ kind: 'loading' });
    }
    const sample = previewDish ? samples.find(p => p.dishType === 'mi-quang') : undefined;
    try {
      const data = await fetchPlaces(request.signal);
      if (request.signal.aborted) return;
      if (sample) {
        const match = liveSelection(sample, data);
        setPlaces(match ? data : [sample]);
        setSelectedId(match ?? sample.id);
      } else {
        setPlaces(current => current ? reconcileDirectory(current, data) : data);
        setSelectedId(id => {
          if (id === DEV_SHOP.id) return data.find(isDevNoodleShop)?.id ?? id;
          const cached = samples.find(p => p.id === id);
          return cached ? liveSelection(cached, data) : id;
        });
      }
      setLoad(current => current.kind === 'ready' ? current : { kind: 'ready' });
    } catch (e) {
      if (request.signal.aborted) return;
      if (sample) {
        setPlaces([sample]);
        setSelectedId(sample.id);
        setLoad({ kind: 'ready' });
      } else {
        // Retain the last successful directory, including an intentionally empty result.
        setLoad(current => samples.length || current.kind === 'ready' || current.kind === 'cached'
          ? { kind: 'cached' }
          : { kind: 'error', network: e instanceof ApiError && e.isNetwork });
      }
    } finally {
      if (loading.current === request) loading.current = null;
    }
  }, [samples, previewDish, menuPreview]);

  useEffect(() => {
    void reload();
    return () => {
      loading.current?.abort();
      loading.current = null;
    };
  }, [reload]);

  useEffect(() => {
    if (trip || previewDish || menuPreview) return;
    const refresh = () => {
      if (!document.hidden && Date.now() - lastLoad.current > 2000) void reload(true);
    };
    const online = () => { if (!document.hidden) void reload(true); };
    refresh();
    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener('online', online);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', online);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [trip, previewDish, menuPreview, reload]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(TILT_KEY);
      if (saved != null) setTilted(saved === '1');
      else if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setTilted(false);
    } catch {
      // bỏ qua
    }
  }, []);

  function toggleTilt() {
    setTilted((v) => {
      const next = !v;
      if (!next) {
        setOrbit360(false);
        setAutoSpin(false);
      }
      try {
        localStorage.setItem(TILT_KEY, next ? '1' : '0');
      } catch {
        // bỏ qua
      }
      return next;
    });
  }

  function toggleOrbit360() {
    if (comic) setBearing(lastHeading.current);
    setOrbit360((v) => {
      const next = !v;
      if (next) {
        setTilted(true);
        try {
          localStorage.setItem(TILT_KEY, '1');
        } catch {
          // bỏ qua
        }
      } else {
        setAutoSpin(false);
      }
      return next;
    });
  }

  useEffect(() => {
    if (!trip) return;
    const exit = () => setTrip(null);
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') history.back();
    };
    window.addEventListener('popstate', exit);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('popstate', exit);
      window.removeEventListener('keydown', escape);
    };
  }, [trip]);

  // Nhấn Escape để thoát nhanh chế độ xoay 360°
  useEffect(() => {
    if (!orbit360) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOrbit360(false);
        setAutoSpin(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [orbit360]);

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

  const mapPlaces = useMemo<MapPlace[]>(() => {
    const pins = places.filter(p => hasPlaceLocation(p.location));
    if (!comic) return pins;
    const local = pins.some(isDevNoodleShop) ? pins : [DEV_SHOP, ...pins];
    return [...local, CART_PLACE];
  }, [comic, places]);
  const openedShop = useRef(false);
  useEffect(() => {
    if (!comic || openedShop.current) return;
    if (new URLSearchParams(window.location.search).get('place') !== DEV_SHOP_SITE.id) return;
    openedShop.current = true;
    setSelectedId(mapPlaces.find(isDevNoodleShop)?.id ?? null);
  }, [comic, mapPlaces]);
  const filtered = useMemo(() => mapPlaces
    .filter(p => matchesFilter(p, { q: query, dish, price, ...advanced }))
    .map(p => comic ? focusMenuItem(p, query, dish) : p), [mapPlaces, query, dish, price, comic, advanced]);

  // Quán đang chọn không còn trong kết quả lọc → bỏ chọn để thẻ quán không lệch với bản đồ
  const selected = useMemo(() => filtered.find((p) => p.id === selectedId) ?? null, [filtered, selectedId]);
  useEffect(() => {
    if (selectedId && !selected) setSelectedId(null);
  }, [selectedId, selected]);

  const clearFilters = useCallback(() => {
    setQuery('');
    setDish(null);
    setPrice(null);
    setAdvanced({});
  }, []);
  const advancedActive = Object.values(advanced).some(Boolean);
  const { focusedPlace, clearFocusedPlace, isOpen: chatOpen } = chat;
  useEffect(() => {
    if (!chatOpen) return;
    setAutoSpin(false);
    setOrbit360(false);
    setPanel(null);
    setSelectedId(null);
  }, [chatOpen]);
  useEffect(() => {
    if (!focusedPlace || load.kind === 'loading') return;
    const target = mapPlaces.find(p => p.id === focusedPlace.restaurant_id && !p.pendingPreview);
    clearFocusedPlace();
    if (!target) {
      setLocError(t('unavailablePlace'));
      window.setTimeout(() => setLocError(null), 4500);
      return;
    }
    if (!filtered.some(p => p.id === target.id)) clearFilters();
    setPanel(null);
    setAutoSpin(false);
    setOrbit360(false);
    setSelectedId(target.id);
  }, [focusedPlace, clearFocusedPlace, load.kind, mapPlaces, filtered, clearFilters, t]);
  const hasDemo = places.some((p) => p.isDemo);
  const ready = load.kind === 'ready' || load.kind === 'cached';
  const empty = ready && filtered.length === 0;

  return (
    <div data-routing={trip ? true : undefined} data-comic={comic || undefined} className="relative h-full overflow-hidden">
      {mapFailed ? (
        <PlaceList places={filtered} locale={locale} onRetry={() => window.location.reload()} />
      ) : (
        <MapView
          ref={mapViewRef}
          comic={comic}
          dark={dark}
          places={filtered}
          filterKey={JSON.stringify([query, dish, price, advanced, published !== null])}
          selectedId={selected?.id ?? null}
          trip={trip}
          onDirections={next => {
            if (!canOpenDirections(next.place)) return;
            setAutoSpin(false);
            setOrbit360(false);
            history.pushState({ locaviaRoute: true }, '', window.location.href);
            setTrip(next);
          }}
          onExitRoute={() => history.back()}
          onDismiss={() => setSelectedId(null)}
          onLocate={locate}
          onSelect={(p) => {
            setPanel(null);
            setAutoSpin(false);
            setSelectedId(p.id);
          }}
          userLocation={userLocation}
          locale={locale}
          tilted={tilted}
          orbit360={orbit360}
          autoSpin={autoSpin}
          onAutoSpinChange={setAutoSpin}
          onBearingChange={updateHeading}
          onMapError={() => setMapFailed(true)}
        />
      )}
      {!trip && <>
      {comic && !mapFailed && (
        <button className="comic-compass" aria-label={t('resetNorth')} onClick={() => { setAutoSpin(false); mapViewRef.current?.resetNorth(); }}>
          <span ref={compass} aria-hidden="true">N</span>
        </button>
      )}
      <MapTopBar
        comic={comic}
        query={query}
        onQuery={setQuery}
        dish={dish}
        onDish={setDish}
        price={price}
        onPrice={setPrice}
        locale={locale}
        resultCount={ready ? filtered.length : null}
        advanced={advancedActive}
        tools={<span className="explore-tools">
          <button type="button" aria-label={t('filters')} title={t('filters')} aria-expanded={panel === 'filters'}
            data-active={advancedActive} onClick={() => setPanel('filters')}>
            <SlidersHorizontal size={18} />
          </button>
          {!mapFailed && <button type="button" aria-label={t(panel === 'list' ? 'viewMap' : 'viewList')}
            title={t('viewSwitch')} aria-expanded={panel === 'list'}
            onClick={() => {
              setSelectedId(null);
              setAutoSpin(false);
              setOrbit360(false);
              setPanel(panel === 'list' ? null : 'list');
            }}>
            {panel === 'list' ? <MapIcon size={18} /> : <List size={19} />}
            <span className="hidden sm:inline">{t(panel === 'list' ? 'viewMap' : 'viewList')}</span>
          </button>}
        </span>}
      />

      {panel === 'filters' && (
        <FilterPanel locale={locale} places={mapPlaces} value={advanced} update={setAdvanced}
          total={filtered.length} clear={clearFilters} close={() => setPanel(null)}
          dark={dark} toggleTheme={toggleTheme} />
      )}
      {panel === 'list' && !mapFailed && (
        <ResultsPanel places={filtered} userLocation={userLocation} locale={locale}
          load={load.kind === 'error' ? load : { kind: ready ? 'ready' : 'loading' }}
          noPlacesAtAll={mapPlaces.length === 0} emptyMessage={t(mapPlaces.length ? 'noMatch' : 'noPlaces')}
          selectedId={selectedId} onRetry={() => void reload()}
          filtering={!!(advancedActive || query || dish || price)} onClearFilters={clearFilters}
          close={() => setPanel(null)} onSelect={p => { setPanel(null); setSelectedId(p.id); }} />
      )}

      {/* Thông báo trạng thái: nằm dưới thanh lọc, không che bản đồ quá nhiều */}
      <div className="pointer-events-none absolute inset-x-3 top-[calc(max(12px,env(safe-area-inset-top))+150px)] z-10 flex flex-col items-center gap-2">
        {load.kind === 'cached' && !empty && !selected && !query && !dish && !price && !advancedActive && !panel && (
          <button type="button" className="dish-retry pointer-events-auto" onClick={() => void reload()} title={t('retry')}>
            <RotateCcw size={12} />{t('cachedPlaces')}
          </button>
        )}
        {load.kind === 'loading' && !places.length && (
          <p role="status" className="pointer-events-auto flex items-center gap-2 rounded-pill bg-card/95 px-4 py-2 text-sm font-semibold shadow-float">
            <LoaderCircle className="size-4 animate-spin text-primary" />
            {t('loading')}
          </p>
        )}
        {load.kind === 'error' && !errorDismissed && !HIDE_SERVER_ERROR && (
          <div role="alert" className="pointer-events-auto flex w-full max-w-sm items-center gap-2 rounded-2xl bg-card/95 p-3 shadow-float">
            <WifiOff className="size-5 shrink-0 text-berry" />
            <p className="min-w-0 flex-1 text-sm font-medium">{t(load.network ? 'errorNetwork' : 'errorServer')}</p>
            <Button size="sm" variant="soft" onClick={() => void reload()}>
              <RotateCcw />
              {t('retry')}
            </Button>
            <button
              type="button"
              className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-cream hover:text-ink"
              aria-label={t('dismissError')}
              title={t('dismissError')}
              onClick={() => setErrorDismissed(true)}
            >
              <X className="size-4" />
            </button>
          </div>
        )}
        {empty && !panel && (
          <div role="status" className="pointer-events-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-card/95 p-3 shadow-float">
            <SearchX className="size-5 shrink-0 text-muted" />
            <p className="min-w-0 flex-1 text-sm font-medium">{mapPlaces.length === 0 ? t('noPlaces') : price ? t('noMatchPrice') : t('noMatch')}</p>
            {mapPlaces.length > 0 && (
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
        <div className="map-controls absolute right-3 bottom-[calc(96px+env(safe-area-inset-bottom))] z-10 flex flex-col gap-2 min-[380px]:right-4">
          {/* La bàn đặt lại hướng Bắc: hiện khi bản đồ xoay lệch khỏi hướng Bắc (0°) và góc nghiêng mặc định (-12° = 348°) */}
          {!comic && bearing !== 0 && bearing !== 348 && !orbit360 && (
            <button
              type="button"
              className="grid size-12 place-items-center rounded-full bg-card text-ink shadow-float active:scale-95"
              aria-label={t('resetNorth')}
              title={`${t('resetNorth')} (${bearing}°)`}
              onClick={() => mapViewRef.current?.resetNorth()}
            >
              <Compass
                className="size-5 text-primary transition-transform duration-150"
                style={{ transform: `rotate(${-bearing}deg)` }}
              />
            </button>
          )}
          {/* Chế độ xoay 360°: bật để kéo xoay trực tiếp 360° & chỉnh góc nghiêng 3D */}
          <button
            type="button"
            className={cn(
              'relative grid size-12 place-items-center rounded-full shadow-float transition-colors active:scale-95',
              orbit360 ? 'bg-primary text-white' : 'bg-card text-ink',
            )}
            aria-label={t(orbit360 ? 'exitOrbit360' : 'orbit360')}
            title={t(orbit360 ? 'exitOrbit360' : 'orbit360')}
            aria-pressed={orbit360}
            onClick={toggleOrbit360}
          >
            <Rotate3d className="size-5" />
            <span
              className={cn(
                'pointer-events-none absolute -top-1 -right-1 rounded-pill px-1 text-[9px] leading-tight font-bold shadow-sm',
                orbit360 ? 'bg-sun text-ink' : 'bg-primary text-white',
              )}
            >
              360°
            </span>
          </button>
          {/* Nghiêng 2.5D ↔ nhìn phẳng; giữ nguyên vị trí và mức zoom */}
          <button
            type="button"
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
            type="button"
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

      {/* Thanh điều khiển xoay 360°: tự quay, xoay nhanh ±45°, la bàn đặt lại hướng Bắc và thoát */}
      <AnimatePresence>
        {!mapFailed && orbit360 && !selected && (
          <motion.div
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            className="pointer-events-none absolute right-[72px] bottom-[calc(96px+env(safe-area-inset-bottom))] left-3 z-10 flex flex-col items-center gap-1.5 min-[520px]:inset-x-4"
          >
            <p className="rounded-pill bg-ink/80 px-3 py-1 text-[11px] font-medium text-white shadow-float">
              {t('orbitHint')}
            </p>
            <div
              role="toolbar"
              aria-label={t('orbit360')}
              className="pointer-events-auto flex items-center gap-1 rounded-pill bg-card/95 p-1.5 shadow-float"
            >
              <button
                type="button"
                className={cn(
                  'grid size-9 place-items-center rounded-full transition-colors active:scale-95',
                  autoSpin ? 'bg-primary text-white' : 'bg-cream text-ink hover:bg-cream-deep',
                )}
                aria-label={t(autoSpin ? 'autoSpinStop' : 'autoSpinStart')}
                title={t(autoSpin ? 'autoSpinStop' : 'autoSpinStart')}
                aria-pressed={autoSpin}
                onClick={() => setAutoSpin((v) => !v)}
              >
                {autoSpin ? <Pause className="size-4" /> : <Play className="size-4" />}
              </button>
              <button
                type="button"
                className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-cream active:scale-95"
                aria-label={t('rotateLeft')}
                title={t('rotateLeft')}
                onClick={() => {
                  setAutoSpin(false);
                  mapViewRef.current?.rotateBy(-45);
                }}
              >
                <RotateCcw className="size-4" />
              </button>
              <button
                type="button"
                className="flex h-9 items-center gap-1 rounded-pill bg-cream px-2.5 text-xs font-bold text-ink tabular-nums transition-colors hover:bg-cream-deep active:scale-95"
                aria-label={t('resetNorth')}
                title={t('resetNorth')}
                onClick={() => {
                  setAutoSpin(false);
                  mapViewRef.current?.resetNorth();
                }}
              >
                <Compass
                  ref={orbitCompass}
                  className="size-4 shrink-0 text-primary transition-transform duration-100"
                  style={{ transform: `rotate(${-bearing}deg)` }}
                />
                <span ref={orbitDegrees}>{bearing}°</span>
              </button>
              <button
                type="button"
                className="grid size-9 place-items-center rounded-full text-ink transition-colors hover:bg-cream active:scale-95"
                aria-label={t('rotateRight')}
                title={t('rotateRight')}
                onClick={() => {
                  setAutoSpin(false);
                  mapViewRef.current?.rotateBy(45);
                }}
              >
                <RotateCw className="size-4" />
              </button>
              <button
                type="button"
                className="grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-cream hover:text-ink active:scale-95"
                aria-label={t('exitOrbit360')}
                title={t('exitOrbit360')}
                onClick={() => {
                  setOrbit360(false);
                  setAutoSpin(false);
                }}
              >
                <X className="size-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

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

      </>}
      {!comic && <PlaceSheet place={selected} onClose={() => setSelectedId(null)} userLocation={userLocation} onLocate={locate} locale={locale} />}
    </div>
  );
}

/** Dự phòng khi bản đồ không tải được (máy không hỗ trợ WebGL / mất mạng tile): vẫn tìm & mở được quán */
function PlaceList({ places, locale, onRetry }: { places: MapPlace[]; locale: 'vi' | 'en'; onRetry: () => void }) {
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
          const menu = summaryMenu(p);
          return (
            <li key={p.id} className="rounded-2xl bg-card p-3 shadow-sm" style={dishVars(d)}>
              {p.pendingPreview ? (
                <p className="text-sm"><strong>{p.name}</strong> · {t('pendingPlace')}</p>
              ) : <Link href={p.id.startsWith('preview-') ? googleMapsDirectionsUrl(p.location) : `/places/${p.id}`} className="flex items-center gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-(--dish-soft) text-2xl">{d.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{(locale === 'en' && p.nameEn) || p.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {p.matchedItem ?? d[locale]} · {formatPrice(p) ?? tp('noInfo')}
                  </span>
                </span>
              </Link>}
              {menu.length > 0 && (
                <details className="mt-2 text-sm">
                  <summary className="cursor-pointer font-bold">{tp('menu')}</summary>
                  <ul>{menu.map((item, index) => (
                    <li key={index} className="flex justify-between gap-2 py-1">
                      <span>{item.name}</span>
                      {item.priceVnd != null && <b>{formatVnd(item.priceVnd)}</b>}
                    </li>
                  ))}</ul>
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
