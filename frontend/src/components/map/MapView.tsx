'use client';

import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type Marker } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { getDish, getStore, useDishes } from './dish-icons';
import { addLocaviaBuildings } from './buildings';
import { createLandmark3DLayer, LANDMARK_3D_LAYER, type Landmark3DLayer } from './landmark-3d-layer';
import { fetchLandmarks, LANDMARK_FETCH_MIN_ZOOM, type Landmark } from './landmarks';
import { formatPrice } from '@/components/place/place-bits';
import { applyLocaviaTrees } from './trees';
import { applyLocaviaTheme, getMapStyle, MAP_BACKGROUND, type MapTheme } from './map-style';

const DA_NANG: [number, number] = [108.2208, 16.0614];
const SOURCE = 'places';
/** Từ mức zoom này marker đổi sang icon cửa hàng isometric (màn "phóng gần") */
const NEAR_ZOOM = 16;
/** Từ mức zoom này hiện tên các quán xung quanh (có lọc chồng nhãn) */
const LABEL_ZOOM = 16.2;

interface Props {
  places: PlaceSummary[];
  selectedId: string | null;
  onSelect: (place: PlaceSummary) => void;
  userLocation: GeoPoint | null;
  locale: 'vi' | 'en';
  /** true = nghiêng 2.5D (mặc định), false = nhìn thẳng từ trên xuống */
  tilted: boolean;
  /** Bản đồ sáng / tối */
  theme: MapTheme;
  /** true = vẽ mô hình 3D cột mốc (three.js, tải thêm ~1 MB); false = huy hiệu tròn 2D gọn nhẹ */
  models3d: boolean;
  /** MapScreen gắn ref này để điều khiển bản đồ từ dock bên phải (zoom, la bàn) */
  controls?: React.MutableRefObject<MapControls | null>;
  /** Hướng bản đồ (độ) thay đổi – để xoay icon la bàn */
  onBearing?: (bearing: number) => void;
  /** Không tạo được bản đồ (máy không hỗ trợ WebGL) hoặc không tải được nền bản đồ */
  onMapError: () => void;
  /** Quán đang được rê chuột / focus trong danh sách → marker tương ứng nổi lên (không di chuyển bản đồ) */
  hoveredId?: string | null;
  /** Khung nhìn thay đổi (sau khi người dùng kéo/zoom xong): [tây, nam, đông, bắc] */
  onViewChange?: (bounds: ViewBounds) => void;
  /** Phần bản đồ bị bảng nổi che (px) – dùng khi đưa quán đang chọn / toàn bộ kết quả vào khung nhìn */
  getInsets?: () => Insets;
  /**
   * true (mặc định): vừa chọn quán là đưa quán vào chỗ nhìn thấy ngay.
   * false: để nơi gọi tự gọi `controls.reveal()` khi bảng nổi đã dừng (điện thoại – tránh bản đồ rung khi bảng kéo còn trượt).
   */
  revealOnSelect?: boolean;
  /** Người dùng tự kéo / zoom / xoay bản đồ (chuột, chạm, bàn phím) – không tính camera do ứng dụng tự di chuyển */
  onUserMove?: () => void;
  /** Camera lúc khởi tạo (quay lại màn bản đồ → giữ đúng chỗ đang xem); có thì không tự canh theo dữ liệu lần đầu */
  initialCamera?: MapCamera | null;
}

export interface MapCamera {
  center: [number, number];
  zoom: number;
  bearing: number;
  pitch: number;
}

export type ViewBounds = [number, number, number, number];
export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface MapControls {
  zoomIn: () => void;
  zoomOut: () => void;
  resetNorth: () => void;
  /** Đưa toàn bộ quán đang lọc vào khung nhìn */
  fitAll: () => void;
  /** Quán nằm ngoài phần bản đồ nhìn thấy (trừ phần bảng nổi che) → bay tới; đã thấy rõ thì giữ nguyên camera */
  reveal: (placeId: string) => void;
  /** Camera hiện tại (để giữ lại khi rời màn bản đồ) */
  getCamera: () => MapCamera;
  /** Khung chứa bản đồ đổi kích thước / vừa hiện lại → MapLibre đo lại */
  resize: () => void;
  /** Đặt camera ngay (không hiệu ứng) – dùng để trả bản đồ về chỗ cũ */
  jumpTo: (camera: MapCamera) => void;
}

const TILT = { pitch: 40, bearing: -12 };
const FLAT = { pitch: 0, bearing: 0 };

