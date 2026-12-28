'use client';

import { useCallback, useDeferredValue, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Compass, Languages, LoaderCircle, LocateFixed, MapPin, Minus, Moon, Mountain, PanelLeftOpen, Plus, Box, RotateCcw } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useLocale, useTranslations } from 'next-intl';
import { facetCounts, matchesFilter, normalizeVi, type GeoPoint, type MealCategory, type PlaceSummary, type PriceBand, type RelevanceDimension } from '@locavia/shared';
import { usePathname, useRouter } from '@/i18n/routing';
import { useAssistantChat } from '@/components/assistant/AssistantChatWidget';
import { BottomNav } from '@/components/layout/BottomNav';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api/client';
import { fetchPlaces } from '@/lib/api/places';
import { getCurrentPosition } from '@/lib/geolocation';
import { cn } from '@/lib/utils';
import { PANEL_QUERY, useMediaQuery } from '@/lib/use-media-query';
import { DISHES } from './dish-icons';
import { MapDock } from './MapDock';
import { cachedPlaces, cachePlaces, readExplore, saveExplore, type MobileView } from './explore-memory';
import { MapView, type Insets, type MapCamera, type MapControls, type ViewBounds } from './MapView';
import { MobileSheet, NAV_SPACE, type SheetHeights, type SheetSnap } from './MobileSheet';
import { PlaceList, type ListLoad } from './PlaceList';
import { PlaceListActions, PlaceQuickView, PlaceSheetDetails, PlaceSheetSummary } from './PlaceQuickView';
import { FilterPanel, isFiltering, MEAL_CAT_ITEMS, QuickFilters, SearchRow, type ExploreFilters } from './SearchControls';
import { ViewToggle } from './ViewToggle';

const TILT_KEY = 'locavia:map-tilted';
const THEME_KEY = 'locavia:map-theme';
const MODELS_KEY = 'locavia:map-3d-models';
/** Chiều cao nút Bản đồ/Danh sách (46px) + khoảng cách với bảng kéo */
const TOGGLE_SPACE = 50;

/**
 * Màn hình chính khám phá quán:
 * - Máy tính (≥ 1024px): bảng khám phá bên trái (logo, điều hướng, tìm kiếm, chip món, bộ lọc, danh sách / xem nhanh) + bản đồ.
 * - Điện thoại: thanh tìm kiếm 2 hàng phía trên, bản đồ ở giữa, danh sách trong bảng kéo từ dưới lên.
 * Danh sách và marker dùng chung một nguồn: kết quả `matchesFilter` (shared), danh sách giới hạn theo vùng bản đồ đang xem.
 * Trạng thái riêng cho: đang tải, lỗi mạng/máy chủ, không có kết quả, bản đồ không tải được (vẫn có danh sách),
 * từ chối quyền vị trí (vẫn dùng bình thường).
 */
