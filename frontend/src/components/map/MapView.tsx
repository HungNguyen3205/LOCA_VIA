'use client';

import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type Marker } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { getDish, getStore } from './dish-icons';
import { addLocaviaBuildings } from './buildings';
import { createLandmark3DLayer } from './landmark-3d-layer';
import { fetchLandmarks, LANDMARK_FETCH_MIN_ZOOM, type Landmark } from './landmarks';
import { applyLocaviaTheme, getMapStyle, MAP_BACKGROUND, type MapTheme } from './map-style';

const DA_NANG: [number, number] = [108.2208, 16.0614];
const SOURCE = 'places';
/** Từ mức zoom này marker đổi sang icon cửa hàng isometric (màn "phóng gần") */
const NEAR_ZOOM = 16;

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
  /** Không tạo được bản đồ (máy không hỗ trợ WebGL) hoặc không tải được nền bản đồ */
  onMapError: () => void;
}

const TILT = { pitch: 40, bearing: -12 };
const FLAT = { pitch: 0, bearing: 0 };

/**
 * Bản đồ map-first:
 * - Nền ngà nghiêng 40° (có bản tối); nền nhà OSM phẳng màu nhạt (buildings.ts)
 * - Cột mốc lấy từ DB theo khung nhìn (GET /api/landmarks); cột mốc có mô hình GLB được vẽ 3D tỉ lệ thật (landmark-3d-layer.ts)
 * - Mỗi quán là marker món ăn (DOM); phóng gần (zoom ≥ 16) đổi sang icon cửa hàng
 * - Thu nhỏ thì gom cụm; bấm cụm để phóng to
 * - Chấm vị trí người dùng khi họ bấm "Vị trí của tôi" (không bắt buộc – FR-06)
 */
export function MapView({ places, selectedId, onSelect, userLocation, locale, tilted, theme, onMapError }: Props) {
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
  const onMapErrorRef = useRef(onMapError);
  onMapErrorRef.current = onMapError;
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
        center: DA_NANG,
        zoom: 13.4,
        ...(tiltedRef.current ? TILT : FLAT),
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
    const layer3d = createLandmark3DLayer((url) => setHas3d(url, true), (url) => setHas3d(url, false));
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
      styleReady.current = true;
      map.addSource(SOURCE, { type: 'geojson', data: toGeoJSON(placesRef.current), cluster: true, clusterRadius: 56, clusterMaxZoom: 14 });
      // Lớp vô hình chỉ để MapLibre tính cụm; marker thật là DOM
      map.addLayer({ id: 'places-hit', type: 'circle', source: SOURCE, paint: { 'circle-opacity': 0, 'circle-radius': 1 } });
      map.addLayer(layer3d);
      syncMarkers();
      updateZoomState();
      fitToPlaces(map, placesRef.current, false);
      refreshLandmarks();
    });
    map.on('zoom', updateZoomState);
    map.on('moveend', syncMarkers);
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
            if (lm.model3d && layer3d.isLoaded(lm.model3d.url)) el.dataset.has3d = 'true';
            landmarkMarkers.set(lm.id, new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lm.lng, lm.lat]).addTo(map));
          }
          for (const [id, marker] of landmarkMarkers) {
            if (!ids.has(id)) {
              marker.remove();
              landmarkMarkers.delete(id);
            }
          }
          layer3d.setModels(list.flatMap((lm) => (lm.model3d ? [lm.model3d] : [])));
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
      el.style.setProperty('--dish', dish.color);
      el.style.setProperty('--dish-soft', dish.soft);
      el.setAttribute('aria-label', place?.name ?? dish[locale]);
      el.innerHTML =
        `<span class="dish-marker__inner">` +
        `<span class="dish-marker__store">${sprite(store.icon, store.emoji, 'dish-marker__store-emoji')}</span>` +
        `<span class="dish-marker__bubble">${sprite(dish.icon, dish.emoji, 'dish-marker__emoji')}</span>` +
        `<span class="dish-marker__stem"></span><span class="dish-marker__shadow"></span></span>`;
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
      el.innerHTML =
        `<div class="landmark__inner">${lm.image ? sprite(lm.image, lm.emoji, 'landmark__emoji') : `<span class="landmark__emoji">${escapeHtml(lm.emoji)}</span>`}` +
        `<span class="landmark__label">${escapeHtml(lm[locale])}</span></div>`;
      bindSpriteFallbacks(el);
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
    fitToPlaces(map, places, true);
  }, [places]);

  // Đánh dấu quán đang chọn + bay tới
  useEffect(() => {
    highlight(selectedId);
    const map = mapRef.current;
    const place = places.find((p) => p.id === selectedId);
    if (map && place) {
      map.easeTo({
        center: [place.location.lng, place.location.lat],
        zoom: Math.max(map.getZoom(), NEAR_ZOOM),
        // Đặt quán vào khoảng trống giữa thanh chip (trên) và thẻ quán (dưới)
        padding: { top: 210, bottom: 380, left: 0, right: 0 },
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700,
      });
    }
  }, [selectedId, places]);

  // Đổi bản đồ sáng ↔ tối (tô lại style, không tải lại bản đồ)
  useEffect(() => {
    themeRef.current = theme;
    const map = mapRef.current;
    if (map && styleReady.current) applyLocaviaTheme(map, theme);
  }, [theme]);

  // Chuyển góc nhìn nghiêng ↔ phẳng, giữ nguyên tâm + mức zoom
  useEffect(() => {
    tiltedRef.current = tilted;
    const map = mapRef.current;
    if (!map) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    map.easeTo({ ...(tilted ? TILT : FLAT), center: map.getCenter(), zoom: map.getZoom(), duration: reduce ? 0 : 500 });
  }, [tilted]);

  // Chấm vị trí người dùng (chỉ ở trình duyệt, không gửi đi đâu)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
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
    if (!selectedRef.current) map.easeTo({ center: lngLat, zoom: Math.max(map.getZoom(), 15), duration: 800 });
  }, [userLocation]);

  function highlight(id: string | null) {
    markers.current.forEach((m, key) => {
      m.getElement().dataset.active = String(key === id);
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

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

/** Đưa toàn bộ quán đang hiển thị vào khung nhìn, chừa chỗ cho thanh tìm kiếm (trên) và thanh điều hướng (dưới) */
function fitToPlaces(map: Map, places: PlaceSummary[], animate: boolean) {
  if (places.length === 0) return;
  const bounds = new maplibregl.LngLatBounds();
  places.forEach((p) => bounds.extend([p.location.lng, p.location.lat]));
  map.fitBounds(bounds, {
    padding: { top: 230, bottom: 140, left: 48, right: 48 },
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