/**
 * Bản đồ map-first:
 * - Nền ngà nghiêng 40° (có bản tối); nền nhà OSM phẳng màu nhạt (buildings.ts)
 * - Cột mốc lấy từ DB theo khung nhìn (GET /api/landmarks), mặc định là huy hiệu tròn 2D;
 *   bật "lớp 3D" thì cột mốc có GLB được vẽ 3D tỉ lệ thật (landmark-3d-layer.ts, chỉ tải three.js khi bật)
 * - Mỗi quán là marker món ăn (DOM); phóng gần (zoom ≥ 16) đổi sang icon cửa hàng
 * - Thu nhỏ thì gom cụm; bấm cụm để phóng to
 * - Chấm vị trí người dùng khi họ bấm "Vị trí của tôi" (không bắt buộc – FR-06)
 */
export function MapView({ places, selectedId, onSelect, userLocation, locale, tilted, theme, models3d, controls, onBearing, onMapError, hoveredId = null, onViewChange, getInsets, revealOnSelect = true, initialCamera = null, onUserMove }: Props) {
  const dishes = useDishes();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const markers = useRef(new globalThis.Map<string, Marker>());
  const userMarker = useRef<Marker | null>(null);
  const placesRef = useRef(places);
  const onSelectRef = useRef(onSelect);
  const selectedRef = useRef(selectedId);
  const tiltedRef = useRef(tilted);
  const themeRef = useRef(theme);
  const styleReady = useRef(false);
  const models3dRef = useRef(models3d);
  const set3dRef = useRef<(on: boolean) => void>(() => {});
  const onBearingRef = useRef(onBearing);
  onBearingRef.current = onBearing;
  const onMapErrorRef = useRef(onMapError);
  onMapErrorRef.current = onMapError;
  const onViewChangeRef = useRef(onViewChange);
  onViewChangeRef.current = onViewChange;
  const insetsRef = useRef(getInsets);
  insetsRef.current = getInsets;
  const hoveredRef = useRef(hoveredId);
  hoveredRef.current = hoveredId;
  const layoutLabelsRef = useRef<() => void>(() => {});
  const hadData = useRef(false);
  const prevSelected = useRef<string | null>(null);
  const revealRef = useRef<(id: string) => void>(() => {});
  const revealOnSelectRef = useRef(revealOnSelect);
  revealOnSelectRef.current = revealOnSelect;
  const initialCameraRef = useRef(initialCamera);
  const onUserMoveRef = useRef(onUserMove);
  onUserMoveRef.current = onUserMove;
  const skipUserFly = useRef(!!initialCamera);
  placesRef.current = places;
  onSelectRef.current = onSelect;
  selectedRef.current = selectedId;

  // Khởi tạo bản đồ một lần
  useEffect(() => {
    if (!container.current || mapRef.current) return;
    const root = container.current;
    let map: Map;
    try {
      map = new maplibregl.Map({
        container: root,
        style: getMapStyle(),
        ...(initialCameraRef.current ?? { center: DA_NANG, zoom: 13.4, ...(tiltedRef.current ? TILT : FLAT) }),
        maxPitch: 60,
        attributionControl: { compact: true },
        // Khử răng cưa: mép đường / mô hình 3D mịn hơn
        canvasContextAttributes: { antialias: true },
      });
    } catch {
      // Trình duyệt không hỗ trợ WebGL
      onMapErrorRef.current();
      return;
    }
    mapRef.current = map;
    // Chỉ khi dev: cho phép kiểm thử giao diện (Playwright) điều khiển bản đồ
    if (process.env.NODE_ENV !== 'production') (window as unknown as { __locaviaMap?: Map }).__locaviaMap = map;
    const landmarkMarkers = new globalThis.Map<string, Marker>();
    let landmarkAbort: AbortController | null = null;
    let landmarkTimer = 0;
    // Mô hình 3D tỉ lệ thật; tải xong mô hình nào thì ẩn ảnh SVG của cột mốc đó (chỉ giữ nhãn)
    const setHas3d = (url: string, on: boolean) =>
      root.querySelectorAll<HTMLElement>(`.landmark-marker[data-model="${CSS.escape(url)}"]`).forEach((el) => {
        if (on) el.dataset.has3d = 'true';
        else delete el.dataset.has3d;
      });
    // Lớp 3D chỉ tạo khi người dùng bật (mỗi lần bật tạo lớp mới; tắt thì gỡ hẳn để giải phóng GPU)
    let layer3d: Landmark3DLayer | null = null;
    set3dRef.current = (on: boolean) => {
      root.dataset.models = on ? 'on' : 'off';
      if (on && !layer3d) {
        layer3d = createLandmark3DLayer((url) => setHas3d(url, true), (url) => setHas3d(url, false));
        map.addLayer(layer3d);
        refreshLandmarks();
      } else if (!on && layer3d) {
        if (map.getLayer(LANDMARK_3D_LAYER)) map.removeLayer(LANDMARK_3D_LAYER);
        layer3d = null;
        root.querySelectorAll<HTMLElement>('.landmark-marker[data-has3d]').forEach((el) => delete el.dataset.has3d);
      }
    };
    if (controls) {
      controls.current = {
        zoomIn: () => map.zoomIn({ duration: 300 }),
        zoomOut: () => map.zoomOut({ duration: 300 }),
        resetNorth: () => map.resetNorth({ duration: 500 }),
        fitAll: () => fitToPlaces(map, placesRef.current, true, insetsRef.current?.()),
        reveal: (id) => revealRef.current(id),
        getCamera: () => {
          const c = map.getCenter();
          return { center: [c.lng, c.lat], zoom: map.getZoom(), bearing: map.getBearing(), pitch: map.getPitch() };
        },
        resize: () => map.resize(),
        jumpTo: (camera) => map.jumpTo(camera),
      };
    }
    map.on('rotate', () => onBearingRef.current?.(map.getBearing()));
    // Chỉ thao tác của người dùng mới có `originalEvent` (chuột / chạm / bàn phím)
    map.on('movestart', (e) => {
      if ((e as { originalEvent?: Event }).originalEvent) onUserMoveRef.current?.();
    });

    // Khung bản đồ đổi kích thước (mở / thu bảng trái, đổi cỡ cửa sổ, xoay máy):
    // - MapLibre đo lại ngay;
    // - nếu mép trái/trên của khung dịch chuyển (bảng trái mở/thu) → bù camera để nội dung bản đồ đứng yên trên màn hình, không "nhảy";
    // - đổi cỡ xong (250 ms) → quán đang chọn còn bị che / ra ngoài khung thì đưa vào lại (đã thấy thì giữ nguyên).
    let lastRect: DOMRect | null = null;
    let settleTimer = 0;
    const resizeObserver = new ResizeObserver(() => {
      const r = root.getBoundingClientRect();
      const prev = lastRect;
      lastRect = r;
      if (!prev || (prev.width === r.width && prev.height === r.height && prev.left === r.left && prev.top === r.top)) return;
      map.resize();
      if (Math.abs(r.left - prev.left) > 0.5 || Math.abs(r.top - prev.top) > 0.5) {
        map.panBy([r.left - prev.left + (r.width - prev.width) / 2, r.top - prev.top + (r.height - prev.height) / 2], { duration: 0 });
      }
      window.clearTimeout(settleTimer);
      settleTimer = window.setTimeout(() => {
        if (selectedRef.current) revealRef.current(selectedRef.current);
      }, 250);
    });
    resizeObserver.observe(root);
    // Nền bản đồ không tải được (mất mạng, máy chủ tile lỗi) trong 15 s đầu → báo lỗi
    let loaded = false;
    const failTimer = window.setTimeout(() => !loaded && onMapErrorRef.current(), 15_000);
    map.on('error', (e) => {
      if (!loaded && !(e as { sourceId?: string }).sourceId) onMapErrorRef.current();
    });

    map.on('load', () => {
      loaded = true;
      window.clearTimeout(failTimer);
      addLocaviaBuildings(map);
      applyLocaviaTheme(map, themeRef.current);
      applyLocaviaTrees(map, themeRef.current);
      styleReady.current = true;
      map.addSource(SOURCE, { type: 'geojson', data: toGeoJSON(placesRef.current), cluster: true, clusterRadius: 56, clusterMaxZoom: 14 });
      // Lớp vô hình chỉ để MapLibre tính cụm; marker thật là DOM
      map.addLayer({ id: 'places-hit', type: 'circle', source: SOURCE, paint: { 'circle-opacity': 0, 'circle-radius': 1 } });
      set3dRef.current(models3dRef.current);
      onBearingRef.current?.(map.getBearing());
      syncMarkers();
      updateZoomState();
      // Quay lại với camera cũ → giữ nguyên, không canh lại theo dữ liệu
      if (initialCameraRef.current) hadData.current = true;
      else if (placesRef.current.length) {
        hadData.current = true;
        fitToPlaces(map, placesRef.current, false, insetsRef.current?.());
      }
      reportView();
      refreshLandmarks();
    });
    map.on('zoom', updateZoomState);
    map.on('moveend', syncMarkers);
    map.on('moveend', reportView);

    function reportView() {
      const b = map.getBounds();
      onViewChangeRef.current?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
    }

    /**
     * Khi phóng gần: hiện tên các quán xung quanh, bỏ bớt nhãn chồng nhau (ưu tiên quán đang chọn / đang rê chuột,
     * rồi quán gần tâm màn hình). Quán đang chọn đã có thẻ tên riêng nên không cần nhãn.
     */
    function layoutLabels() {
      const near = map.getZoom() >= LABEL_ZOOM;
      const boxes: [number, number, number, number][] = [];
      const center = map.project(map.getCenter());
      const items: { el: HTMLElement; x: number; y: number; w: number; d: number }[] = [];
      for (const [key, marker] of markers.current) {
        const el = marker.getElement();
        if (key.startsWith('c-')) continue;
        if (!near || key === selectedRef.current) {
          el.dataset.label = 'false';
          continue;
        }
        const pt = map.project(marker.getLngLat());
        const name = el.dataset.name ?? '';
        const w = Math.min(150, name.length * 6.6 + 18);
        const prio = key === hoveredRef.current ? -1e9 : 0;
        items.push({ el, x: pt.x, y: pt.y, w, d: prio + Math.hypot(pt.x - center.x, pt.y - center.y) });
      }
      items.sort((a, b) => a.d - b.d);
      for (const it of items) {
        // Nhãn nằm ngay dưới chân marker
        const box: [number, number, number, number] = [it.x - it.w / 2, it.y + 2, it.x + it.w / 2, it.y + 24];
        const hit = boxes.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]);
        it.el.dataset.label = String(!hit);
        if (!hit) boxes.push(box);
      }
    }
    layoutLabelsRef.current = layoutLabels;

    /**
     * Đưa quán vào phần bản đồ còn nhìn thấy (trừ phần bảng nổi che), tính theo chiều cao THẬT của marker
     * (phóng gần: icon cửa hàng + bong bóng; thêm thẻ tên nổi phía trên nếu còn chỗ). Đã thấy rõ thì giữ camera.
     */
    revealRef.current = (id: string) => {
      const place = placesRef.current.find((p) => p.id === id);
      if (!place) return;
      const insets = insetsRef.current?.() ?? { top: 0, bottom: 0, left: 0, right: 0 };
      const c = map.getContainer();
      const H = c.clientHeight;
      const W = c.clientWidth;
      const targetZoom = Math.max(map.getZoom(), NEAR_ZOOM);
      const el = markers.current.get(id)?.getElement();
      // Marker neo ở chân; phần nhô lên trên điểm neo: đo thật, nhưng nếu sắp phóng gần thì marker sẽ cao hơn (icon cửa hàng)
      const markerUp = Math.max(el?.getBoundingClientRect().height ?? 0, map.getZoom() < NEAR_ZOOM ? 112 : 0, 60);
      const CARD = 44; // thẻ tên nổi trên marker đang chọn
      const minY = insets.top + 8 + markerUp; // điểm neo thấp nhất để đỉnh marker không lọt dưới thanh tìm kiếm
      const maxY = H - insets.bottom - 8; // điểm neo cao nhất để chân marker không lọt dưới bảng kéo
      const pt = map.project([place.location.lng, place.location.lat]);
      const visibleX = pt.x > insets.left + 24 && pt.x < W - insets.right - 24;
      if (visibleX && pt.y >= minY && pt.y <= maxY && map.getZoom() >= NEAR_ZOOM - 1) return;
      // Vị trí mong muốn: giữa phần còn thấy, chừa thẻ tên nếu đủ chỗ; quá chật thì ưu tiên thấy trọn marker
      const lo = minY + CARD <= maxY ? minY + CARD : minY;
      const y = lo <= maxY ? Math.min(maxY, Math.max(lo, (lo + maxY) / 2)) : minY;
      // Chọn padding để tâm bản đồ rơi đúng vào y (chỉ đệm một phía cho đơn giản)
      const padding = y >= H / 2 ? { top: Math.min(H - 1, 2 * y - H), bottom: 0 } : { top: 0, bottom: Math.min(H - 1, H - 2 * y) };
      map.easeTo({
        center: [place.location.lng, place.location.lat],
        zoom: targetZoom,
        padding: { ...padding, left: insets.left, right: insets.right },
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600,
      });
    };
    map.on('moveend', layoutLabels);
    map.on('moveend', () => {
      window.clearTimeout(landmarkTimer);
      landmarkTimer = window.setTimeout(refreshLandmarks, 200);
    });

    /** Hỏi DB các cột mốc quanh khung nhìn (nới 50%); thêm marker mới, bỏ marker đã ra xa, báo lớp 3D */
    function refreshLandmarks() {
      if (map.getZoom() < LANDMARK_FETCH_MIN_ZOOM) return; // nhìn xa: cột mốc vốn bị ẩn
      const b = map.getBounds();
      const padX = (b.getEast() - b.getWest()) * 0.5;
      const padY = (b.getNorth() - b.getSouth()) * 0.5;
      landmarkAbort?.abort();
      landmarkAbort = new AbortController();
      fetchLandmarks([b.getWest() - padX, b.getSouth() - padY, b.getEast() + padX, b.getNorth() + padY], landmarkAbort.signal)
        .then((list) => {
          const ids = new Set(list.map((l) => l.id));
          for (const lm of list) {
            if (landmarkMarkers.has(lm.id)) continue;
            const el = landmarkElement(lm);
            if (lm.model3d && layer3d?.isLoaded(lm.model3d.url)) el.dataset.has3d = 'true';
            landmarkMarkers.set(lm.id, new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lm.lng, lm.lat]).addTo(map));
          }
          for (const [id, marker] of landmarkMarkers) {
            if (!ids.has(id)) {
              marker.remove();
              landmarkMarkers.delete(id);
            }
          }
          layer3d?.setModels(list.flatMap((lm) => (lm.model3d ? [lm.model3d] : [])));
        })
        .catch(() => {
          /* Mất mạng / huỷ do kéo tiếp: giữ cột mốc đang có */
        });
    }
    map.on('sourcedata', (e) => {
      if (e.sourceId === SOURCE && e.isSourceLoaded) syncMarkers();
    });

    /** Cột mốc to/nhỏ theo zoom; nhãn chỉ hiện khi đủ gần; bật chế độ "phóng gần" cho marker quán */
    function updateZoomState() {
      const z = map.getZoom();
      // Cột mốc không phóng quá 1.15 lần để không che đường / quán khi phóng gần
      const scale = Math.min(1.15, Math.max(0.45, 2 ** ((z - 14) * 0.6)));
      root.style.setProperty('--map-scale', scale.toFixed(3));
      root.dataset.labels = String(z >= 13.5);
      root.dataset.far = String(z < 12);
      root.dataset.near = String(z >= NEAR_ZOOM);
    }

    /** Vẽ lại marker DOM theo các điểm/cụm đang hiển thị */
    function syncMarkers() {
      if (!map.getSource(SOURCE)) return;
      const seen = new Set<string>();
      for (const f of map.querySourceFeatures(SOURCE)) {
        const coords = (f.geometry as Point).coordinates as [number, number];
        const props = f.properties as Record<string, unknown>;
        const id = props.cluster ? `c-${props.cluster_id}` : String(props.id);
        if (seen.has(id)) continue;
        seen.add(id);
        if (markers.current.has(id)) continue;

        const el = props.cluster
          ? clusterElement(Number(props.point_count), () => zoomToCluster(Number(props.cluster_id), coords))
          : placeElement(String(props.id));
        const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(coords).addTo(map);
        markers.current.set(id, marker);
      }
      for (const [id, marker] of markers.current) {
        if (!seen.has(id)) {
          marker.remove();
          markers.current.delete(id);
        }
      }
      highlight(selectedRef.current);
      hover(hoveredRef.current);
      layoutLabels();
    }

    function placeElement(id: string) {
      const place = placesRef.current.find((p) => p.id === id);
      const key = place?.iconKey ?? place?.dishType;
      const dish = getDish(key);
      const store = getStore(key, place?.placeType);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'dish-marker';
      el.dataset.placeId = id;
      el.dataset.name = place ? (locale === 'en' && place.nameEn) || place.name : '';
      el.style.setProperty('--dish', dish.color);
      el.style.setProperty('--dish-soft', dish.soft);
      el.setAttribute('aria-label', place?.name ?? dish[locale]);
      el.innerHTML =
        `<span class="dish-marker__inner">` +
        `<span class="dish-marker__store">${sprite(store.icon, store.emoji, 'dish-marker__store-emoji')}</span>` +
        `<span class="dish-marker__bubble">${sprite(dish.icon, dish.emoji, 'dish-marker__emoji')}</span>` +
        `<span class="dish-marker__stem"></span><span class="dish-marker__shadow"></span>` +
        placeCard(place, dish.color, locale) +
        `<span class="dish-marker__label">${escapeHtml(el.dataset.name ?? '')}</span>` +
        `</span>`;
      bindSpriteFallbacks(el);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (place) onSelectRef.current(place);
      });
      return el;
    }

    function landmarkElement(lm: Landmark) {
      const el = document.createElement('div');
      el.className = 'landmark-marker';
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--lm-size', `${lm.size}px`);
      if (lm.model3d) el.dataset.model = lm.model3d.url;
      // - Có GLB: huy hiệu 2D (cầu / emoji) làm hình thay thế; mô hình tải xong → ẩn huy hiệu, chỉ giữ nhãn (data-has3d).
      // - Chưa có GLB nhưng có ảnh isometric (`image` trong DB): hiện ảnh trong khung CỐ ĐỊNH (--lm-art) →
      //   ảnh tải xong thay huy hiệu emoji tại chỗ, nhãn không xê dịch; ảnh lỗi / chưa tải → giữ huy hiệu emoji.
      const bridge = BRIDGE_TONES[lm.id];
      const badge = bridge
        ? `<span class="landmark__badge landmark__badge--bridge" style="--bridge:${bridge}">${BRIDGE_SVG}</span>`
        : `<span class="landmark__badge">${escapeHtml(lm.emoji)}</span>`;
      const art = !lm.model3d && lm.image
        ? `<span class="landmark__art">${sprite(lm.image, escapeHtml(lm.emoji), 'landmark__badge')}</span>`
        : badge;
      el.innerHTML = `<div class="landmark__inner">${art}<span class="landmark__label">${escapeHtml(lm[locale])}</span></div>`;
      if (!lm.model3d && lm.image) {
        el.dataset.art = 'image';
        bindSpriteFallbacks(el);
      }
      return el;
    }

    function clusterElement(count: number, onClick: () => void) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'cluster-marker';
      el.innerHTML = `<span class="cluster-marker__inner">${count}</span>`;
      el.setAttribute('aria-label', `${count}`);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onClick();
      });
      return el;
    }

    async function zoomToCluster(clusterId: number, center: [number, number]) {
      const zoom = await (map.getSource(SOURCE) as GeoJSONSource).getClusterExpansionZoom(clusterId);
      map.easeTo({ center, zoom: zoom + 0.3, duration: 600 });
    }

    const current = markers.current;
    return () => {
      window.clearTimeout(failTimer);
      window.clearTimeout(landmarkTimer);
      landmarkAbort?.abort();
      current.forEach((m) => m.remove());
      current.clear();
      landmarkMarkers.forEach((m) => m.remove());
      landmarkMarkers.clear();
      userMarker.current?.remove();
      userMarker.current = null;
      if (controls) controls.current = null;
      resizeObserver.disconnect();
      window.clearTimeout(settleTimer);
      map.remove();
      mapRef.current = null;
      styleReady.current = false;
    };
  }, [locale]);

  // Cập nhật dữ liệu khi danh sách quán (sau tìm kiếm / lọc) thay đổi
  useEffect(() => {
    const map = mapRef.current;
    const src = map?.getSource(SOURCE) as GeoJSONSource | undefined;
    if (!map || !src) return;
    markers.current.forEach((m) => m.remove());
    markers.current.clear();
    src.setData(toGeoJSON(places));
    // Không tự kéo bản đồ mỗi lần gõ/lọc: chỉ đưa kết quả vào khung nhìn lần đầu có dữ liệu,
    // hoặc khi không còn quán nào trong vùng đang xem
    if (places.length === 0) return;
    const b = map.getBounds();
    const anyInView = places.some((p) => b.contains([p.location.lng, p.location.lat]));
    if (!hadData.current || !anyInView) fitToPlaces(map, places, hadData.current, insetsRef.current?.());
    hadData.current = true;
  }, [places, dishes]);

  // Rê chuột trên thẻ quán trong danh sách → marker nổi lên
  useEffect(() => {
    hover(hoveredId);
    layoutLabelsRef.current();
  }, [hoveredId]);

  // Đánh dấu quán đang chọn + bay tới
  // Chỉ bay khi người dùng vừa chọn quán khác (không bay lại khi danh sách/bộ lọc đổi)
  useEffect(() => {
    highlight(selectedId);
    layoutLabelsRef.current();
    if (selectedId === prevSelected.current) return;
    prevSelected.current = selectedId;
    if (selectedId && revealOnSelectRef.current) revealRef.current(selectedId);
  }, [selectedId]);

  // Bật/tắt mô hình 3D cột mốc
  useEffect(() => {
    models3dRef.current = models3d;
    if (styleReady.current) set3dRef.current(models3d);
  }, [models3d]);

  // Đổi bản đồ sáng ↔ tối (tô lại style, không tải lại bản đồ)
  useEffect(() => {
    themeRef.current = theme;
    const map = mapRef.current;
    if (map && styleReady.current) {
      applyLocaviaTheme(map, theme);
      applyLocaviaTrees(map, theme);
    }
  }, [theme]);

  // Chuyển góc nhìn nghiêng ↔ phẳng, giữ nguyên tâm + mức zoom
  useEffect(() => {
    tiltedRef.current = tilted;
    const map = mapRef.current;
    // Đã đúng chế độ (vd vừa khôi phục camera cũ) → không đụng, giữ nguyên hướng xoay
    if (!map || map.getPitch() > 0 === tilted) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.easeTo({ ...(tilted ? TILT : FLAT), center: map.getCenter(), zoom: map.getZoom(), duration: reduce ? 0 : 500 });
  }, [tilted]);

  // Chấm vị trí người dùng (chỉ ở trình duyệt, không gửi đi đâu)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // Quay lại màn bản đồ với camera cũ → vẽ lại chấm vị trí nhưng không bay tới (giữ đúng chỗ người dùng đang xem)
    const keepCamera = skipUserFly.current;
    skipUserFly.current = false;
    if (!userLocation) {
      userMarker.current?.remove();
      userMarker.current = null;
      return;
    }
    const lngLat: [number, number] = [userLocation.lng, userLocation.lat];
    if (!userMarker.current) {
      const el = document.createElement('div');
      el.className = 'user-marker';
      el.innerHTML = '<span class="user-marker__pulse"></span><span class="user-marker__dot"></span>';
      userMarker.current = new maplibregl.Marker({ element: el }).setLngLat(lngLat).addTo(map);
    } else {
      userMarker.current.setLngLat(lngLat);
    }
    // Đang xem một quán (vd bấm "Xem khoảng cách" trong thẻ quán) → giữ nguyên khung nhìn, không bay đi
    if (!selectedRef.current && !keepCamera) map.easeTo({ center: lngLat, zoom: Math.max(map.getZoom(), 15), duration: 800 });
  }, [userLocation]);

  function highlight(id: string | null) {
    markers.current.forEach((m, key) => {
      m.getElement().dataset.active = String(key === id);
    });
  }

  function hover(id: string | null) {
    markers.current.forEach((m, key) => {
      const el = m.getElement();
      if (key === id) el.dataset.hover = 'true';
      else delete el.dataset.hover;
    });
  }

  // Khung ngoài định vị; MapLibre gán `position: relative` cho div bên trong nên div đó chỉ dùng h-full/w-full
  return (
    <div className="absolute inset-0">
      <div ref={container} className="locavia-map h-full w-full" data-theme={theme} style={{ backgroundColor: MAP_BACKGROUND[theme] }} />
    </div>
  );
}