export function MapScreen() {
  const t = useTranslations('map');
  const food = useTranslations('foodStudio');
  const locale = useLocale() as 'vi' | 'en';
  const router = useRouter();
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const hasPanel = useMediaQuery(PANEL_QUERY);
  const otherLocale = locale === 'vi' ? 'en' : 'vi';

  // Quay lại từ trang chi tiết / chỉ đường / check-in → khôi phục đúng trạng thái cũ (chỉ trong bộ nhớ tab, xem explore-memory.ts)
  const [restored] = useState(readExplore);
  const [initialPlaces] = useState(() => cachedPlaces(restored?.local ?? false));
  const [places, setPlaces] = useState<PlaceSummary[]>(initialPlaces ?? []);
  const [load, setLoad] = useState<ListLoad>(initialPlaces ? { kind: 'ready' } : { kind: 'loading' });
  const [nearRecommendations, setNearRecommendations] = useState(restored?.local ?? false);
  const [query, setQuery] = useState(restored?.query ?? '');
  const [dish, setDish] = useState<string | null>(restored?.dish ?? null);
  const [mealCategory, setMealCategory] = useState<MealCategory | null>(restored?.mealCategory ?? null);
  const [localTag, setLocalTag] = useState(false);
  const [price, setPrice] = useState<PriceBand | null>(restored?.price ?? null);
  const [district, setDistrict] = useState<string | null>(restored?.district ?? null);
  const [characteristic, setCharacteristic] = useState<RelevanceDimension | null>(restored?.characteristic ?? null);
  const [selectedId, setSelectedId] = useState<string | null>(restored?.selectedId ?? null);
  // Điện thoại: người dùng tự chọn xem Bản đồ hay Danh sách (bản đồ lỗi → tự về Danh sách)
  const [mobileView, setMobileView] = useState<MobileView>(restored?.mobileView ?? 'map');
  const [mapKey, setMapKey] = useState(0);
  // Tablet / máy tính: bảng trái mở (mặc định) hoặc thu gọn để xem bản đồ rộng
  const [panelOpen, setPanelOpen] = useState(restored?.panelOpen ?? true);
  const mapArea = useRef<HTMLDivElement>(null);
  const asideId = useId();
  const listModeRef = useRef(false);
  const cameraRef = useRef<MapCamera | null>(restored?.camera ?? null);
  const [initialCamera] = useState<MapCamera | null>(restored?.camera ?? null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState<ViewBounds | null>(null);
  const [tilted, setTilted] = useState(true);
  const [mapTheme, setMapTheme] = useState<'light' | 'dark'>('light');
  // Mô hình 3D cột mốc (GLB): mặc định BẬT; tắt qua menu công cụ (nhớ lựa chọn), bật Tiết kiệm dữ liệu thì tắt sẵn
  const [models3d, setModels3d] = useState(true);
  const [bearing, setBearing] = useState(0);
  const mapControls = useRef<MapControls | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  // Vị trí người dùng: chỉ giữ trong bộ nhớ trình duyệt để vẽ chấm + tính khoảng cách, không gửi đi (RULE-03)
  const [userLocation, setUserLocation] = useState<GeoPoint | null>(restored?.userLocation ?? null);
  const [locating, setLocating] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const { focusedPlace, clearFocusedPlace, isOpen: assistantOpen } = useAssistantChat();

  // Bảng kéo (điện thoại): nấc hiện tại + nấc của danh sách để trả lại khi đóng xem nhanh
  const [snap, setSnap] = useState<SheetSnap>(restored?.snap ?? 'peek');
  const listSnap = useRef<SheetSnap>('peek');
  const snapRef = useRef<SheetSnap>('peek');
  snapRef.current = snap;
  // Chiều cao thật của các nấc bảng kéo (MobileSheet đo và báo lên) → bản đồ chừa đúng chỗ, dock nằm ngay trên bảng
  const [sheet, setSheet] = useState<{ heights: SheetHeights; safeBottom: number }>({ heights: { peek: 52, mid: 380, full: 600 }, safeBottom: 0 });
  const sheetRef = useRef(sheet);
  sheetRef.current = sheet;
  // Phần tử đã mở thẻ quán (marker / thẻ trong danh sách) → trả focus khi đóng
  const opener = useRef<HTMLElement | null>(null);
  const [nameClamped, setNameClamped] = useState(false);
  const topBar = useRef<HTMLDivElement>(null);
  const [topInset, setTopInset] = useState(132);
  const listScroll = useRef<HTMLDivElement>(null);
  const panelListScroll = useRef(restored?.scroll.sheet ?? 0);
  // Camera trước khi mở quán ở bảng trái + người dùng có tự di chuyển bản đồ sau đó không
  const preSelectCamera = useRef<MapCamera | null>(null);
  const userMoved = useRef(false);
  const fullListScroll = useRef<HTMLDivElement>(null);
  const scrollPos = useRef(restored?.scroll ?? { sheet: 0, full: 0 });
  const panelId = useId();

  const loadedFor = useRef<boolean | null>(initialPlaces ? (restored?.local ?? false) : null);
  const reload = useCallback((signal?: AbortSignal) => {
    setLoad({ kind: 'loading' });
    setPlaces([]);
    fetchPlaces(nearRecommendations)
      .then((data) => {
        if (signal?.aborted) return;
        cachePlaces(nearRecommendations, data);
        loadedFor.current = nearRecommendations;
        setPlaces(data);
        setLoad({ kind: 'ready' });
      })
      .catch((e) => {
        if (!signal?.aborted) setLoad({ kind: 'error', network: e instanceof ApiError && e.isNetwork });
      });
  }, [nearRecommendations]);

  // Vừa quay lại và đã có danh sách quán (vài phút gần đây) cho đúng chế độ → dùng lại, không gọi API thêm lần nữa
  // (so theo chế độ chứ không dùng cờ một lần: React dev chạy effect hai lần)
  useEffect(() => {
    if (loadedFor.current === nearRecommendations) return;
    const request = new AbortController();
    reload(request.signal);
    return () => request.abort();
  }, [reload]);

  useEffect(() => {
    try {
      // Nhớ lựa chọn góc nhìn trên máy này + người bật "giảm chuyển động" mặc định nhìn phẳng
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

  // Bản đồ tối → các bảng nổi (class `map-chrome`) đổi theo; rời màn bản đồ thì trả lại
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.mapTheme = mapTheme;
    return () => {
      delete root.dataset.mapTheme;
    };
  }, [mapTheme]);

  // Chiều cao thanh tìm kiếm (điện thoại) → bảng kéo mở hết không che ô tìm, bản đồ chừa chỗ khi đưa quán vào khung
  useEffect(() => {
    const el = topBar.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setTopInset(el.getBoundingClientRect().bottom + 8));
    ro.observe(el);
    return () => ro.disconnect();
  }, [hasPanel]);

  const remember = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // bỏ qua
    }
  };
  const toggleModels = () => setModels3d((v) => (remember(MODELS_KEY, v ? '0' : '1'), !v));
  const toggleTheme = () =>
    setMapTheme((v) => {
      const next = v === 'dark' ? 'light' : 'dark';
      remember(THEME_KEY, next);
      return next;
    });
  const toggleTilt = () => setTilted((v) => (remember(TILT_KEY, v ? '0' : '1'), !v));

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
  // Món có quán trong dữ liệu public vừa tải (món chính của quán + món của danh mục có trong thực đơn), nhiều quán xếp trước
  const dishKeys = useMemo(() => {
    const own = places.map((item) => item.iconKey ?? item.dishType).filter((value): value is string => !!value);
    const candidates = [...new Set([...DISHES.map((d) => d.key), ...own])];
    const base = facetCounts(places, {}, 'dish', candidates);
    const order = (key: string) => {
      const i = DISHES.findIndex((d) => d.key === key);
      return i < 0 ? DISHES.length : i;
    };
    return candidates.filter((key) => base[key] > 0).sort((a, b) => base[b] - base[a] || order(a) - order(b) || a.localeCompare(b));
  }, [places]);
  const characteristics = useMemo(() => [...new Set(places.flatMap((item) => item.localCharacteristics ?? []))], [places]);
  // Số cạnh chip: đếm bằng đúng `matchesFilter` với mọi điều kiện khác, bỏ riêng điều kiện đang đếm (gõ tìm → đếm lại sau khi nhập)
  const countQuery = useDeferredValue(query);
  const dishCounts = useMemo(() => {
    const keys = dish && !dishKeys.includes(dish) ? [...dishKeys, dish] : dishKeys;
    return facetCounts(places, { q: countQuery, mealCategory, price, district, characteristic, isLocal: localTag || undefined }, 'dish', keys);
  }, [places, dishKeys, dish, countQuery, mealCategory, price, district, characteristic, localTag]);
  const mealCounts = useMemo(
    () => facetCounts(places, { q: countQuery, dish, price, district, characteristic, isLocal: localTag || undefined }, 'mealCategory', MEAL_CAT_ITEMS.map((m) => m.key)),
    [places, countQuery, dish, price, district, characteristic, localTag],
  );
  const localTagCount = useMemo(
    () => places.filter((p) => matchesFilter(p, { q: countQuery, dish, mealCategory, price, district, characteristic, isLocal: true })).length,
    [places, countQuery, dish, mealCategory, price, district, characteristic],
  );
  const filtered = useMemo(
    () => places.filter((p) => matchesFilter(p, { q: query, dish, mealCategory, price, district, characteristic, isLocal: localTag || undefined })),
    [places, query, dish, mealCategory, price, district, characteristic, localTag],
  );

  // Danh sách = kết quả lọc nằm trong vùng bản đồ đang xem (bản đồ lỗi → toàn bộ kết quả)
  const byViewport = !mapFailed && view != null;
  const listed = useMemo(() => {
    if (!byViewport || !view) return filtered;
    const [w, s, e, n] = view;
    return filtered.filter((p) => p.location.lng >= w && p.location.lng <= e && p.location.lat >= s && p.location.lat <= n);
  }, [filtered, view, byViewport]);

  // Quán đang chọn không còn trong kết quả lọc → bỏ chọn để thẻ quán không lệch với bản đồ
  const selected = useMemo(() => filtered.find((p) => p.id === selectedId) ?? null, [filtered, selectedId]);
  useEffect(() => {
    // Chỉ khi đã tải xong: đang tải lại thì danh sách tạm rỗng, không được làm mất quán đang chọn
    if (selectedId && !selected && load.kind === 'ready') setSelectedId(null);
  }, [selectedId, selected, load.kind]);

  const clearFilters = useCallback(() => {
    setQuery('');
    setDish(null);
    setMealCategory(null);
    setLocalTag(false);
    setPrice(null);
    setDistrict(null);
    setCharacteristic(null);
  }, []);

  const f: ExploreFilters = {
    query,
    setQuery,
    dish,
    setDish,
    mealCategory,
    setMealCategory,
    localTag,
    setLocalTag,
    localTagCount,
    price,
    setPrice,
    district,
    setDistrict,
    characteristic,
    setCharacteristic,
    local: nearRecommendations,
    setLocal: setNearRecommendations,
    dishKeys,
    dishCounts,
    mealCounts,
    countsReady: load.kind === 'ready',
    districts,
    characteristics,
    clearAll: () => {
      clearFilters();
      setNearRecommendations(false);
    },
  };
  const filtering = isFiltering(f);

  /**
   * Chọn quán. Điện thoại: bấm marker → thẻ quán THU GỌN (vẫn thấy marker và xung quanh);
   * bấm thẻ trong danh sách / quán từ AI → XEM NHANH (nửa màn). Đang xem quán khác thì giữ nấc (mở rộng hạ về xem nhanh).
   */
  const select = useCallback(
    (p: PlaceSummary, source: 'map' | 'list' = 'list') => {
      const active = document.activeElement;
      if (!selectedId && active instanceof HTMLElement && active !== document.body) opener.current = active;
      setSelectedId(p.id);
      setFiltersOpen(false);
      if (hasPanel) setPanelOpen(true); // bảng trái đang thu gọn → mở ra để thấy thông tin quán
      // Bảng trái: danh sách sắp bị thay bằng thông tin quán → nhớ vị trí cuộn + camera để trả lại khi về danh sách
      if (hasPanel && !selectedId) {
        if (listScroll.current) panelListScroll.current = listScroll.current.scrollTop;
        preSelectCamera.current = mapControls.current?.getCamera() ?? null;
        userMoved.current = false;
      }
      if (hasPanel === false) {
        setSnap((cur) => {
          if (!selectedId) {
            listSnap.current = cur; // đang ở danh sách → nhớ nấc để trả lại khi đóng thẻ quán
            return source === 'map' ? 'peek' : 'mid';
          }
          return cur === 'full' ? 'mid' : cur;
        });
      }
    },
    [hasPanel, selectedId],
  );

  /** Đóng thẻ quán → về danh sách ở nấc cũ; `minimize` (vuốt xuống để đóng) → danh sách thu gọn để thấy bản đồ */
  const backToList = useCallback((minimize?: boolean) => {
    const id = selectedId;
    // Bảng trái: danh sách lọc theo vùng bản đồ. Mở quán thì camera TỰ phóng tới quán → "Danh sách" hoàn tác bước đó
    // (người dùng chưa tự kéo/zoom) để danh sách y như trước và giữ được vị trí cuộn. Đã tự di chuyển → giữ camera của họ.
    // jumpTo chạy đồng bộ → vùng xem mới và việc đóng quán vào cùng một lần vẽ.
    if (hasPanel && preSelectCamera.current && !userMoved.current) mapControls.current?.jumpTo(preSelectCamera.current);
    preSelectCamera.current = null;
    setSelectedId(null);
    if (hasPanel === false) setSnap(minimize === true ? 'peek' : listSnap.current);
    // Trả focus về nơi đã mở thẻ (thẻ danh sách / marker); không còn thì về marker của quán đó
    requestAnimationFrame(() => {
      const back = opener.current?.isConnected ? opener.current : id ? document.querySelector<HTMLElement>(`.dish-marker[data-place-id="${CSS.escape(id)}"]`) : null;
      back?.focus({ preventScroll: true });
      opener.current = null;
    });
  }, [hasPanel, selectedId]);

  // Khi người dùng bấm vào một quán trong khung Hỏi AI → khớp quán trên bản đồ, gỡ bộ lọc nếu đang che và mở quán đó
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
        .map((p) => ({ place: p, d: Math.hypot(p.location.lat - focusedPlace.latitude, p.location.lng - focusedPlace.longitude) }))
        .sort((a, b) => a.d - b.d)
        .find((item) => item.d < 0.002)?.place;

    if (matched) {
      if (!matchesFilter(matched, { q: query, dish, mealCategory, price, district, characteristic, isLocal: localTag || undefined })) clearFilters();
      if (!mapFailed) setMobileView('map'); // chọn quán trong khung Hỏi AI → mở đúng quán trên bản đồ
      select(matched);
    }
    clearFocusedPlace();
  }, [focusedPlace, places, query, dish, mealCategory, price, district, characteristic, clearFilters, clearFocusedPlace, select, mapFailed]);

  // Bản đồ không tải được trên điện thoại → chuyển hẳn sang Danh sách (có thông báo + nút tải lại bản đồ)
  useEffect(() => {
    if (mapFailed && hasPanel === false) setMobileView('list');
    if (mapFailed && hasPanel) setPanelOpen(true); // bảng trái đang thu → mở lại để vẫn xem được danh sách
  }, [mapFailed, hasPanel]);

  /** Thử tạo lại bản đồ (không tải lại trang → giữ nguyên bộ lọc, quán đang chọn, vị trí) */
  const retryMap = useCallback(() => {
    setMapFailed(false);
    setMapKey((k) => k + 1);
  }, []);

  const listMode = hasPanel === false && mobileView === 'list';
  listModeRef.current = listMode;

  /** Chuyển Bản đồ ↔ Danh sách: không đụng tới bộ lọc, quán đang chọn, vị trí, camera; danh sách giữ vị trí cuộn */
  const switchView = useCallback(
    (next: MobileView) => {
      setMobileView(next);
      if (next === 'map') {
        if (selectedId) setSnap('peek'); // đang chọn quán → thẻ quán thu gọn để thấy bản đồ
        requestAnimationFrame(() => mapControls.current?.resize());
      } else if (selectedId) {
        // Quán đang chọn ngoài phần đang thấy của danh sách → cuộn tới (không thì giữ nguyên vị trí cuộn)
        requestAnimationFrame(() => {
          const card = fullListScroll.current?.querySelector<HTMLElement>(`[data-place-card="${CSS.escape(selectedId)}"]`);
          card?.scrollIntoView({ block: 'nearest' });
        });
      }
    },
    [selectedId],
  );

  /** Danh sách toàn màn: bấm thẻ → chọn quán (marker tương ứng được đánh dấu), hiện thao tác ngay dưới thẻ */
  const selectInList = useCallback((p: PlaceSummary) => {
    setSelectedId(p.id);
    setFiltersOpen(false);
  }, []);

  /** "Xem trên bản đồ": về chế độ Bản đồ, thẻ quán thu gọn, đưa quán vào phần bản đồ còn thấy */
  const showOnMap = useCallback((p: PlaceSummary) => {
    setSelectedId(p.id);
    setMobileView('map');
    setSnap('peek');
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        mapControls.current?.resize();
        mapControls.current?.reveal(p.id);
        document.getElementById(`qv-${p.id}`)?.focus({ preventScroll: true });
      }),
    );
  }, []);

  // Giữ trạng thái khi rời màn hình (mở chi tiết, chỉ đường…) để quay lại đúng chỗ cũ
  const latest = useRef({ query, dish, mealCategory, price, district, characteristic, local: nearRecommendations, selectedId, mobileView, panelOpen, snap, userLocation });
  latest.current = { query, dish, mealCategory, price, district, characteristic, local: nearRecommendations, selectedId, mobileView, panelOpen, snap, userLocation };
  useEffect(
    () => () => {
      saveExplore({ ...latest.current, mobileView: latest.current.mobileView, camera: cameraRef.current, scroll: { ...scrollPos.current } });
    },
    [],
  );

  // Ghi nhớ vị trí cuộn của hai danh sách (đọc lúc rời màn thì phần tử đã bị gỡ nên phải ghi liên tục)
  useEffect(() => {
    const pairs: [HTMLDivElement | null, 'sheet' | 'full'][] = [
      [listScroll.current, 'sheet'],
      [fullListScroll.current, 'full'],
    ];
    const offs = pairs.map(([el, key]) => {
      if (!el) return () => {};
      const on = () => (scrollPos.current[key] = el.scrollTop);
      el.addEventListener('scroll', on, { passive: true });
      return () => el.removeEventListener('scroll', on);
    });
    return () => offs.forEach((off) => off());
  }, [hasPanel]);

  // Bảng trái: thông tin quán đóng lại → danh sách hiện lại đúng vị trí cuộn trước khi mở quán (trước khi vẽ, không nháy)
  const hadSelected = useRef(false);
  useLayoutEffect(() => {
    const has = selected != null;
    if (hadSelected.current && !has && hasPanel && listScroll.current) listScroll.current.scrollTop = panelListScroll.current;
    hadSelected.current = has;
  }, [selected, hasPanel]);

  // Khôi phục vị trí cuộn một lần, khi danh sách đã hiện với dữ liệu
  const scrollRestored = useRef(!restored);
  useLayoutEffect(() => {
    if (scrollRestored.current || hasPanel == null || load.kind !== 'ready') return;
    scrollRestored.current = true;
    if (listScroll.current) listScroll.current.scrollTop = scrollPos.current.sheet;
    if (fullListScroll.current) fullListScroll.current.scrollTop = scrollPos.current.full;
  }, [hasPanel, load.kind]);

  // Phần bản đồ bị bảng nổi che – để đưa quán đang chọn / kết quả vào chỗ nhìn thấy
  // Điện thoại: dùng chiều cao THẬT của nấc hiện tại (đo bởi MobileSheet), không dùng một số cố định
  const getInsets = useCallback((): Insets => {
    if (window.matchMedia(PANEL_QUERY).matches) return panelInsets();
    const { heights, safeBottom } = sheetRef.current;
    // Thẻ quán mở rộng che gần hết màn → chỉ tính tới nấc xem nhanh để camera không đẩy quán lên sát mép
    const snapNow = snapRef.current === 'full' && selectedRef.current ? 'mid' : snapRef.current;
    // + chỗ của nút Bản đồ/Danh sách nổi ngay trên bảng kéo (khi bảng chưa mở hết)
    const toggle = snapNow === 'full' ? 0 : TOGGLE_SPACE;
    return { top: topInset, bottom: heights[snapNow] + NAV_SPACE + safeBottom + toggle, left: 0, right: 56 };
  }, [topInset]);

  /**
   * Tablet / máy tính: phần bản đồ bị che, đo THẬT trên màn hình (bảng trái nằm cạnh bản đồ nên không che):
   * dock điều khiển bên phải, nút mở/thu bảng ở góc trên trái, khung Hỏi AI nếu đang mở
   * (chọn che bên phải hay che phía dưới tuỳ cách nào chừa lại nhiều bản đồ hơn).
   */
  function panelInsets(): Insets {
    const insets: Insets = { top: 0, bottom: 0, left: 0, right: 64 };
    const box = mapArea.current?.getBoundingClientRect();
    if (!box) return insets;
    const rect = (sel: string) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return r && r.width > 0 && r.height > 0 ? r : null;
    };
    const dock = rect('[data-map-dock]');
    if (dock) insets.right = Math.max(insets.right, box.right - dock.left + 8);
    const tab = rect('[data-panel-toggle]');
    if (tab) {
      if (tab.width > 80) insets.top = Math.max(insets.top, tab.bottom - box.top + 8);
      else insets.left = Math.max(insets.left, tab.right - box.left + 8);
    }
    const chat = rect('aside[aria-label="Locavia AI Chat"]');
    if (chat && chat.left < box.right && chat.right > box.left) {
      const right = box.right - chat.left + 8;
      const bottom = box.bottom - chat.top + 8;
      const W = box.width - insets.left;
      const H = box.height - insets.top;
      if ((W - Math.max(insets.right, right)) * (H - insets.bottom) >= (W - insets.right) * (H - Math.max(insets.bottom, bottom))) insets.right = Math.max(insets.right, right);
      else insets.bottom = Math.max(insets.bottom, bottom);
    }
    return insets;
  }

  // Bảng kéo đã dừng ở một nấc → lúc này mới đưa quán đang chọn vào phần bản đồ còn thấy (không chỉnh khi đang kéo)
  const selectedRef = useRef<string | null>(null);
  selectedRef.current = selected?.id ?? null;
  // Đang ở chế độ Danh sách thì bản đồ bị che → không tự di chuyển camera (chỉ "Xem trên bản đồ" mới đưa quán vào khung)
  const onSheetSettle = useCallback(() => {
    if (selectedRef.current && !listModeRef.current) mapControls.current?.reveal(selectedRef.current);
  }, []);

  const emptyMessage =
    places.length === 0 ? (nearRecommendations ? food('noRecommendations') : t('noPlaces')) : price ? t('noMatchPrice') : t('noMatch');

  const renderSummary = (viewport: boolean) => (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="truncate text-[15px] font-extrabold">{viewport ? t('inView') : t('allPlaces')}</h2>
      <p className="shrink-0 text-xs font-semibold text-muted" role="status" aria-live="polite">
        {load.kind === 'loading'
          ? t('loadingShort')
          : load.kind === 'error'
            ? ''
            : viewport
              ? t('inViewCount', { inView: listed.length, total: filtered.length })
              : t('results', { count: filtered.length })}
      </p>
    </div>
  );
  const summary = renderSummary(byViewport);

  // Cùng một component + cùng nguồn dữ liệu (`filtered`, `selectedId`) cho danh sách trong bảng kéo, bảng trái và chế độ Danh sách
  const listProps = {
    total: filtered.length,
    load,
    noPlacesAtAll: places.length === 0,
    emptyMessage,
    selectedId: selected?.id ?? null,
    userLocation,
    locale,
    onHover: setHoveredId,
    onRetry: () => reload(),
    onClearFilters: clearFilters,
    onShowAll: () => mapControls.current?.fitAll(),
    filtering,
  };
  const list = <PlaceList ref={listScroll} {...listProps} places={listed} byViewport={byViewport} onSelect={select} />;

  // Danh sách vẫn được giữ trong DOM (chỉ ẩn) khi xem quán → quay lại giữ nguyên vị trí cuộn
  const listBox = <div className={selected ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}>{list}</div>;

  const dockItems = [
    { key: 'zoom-in', label: t('zoomIn'), icon: <Plus className="size-5" />, onClick: () => ((userMoved.current = true), mapControls.current?.zoomIn()), compact: true },
    { key: 'zoom-out', label: t('zoomOut'), icon: <Minus className="size-5" />, onClick: () => ((userMoved.current = true), mapControls.current?.zoomOut()), compact: true, divider: true },
    {
      // Không bắt buộc cấp quyền vị trí để xem bản đồ (FR-06) – chỉ xin khi bấm nút
      key: 'locate',
      label: t('nearMe'),
      icon: locating ? <LoaderCircle className="size-5 animate-spin" /> : <LocateFixed className="size-5" />,
      onClick: locate,
      disabled: locating,
      active: !!userLocation,
      tone: 'sky' as const,
    },
    {
      key: 'compass',
      label: t('compass'),
      icon: <Compass className="size-5 transition-transform duration-200" style={{ transform: `rotate(${-45 - bearing}deg)` }} />,
      onClick: () => ((userMoved.current = true), mapControls.current?.resetNorth()),
    },
  ];
  const dockMenu = [
    { key: 'tilt', label: t('viewAngle'), icon: <Mountain className="size-[18px]" />, onClick: toggleTilt, value: tilted ? '3D' : '2D', pressed: tilted },
    { key: 'models', label: t('models3d'), icon: <Box className="size-[18px]" />, onClick: toggleModels, value: models3d ? t('on') : t('off'), pressed: models3d },
    { key: 'theme', label: t('themeDark'), icon: <Moon className="size-[18px]" />, onClick: toggleTheme, value: mapTheme === 'dark' ? t('on') : t('off'), pressed: mapTheme === 'dark' },
    {
      // Đổi ngôn ngữ Việt ↔ Anh (giữ nguyên trang đang xem)
      key: 'lang',
      label: t('language'),
      icon: <Languages className="size-[18px]" />,
      onClick: () => router.replace(pathname, { locale: otherLocale }),
      value: locale.toUpperCase(),
    },
  ];

  const filterPanel = (
    <AnimatePresence initial={false}>
      {filtersOpen && (
        <motion.div
          key="filters"
          initial={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
          animate={reduce ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
          exit={reduce ? { opacity: 0 } : { height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="overflow-hidden"
        >
          <div className="mt-2.5 max-h-[min(60dvh,440px,calc(100dvh-240px))] overflow-y-auto overscroll-contain rounded-xl border border-line/80 bg-card px-3 pt-3">
            <FilterPanel f={f} id={panelId} locale={locale} onDone={() => setFiltersOpen(false)} />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="relative flex h-full overflow-hidden">
      {/* ----- Tablet / máy tính: bảng khám phá bên trái (rộng theo màn hình; thu gọn được – vẫn giữ trong DOM để giữ cuộn) ----- */}
      {hasPanel && (
        <aside
          id={asideId}
          aria-label={t('panelLabel')}
          inert={!panelOpen || undefined}
          data-panel={panelOpen ? 'open' : 'closed'}
          className={cn(
            'map-chrome relative z-20 flex h-full shrink-0 flex-col bg-ivory',
            panelOpen ? 'w-[clamp(300px,36vw,340px)] border-r border-line lg:w-[360px] xl:w-[400px]' : 'w-0 overflow-hidden',
          )}
        >
          <header className="px-4 pt-4 [@media(max-height:560px)]:pt-2">
            {/* Màn thấp (tablet / điện thoại xoay ngang): bỏ hàng logo để dành chỗ cho danh sách */}
            <div className="flex items-center justify-between gap-2 [@media(max-height:560px)]:hidden">
              <p className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
                <span aria-hidden className="grid size-8 place-items-center rounded-xl bg-primary-strong text-white">
                  <MapPin className="size-[18px]" />
                </span>
                Locavia
              </p>
              <span className="inline-flex items-center gap-1 rounded-pill bg-primary-soft px-2.5 py-1 text-xs font-bold text-primary">{t('city')}</span>
            </div>
            <BottomNav variant="panel" className="mt-3 [@media(max-height:560px)]:mt-0" />
          </header>
          <div className="border-b border-line/80 px-4 pt-3 pb-3">
            <SearchRow f={f} filtersOpen={filtersOpen} onToggleFilters={() => setFiltersOpen((v) => !v)} panelId={panelId} />
            <QuickFilters f={f} locale={locale} className="mt-2.5 -mr-4 pr-4" />
            {filterPanel}
          </div>
          {!selected && <div className="px-4 pt-3 pb-2">{summary}</div>}
          {selected && <div className="h-3" />}
          {listBox}
          {selected && (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-5">
              <PlaceQuickView key={selected.id} place={selected} userLocation={userLocation} onLocate={locate} locale={locale} onBack={() => backToList()} />
            </div>
          )}
        </aside>
      )}

      {/* ----- Bản đồ (tự co giãn theo phần còn lại) ----- */}
      <div ref={mapArea} className="relative min-w-0 flex-1">
        {/* Mở / thu bảng trái: MỘT nút (giữ focus khi đổi trạng thái). Mở → mấu nhỏ "‹" ở mép; thu gọn → "Danh sách · N quán" */}
        {hasPanel && (
          <button
            type="button"
            data-panel-toggle
            aria-controls={asideId}
            aria-expanded={panelOpen}
            aria-label={panelOpen ? t('collapsePanel') : undefined}
            title={panelOpen ? t('collapsePanel') : t('expandPanel')}
            onClick={() => setPanelOpen((v) => !v)}
            className={cn(
              'map-chrome absolute top-3 z-20 flex cursor-pointer items-center border border-line/80 bg-card/95 text-ink shadow-float transition-colors hover:bg-card',
              panelOpen ? 'left-0 h-11 w-7 justify-center rounded-r-xl border-l-0' : 'left-3 h-11 gap-2 rounded-pill px-3.5 text-sm font-bold',
            )}
          >
            {panelOpen ? (
              <ChevronLeft className="size-5" aria-hidden />
            ) : (
              <>
                <PanelLeftOpen className="size-[18px]" aria-hidden />
                {t('expandPanel')}
                {load.kind === 'ready' && <span className="font-semibold text-muted">· {t('results', { count: filtered.length })}</span>}
              </>
            )}
          </button>
        )}
        {mapFailed ? (
          <div className="map-chrome absolute inset-0 grid place-items-start bg-cream p-4 md:place-items-center" style={{ paddingTop: hasPanel ? undefined : topInset }}>
            <div role="alert" className="flex w-full max-w-sm items-center gap-3 rounded-2xl border border-line bg-card p-3 shadow-float">
              <MapPin className="size-5 shrink-0 text-berry" />
              <p className="min-w-0 flex-1 text-sm font-medium">{t('mapFailed')}</p>
              <Button size="sm" variant="soft" onClick={retryMap}>
                <RotateCcw />
                {t('retry')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="absolute inset-0" inert={listMode || undefined} aria-hidden={listMode || undefined}>
          <MapView
            key={mapKey}
            initialCamera={initialCamera}
            onUserMove={() => (userMoved.current = true)}
            places={filtered}
            selectedId={selected?.id ?? null}
            onSelect={(p) => select(p, 'map')}
            revealOnSelect={hasPanel !== false}
            userLocation={userLocation}
            locale={locale}
            tilted={tilted}
            theme={mapTheme}
            models3d={models3d}
            controls={mapControls}
            onBearing={setBearing}
            onMapError={() => setMapFailed(true)}
            hoveredId={hoveredId}
            onViewChange={(bounds) => {
              setView(bounds);
              cameraRef.current = mapControls.current?.getCamera() ?? cameraRef.current;
            }}
            getInsets={getInsets}
          />
          </div>
        )}

        {/* ----- Điện thoại, chế độ Danh sách: phủ lên bản đồ (bản đồ vẫn giữ nguyên bên dưới, không tạo lại) ----- */}
        {hasPanel === false && (
          <section
            aria-label={t('listLabel')}
            data-list-view={listMode ? 'open' : 'closed'}
            inert={!listMode || undefined}
            className={cn('map-chrome absolute inset-0 z-[15] flex flex-col bg-ivory', !listMode && 'pointer-events-none invisible')}
            // Chừa chỗ cho thanh điều hướng + nút Bản đồ/Danh sách để thẻ cuối không bị che
            style={{ paddingTop: topInset, '--list-bottom': `${NAV_SPACE + sheet.safeBottom + (mapFailed ? 0 : 60)}px` } as React.CSSProperties}
          >
            {mapFailed && (
              <div role="alert" className="mx-3 mb-2 flex items-center gap-3 rounded-2xl border border-line bg-card p-3">
                <MapPin className="size-5 shrink-0 text-berry" />
                <p className="min-w-0 flex-1 text-[13px] font-medium">{t('mapFailedList')}</p>
                <Button size="sm" variant="soft" onClick={retryMap}>
                  <RotateCcw />
                  {t('retry')}
                </Button>
              </div>
            )}
            <div className="px-4 pt-1 pb-2">{renderSummary(false)}</div>
            <PlaceList
              ref={fullListScroll}
              {...listProps}
              places={filtered}
              byViewport={false}
              onSelect={selectInList}
              label={t('allPlaces')}
              renderActions={(p) => <PlaceListActions place={p} onShowOnMap={() => showOnMap(p)} />}
              className="pb-[calc(var(--list-bottom)+8px)]"
            />
          </section>
        )}

        {/* ----- Điện thoại: thanh tìm kiếm 2 hàng (bảng lọc đang mở → nổi trên bảng kéo z-30 để không che nút Xoá/Xong; vẫn dưới thanh điều hướng) ----- */}
        {hasPanel === false && (
          <div className={cn('map-chrome pointer-events-none absolute inset-x-0 top-0 px-3 pt-[max(10px,env(safe-area-inset-top))]', filtersOpen ? 'z-[35]' : 'z-20')}>
            <div ref={topBar} className="pointer-events-auto mx-auto max-w-xl rounded-2xl border border-line/70 bg-card/95 p-1.5 shadow-float">
              <SearchRow
                f={f}
                filtersOpen={filtersOpen}
                onToggleFilters={() => {
                  setFiltersOpen((v) => !v);
                  setSnap('peek');
                }}
                panelId={panelId}
                onFocus={() => !selected && setSnap('peek')}
              />
              <QuickFilters f={f} locale={locale} className="mt-1.5 -mx-1.5 px-1.5" />
              {filterPanel}
            </div>
          </div>
        )}

        {!mapFailed && (
          <MapDock
            label={t('mapControls')}
            menuLabel={t('tools')}
            items={dockItems}
            menu={dockMenu}
            // Điện thoại: dock nằm ngay trên bảng kéo ở nấc thu gọn (theo chiều cao đo thật); bảng mở cao hơn thì ẩn dock
            className={hasPanel ? 'right-4 bottom-6' : cn('right-3', (assistantOpen || snap !== 'peek' || listMode) && 'hidden')}
            style={hasPanel ? undefined : { bottom: sheet.heights.peek + NAV_SPACE + sheet.safeBottom + 12 }}
          />
        )}

        {/* Điện thoại: chuyển Bản đồ ↔ Danh sách. Ẩn khi bản đồ lỗi (không cho quay vào bản đồ hỏng – dùng nút tải lại),
            khi khung Hỏi AI mở, hoặc khi bảng kéo đang mở cao (tránh chồng lên thẻ quán / danh sách) */}
        {hasPanel === false && !mapFailed && (
          <ViewToggle
            view={mobileView}
            onChange={switchView}
            // Chế độ Bản đồ: canh giữa phần bản đồ bên trái dock (dock rộng ~48px + lề) để không chồng nhau trên màn hẹp
            className={cn(!listMode && 'left-[calc(50%-30px)]', (assistantOpen || (!listMode && snap === 'full')) && 'hidden')}
            style={{ bottom: (listMode ? 0 : sheet.heights[snap]) + NAV_SPACE + sheet.safeBottom + 12 }}
          />
        )}

        <AnimatePresence>
          {locError && (
            <motion.p
              role="alert"
              initial={{ y: -8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -8, opacity: 0 }}
              className="absolute right-3 left-3 z-20 mx-auto max-w-sm rounded-2xl map-chrome border border-line bg-card px-4 py-3 text-sm font-medium text-ink shadow-float md:top-16"
              style={hasPanel ? undefined : { top: topInset }}
            >
              {locError}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* ----- Điện thoại: danh sách / xem nhanh trong bảng kéo ----- */}
      {hasPanel === false && (
        <MobileSheet
          snap={snap}
          onSnap={setSnap}
          mode={selected ? 'place' : 'list'}
          label={selected ? t('quickView') : t('listLabel')}
          topInset={topInset}
          hidden={assistantOpen || listMode}
          settleKey={selected?.id ?? null}
          onHeights={(heights, safeBottom) => setSheet({ heights, safeBottom })}
          onSettle={onSheetSettle}
          onDismiss={() => backToList(true)}
          header={selected ? <PlaceSheetSummary key={selected.id} place={selected} locale={locale} onClose={() => backToList()} onNameClamped={setNameClamped} /> : summary}
        >
          {listBox}
          {selected && (
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line/70 px-4 pt-3 pb-5">
              <PlaceSheetDetails key={selected.id} place={selected} userLocation={userLocation} onLocate={locate} locale={locale} showFullName={nameClamped} />
            </div>
          )}
        </MobileSheet>
      )}
    </div>
  );
}