/**
 * Ảnh trong marker có emoji dự phòng.
 * Luôn vẽ emoji trước; ảnh được tải thử ở nền (1 lần cho mỗi file), tải được thì thay vào mọi marker
 * đang dùng file đó. Không dựa vào sự kiện `error` của <img> (dễ bỏ lỡ → ảnh hỏng vô hình).
 */
const spriteState = new globalThis.Map<string, 'pending' | 'ok' | 'fail'>();

function sprite(src: string, emoji: string, emojiClass: string) {
  if (spriteState.get(src) === 'ok') return `<img alt="" src="${src}" draggable="false" />`;
  return `<span class="${emojiClass}" data-sprite-src="${src}">${emoji}</span>`;
}

function bindSpriteFallbacks(el: HTMLElement) {
  el.querySelectorAll<HTMLElement>('[data-sprite-src]').forEach((span) => preloadSprite(span.dataset.spriteSrc!));
}

function preloadSprite(src: string) {
  if (spriteState.has(src)) return;
  spriteState.set(src, 'pending');
  const img = new Image();
  img.onload = () => {
    spriteState.set(src, 'ok');
    document.querySelectorAll<HTMLElement>(`[data-sprite-src="${CSS.escape(src)}"]`).forEach((span) => {
      const real = document.createElement('img');
      real.alt = '';
      real.src = src;
      real.draggable = false;
      span.replaceWith(real);
    });
  };
  img.onerror = () => spriteState.set(src, 'fail');
  img.src = src;
}

/** Các cây cầu sông Hàn: huy hiệu cầu thu nhỏ 2.5D, mỗi cầu một màu nhấn (thay mô hình 3D nặng) */
const BRIDGE_TONES: Record<string, string> = {
  'cau-rong': '#f2a516', // Cầu Rồng – vàng rồng
  'cau-song-han': '#0ea5e9', // Cầu sông Hàn – xanh sông
  'cau-thuan-phuoc': '#14b8a6', // Cầu Thuận Phước – xanh ngọc
  'cau-tran-thi-ly': '#6366f1', // Cầu Trần Thị Lý – chàm
};

/** Cầu thu nhỏ: mặt cầu nghiêng nhẹ (2.5D), vòm/cáp màu --bridge, trụ, sóng nước bên dưới */
const BRIDGE_SVG =
  '<svg viewBox="0 0 48 32" width="34" height="23" aria-hidden="true">' +
  '<path d="M2 26c4 0 4-2 8-2s4 2 8 2 4-2 8-2 4 2 8 2 4-2 8-2 4 2 4 2" fill="none" stroke="#7cc8ef" stroke-width="2" stroke-linecap="round"/>' +
  '<path d="M4 20 L44 17 L44 20 L4 23 Z" fill="#94a3b8"/>' +
  '<path d="M4 19 L44 16" stroke="#e2e8f0" stroke-width="1.2"/>' +
  '<path d="M6 19 Q24 -1 42 16" fill="none" stroke="var(--bridge)" stroke-width="3" stroke-linecap="round"/>' +
  '<path d="M12 18.5 V11 M18 18 V6.5 M24 17.5 V4.8 M30 17 V5.6 M36 16.5 V9.5" stroke="var(--bridge)" stroke-width="1" opacity=".75"/>' +
  '<rect x="9" y="19" width="2.6" height="6" rx="1" fill="#64748b"/>' +
  '<rect x="36.5" y="16.8" width="2.6" height="6" rx="1" fill="#64748b"/>' +
  '</svg>';

/**
 * Thẻ nhỏ nổi trên quán đang chọn: tên • ★ điểm (số đánh giá) • giá.
 * Chỉ hiện số liệu có thật: chưa có đánh giá / giá thì bỏ phần đó (không tự tạo).
 */
function placeCard(place: PlaceSummary | undefined, color: string, locale: 'vi' | 'en') {
  if (!place) return '';
  const name = locale === 'en' && place.nameEn ? place.nameEn : place.name;
  const meta: string[] = [];
  if (place.ratingAvg != null) {
    const count = place.ratingCount ? ` <span class="dish-marker__card-muted">(${place.ratingCount})</span>` : '';
    meta.push(`<span class="dish-marker__card-star">★</span> ${place.ratingAvg.toFixed(1)}${count}`);
  }
  const price = formatPrice(place);
  if (price) meta.push(escapeHtml(price));
  return (
    `<span class="dish-marker__card" style="--card-accent:${escapeHtml(color)}">` +
    `<span class="dish-marker__card-name">${escapeHtml(name)}</span>` +
    (meta.length ? `<span class="dish-marker__card-meta">${meta.join('<span class="dish-marker__card-dot">•</span>')}</span>` : '') +
    `</span>`
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** Đưa toàn bộ quán đang hiển thị vào khung nhìn, chừa chỗ cho thanh tìm kiếm (trên) và thanh điều hướng (dưới) */
function fitToPlaces(map: Map, places: PlaceSummary[], animate: boolean, insets?: Insets) {
  if (places.length === 0) return;
  const bounds = new maplibregl.LngLatBounds();
  places.forEach((p) => bounds.extend([p.location.lng, p.location.lat]));
  const i = insets ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const c = map.getContainer();
  // Chừa chỗ cho bảng nổi, nhưng không để phần còn lại quá nhỏ (màn rất thấp)
  const top = Math.min(i.top + 70, c.clientHeight * 0.45);
  const bottom = Math.min(i.bottom + 40, c.clientHeight * 0.45);
  map.fitBounds(bounds, {
    padding: { top, bottom, left: i.left + 48, right: i.right + 72 },
    maxZoom: 15.5,
    pitch: map.getPitch(),
    bearing: map.getBearing(),
    duration: animate ? 800 : 0,
  });
}

function toGeoJSON(places: PlaceSummary[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: places.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.location.lng, p.location.lat] },
      properties: { id: p.id },
    })),
  };
}
