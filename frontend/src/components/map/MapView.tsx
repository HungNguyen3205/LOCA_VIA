'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type Marker } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { getDish, getStore } from './dish-icons';
import { createLandmarks3DLayer } from './landmark-3d-layer';
import { placeModelLabels } from './landmark-labels';
import { addUrbanBuildings } from './urban-buildings';
import { LANDMARKS } from './landmarks';
import { applyLocaviaTheme, getMapStyle } from './map-style';
import { addThuanPhuocParks, THUAN_PHUOC_SCENE } from './thuan-phuoc-landscape';

const DA_NANG: [number, number] = [108.2208, 16.0614];
const SOURCE = 'places';
/** Từ mức zoom này marker đổi sang icon cửa hàng isometric (màn "phóng gần") */
const NEAR_ZOOM = 16;

export interface MapViewHandle {
  /** Xoay bản đồ thêm deltaDeg độ so với góc hiện tại */
  rotateBy: (deltaDeg: number) => void;
  /** Đưa góc xoay bản đồ về hướng Bắc (0°) */
  resetNorth: () => void;
}

interface Props {
  places: PlaceSummary[];
  selectedId: string | null;
  onSelect: (place: PlaceSummary) => void;
  userLocation: GeoPoint | null;
  locale: 'vi' | 'en';
  /** true = nghiêng 2.5D (mặc định), false = nhìn thẳng từ trên xuống */
  tilted: boolean;
  /** true = chế độ xoay 360° (kéo chuột trái / 1 ngón để xoay 360° và chỉnh góc nghiêng) */
  orbit360: boolean;
  /** true = tự động quay chậm 360° quanh tâm bản đồ (chỉ chạy khi orbit360 = true) */
  autoSpin: boolean;
  onAutoSpinChange?: (spinning: boolean) => void;
  onBearingChange?: (bearingDeg: number) => void;
  /** Không tạo được bản đồ (máy không hỗ trợ WebGL) hoặc không tải được nền bản đồ */
  onMapError: () => void;
}

const TILT = { pitch: 40, bearing: -12 };
const FLAT = { pitch: 0, bearing: 0 };
const MAX_PITCH = 68;
const ORBIT_PITCH = 52;
const AUTO_SPIN_DEG_PER_SEC = 18;

/**
 * Bản đồ map-first:
 * - Nền pastel nghiêng 40°, KHÔNG có nhà tự động; cột mốc isometric (landmarks.ts) đặt cố định
 * - Hỗ trợ chế độ xoay 360° (kéo trực tiếp để quay/nghiêng hoặc tự quay quanh tâm)
 * - Mỗi quán là marker món ăn (DOM); phóng gần (zoom ≥ 16) đổi sang icon cửa hàng
 * - Thu nhỏ thì gom cụm; bấm cụm để phóng to
 * - Chấm vị trí người dùng khi họ bấm "Vị trí của tôi" (không bắt buộc – FR-06)
 */
export const MapView = forwardRef<MapViewHandle, Props>(function MapView(
  { places, selectedId, onSelect, userLocation, locale, tilted, orbit360, autoSpin, onAutoSpinChange, onBearingChange, onMapError },
  ref,
) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const previewRef = useRef(false);
  const [mapReady, setMapReady] = useState(false);
  const markers = useRef(new globalThis.Map<string, Marker>());
  const userMarker = useRef<Marker | null>(null);
  const placesRef = useRef(places);
  const onSelectRef = useRef(onSelect);
  const selectedRef = useRef(selectedId);
  const tiltedRef = useRef(tilted);
  const orbit360Ref = useRef(orbit360);
  const autoSpinRef = useRef(autoSpin);
  const onAutoSpinChangeRef = useRef(onAutoSpinChange);
  const onBearingChangeRef = useRef(onBearingChange);
  const onMapErrorRef = useRef(onMapError);
  const tiltMountedRef = useRef(false);
  onMapErrorRef.current = onMapError;
  placesRef.current = places;
  onSelectRef.current = onSelect;
  selectedRef.current = selectedId;
  orbit360Ref.current = orbit360;
  autoSpinRef.current = autoSpin;
  onAutoSpinChangeRef.current = onAutoSpinChange;
  onBearingChangeRef.current = onBearingChange;

  useImperativeHandle(ref, () => ({
    rotateBy(deltaDeg: number) {
      const map = mapRef.current;
      if (!map) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      map.easeTo({ bearing: map.getBearing() + deltaDeg, duration: reduce ? 0 : 350 });
    },
    resetNorth() {
      const map = mapRef.current;
      if (!map) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      map.easeTo({ bearing: 0, duration: reduce ? 0 : 400 });
    },
  }), []);

  // Khởi tạo bản đồ một lần
  useEffect(() => {
    if (!container.current || mapRef.current) return;
    const root = container.current;
    const scene = new URLSearchParams(window.location.search).get('preview');
    const narrow = root.clientWidth < 600;
    const views: Record<string, { center: [number, number]; zoom: number; bearing: number }> = {
      'thuan-phuoc-urban': { center: [108.21794, 16.08955], zoom: narrow ? 16.6 : 17.1, bearing: 14 },
      'thuan-phuoc-houses': { center: [108.21768, 16.08933], zoom: 18.05, bearing: TILT.bearing },
      'thuan-phuoc': { center: [108.21687, 16.09155], zoom: narrow ? 15.65 : 16, bearing: TILT.bearing },
      'nhu-nguyet': { center: [108.2191, 16.0884], zoom: narrow ? 14.9 : 15.5, bearing: 153 },
    };
    const preview = scene && Object.hasOwn(views, scene) ? views[scene] : undefined;
    previewRef.current = Boolean(preview);
    let map: Map;
    try {
      map = new maplibregl.Map({
        container: root,
        style: getMapStyle(),
        center: preview?.center ?? DA_NANG,
        zoom: preview?.zoom ?? 13.4,
        ...(tiltedRef.current ? TILT : FLAT),
        ...(preview && tiltedRef.current ? { pitch: 50, bearing: preview.bearing } : {}),
        maxPitch: MAX_PITCH,
        attributionControl: { compact: true },
        pixelRatio: Math.min(window.devicePixelRatio, 1.5),
        canvasContextAttributes: { antialias: true },
      });
    } catch {
      // Trình duyệt không hỗ trợ WebGL
      onMapErrorRef.current();
      return;
    }
    mapRef.current = map;
    // Nền bản đồ không tải được (mất mạng, máy chủ tile lỗi) trong 15 s đầu → báo lỗi
    let loaded = false;
    const failTimer = window.setTimeout(() => !loaded && onMapErrorRef.current(), 15_000);
    map.on('error', (e) => {
      if (!loaded && !(e as { sourceId?: string }).sourceId) onMapErrorRef.current();
    });

    let lastReportedBearing = -1;
    function syncBearing() {
      const deg = ((Math.round(map.getBearing()) % 360) + 360) % 360;
      if (deg === lastReportedBearing) return;
      lastReportedBearing = deg;
      onBearingChangeRef.current?.(deg);
    }

    map.on('load', () => {
      loaded = true;
      window.clearTimeout(failTimer);
      applyLocaviaTheme(map);
      addThuanPhuocParks(map);
      addUrbanBuildings(map);
      map.addSource(SOURCE, { type: 'geojson', data: toGeoJSON(placesRef.current), cluster: true, clusterRadius: 56, clusterMaxZoom: 14 });
      // Lớp vô hình chỉ để MapLibre tính cụm; marker thật là DOM
      map.addLayer({ id: 'places-hit', type: 'circle', source: SOURCE, paint: { 'circle-opacity': 0, 'circle-radius': 1 } });
      setMapReady(true);
      syncMarkers();
      updateZoomState();
      syncBearing();
      if (!preview) fitToPlaces(map, placesRef.current, false);
    });
    map.on('zoom', updateZoomState);
    map.on('rotate', syncBearing);
    map.on('moveend', syncMarkers);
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
      current.forEach((m) => m.remove());
      current.clear();
      userMarker.current?.remove();
      userMarker.current = null;
      setMapReady(false);
      map.remove();
      mapRef.current = null;
    };
  }, [locale]);

  // Khoá nhận diện thay đổi cột mốc / file .glb mới (tự nạp lại live khi watcher cập nhật landmarks-synced.json)
  const landmarksKey = LANDMARKS.map((lm) => `${lm.id}:${lm.lat}:${lm.lng}:${lm.model3d?.url ?? ''}:${lm.model3d?.rotationDeg ?? ''}`).join('|');

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    const landmarkMarkers: Marker[] = [];
    const landmarkEls = new globalThis.Map<string, HTMLElement>();
    for (const lm of LANDMARKS) {
      const el = document.createElement('div');
      el.className = 'landmark-marker';
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--lm-size', `${lm.size}px`);
      el.innerHTML =
        `<div class="landmark__inner"><span class="landmark__sprite">${sprite(lm.image, lm.emoji, 'landmark__emoji')}</span>` +
        `<span class="landmark__label">${escapeHtml(lm[locale])}</span></div>`;
      bindSpriteFallbacks(el);
      landmarkEls.set(lm.id, el);
      landmarkMarkers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lm.lng, lm.lat]).addTo(map));
    }

    const labels = placeModelLabels(map, LANDMARKS, landmarkEls);
    const landmarks3D = createLandmarks3DLayer([...LANDMARKS, THUAN_PHUOC_SCENE], (id) => {
      const el = landmarkEls.get(id);
      if (!el) return;
      el.setAttribute('data-has-3d', 'true');
      labels.show(id);
    });
    if (landmarks3D) {
      if (map.getLayer(landmarks3D.id)) map.removeLayer(landmarks3D.id);
      map.addLayer(landmarks3D);
    }

    return () => {
      landmarkMarkers.forEach((m) => m.remove());
      try {
        labels.dispose();
        if (mapRef.current === map && landmarks3D && map.getStyle() && map.getLayer(landmarks3D.id)) {
          map.removeLayer(landmarks3D.id);
        }
      } catch {
        // bản đồ đã bị huỷ trước đó (đổi locale / unmount)
      }
    };
  }, [mapReady, locale, landmarksKey]);

  // Cập nhật dữ liệu khi danh sách quán (sau tìm kiếm / lọc) thay đổi
  useEffect(() => {
    const map = mapRef.current;
    const src = map?.getSource(SOURCE) as GeoJSONSource | undefined;
    if (!map || !src) return;
    markers.current.forEach((m) => m.remove());
    markers.current.clear();
    src.setData(toGeoJSON(places));
    if (!previewRef.current) fitToPlaces(map, places, true);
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

  // Chuyển góc nhìn nghiêng ↔ phẳng, giữ nguyên tâm + mức zoom
  useEffect(() => {
    tiltedRef.current = tilted;
    const map = mapRef.current;
    if (!tiltMountedRef.current) {
      tiltMountedRef.current = true;
      return;
    }
    if (!map) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = tilted
      ? orbit360Ref.current
        ? { pitch: Math.max(map.getPitch(), ORBIT_PITCH), bearing: map.getBearing() }
        : TILT
      : FLAT;
    map.easeTo({ ...target, center: map.getCenter(), zoom: map.getZoom(), duration: reduce ? 0 : 500 });
  }, [tilted]);

  // Chế độ xoay 360°: tạm tắt kéo-di-chuyển (dragPan) để kéo chuột trái / 1 ngón xoay 360° & chỉnh góc nghiêng trực tiếp
  useEffect(() => {
    const map = mapRef.current;
    const root = container.current;
    if (root) root.dataset.orbit = String(orbit360);
    if (!map) return;
    if (!orbit360) {
      map.dragPan.enable();
      return;
    }

    map.dragPan.disable();
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (map.getPitch() < 35) {
      map.easeTo({ pitch: ORBIT_PITCH, duration: reduce ? 0 : 450 });
    }

    const canvas = map.getCanvas();
    const activePointers = new Set<number>();
    let draggingId: number | null = null;
    let lastX = 0;
    let lastY = 0;

    function onPointerDown(e: PointerEvent) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      activePointers.add(e.pointerId);
      if (activePointers.size === 1) {
        draggingId = e.pointerId;
        lastX = e.clientX;
        lastY = e.clientY;
        canvas.dataset.orbitDragging = 'true';
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // bỏ qua nếu trình duyệt không hỗ trợ capture cho pointer này
        }
      } else {
        // 2 ngón → nhường lại cho thao tác pinch zoom tự nhiên của MapLibre
        draggingId = null;
        delete canvas.dataset.orbitDragging;
      }
    }

    function onPointerMove(e: PointerEvent) {
      if (draggingId !== e.pointerId || activePointers.size !== 1) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (dx === 0 && dy === 0) return;
      if (autoSpinRef.current) onAutoSpinChangeRef.current?.(false);
      map!.jumpTo({
        bearing: map!.getBearing() - dx * 0.45,
        pitch: Math.max(0, Math.min(MAX_PITCH, map!.getPitch() - dy * 0.25)),
      });
    }

    function onPointerEnd(e: PointerEvent) {
      activePointers.delete(e.pointerId);
      if (draggingId === e.pointerId) {
        draggingId = null;
        delete canvas.dataset.orbitDragging;
        try {
          if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
        } catch {
          // bỏ qua
        }
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerEnd);
    canvas.addEventListener('pointercancel', onPointerEnd);

    return () => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerEnd);
      canvas.removeEventListener('pointercancel', onPointerEnd);
      delete canvas.dataset.orbitDragging;
      map.dragPan.enable();
    };
  }, [orbit360, locale]);

  // Tự động xoay chậm 360° quanh tâm bản đồ khi người dùng bấm Phát trong chế độ 360°
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !orbit360 || !autoSpin) return;
    let rafId = 0;
    let lastTime = performance.now();
    const step = (now: number) => {
      const dt = Math.min(50, Math.max(0, now - lastTime));
      lastTime = now;
      map.jumpTo({ bearing: map.getBearing() + (AUTO_SPIN_DEG_PER_SEC * dt) / 1000 });
      rafId = window.requestAnimationFrame(step);
    };
    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [orbit360, autoSpin, locale]);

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
      <div ref={container} className="locavia-map h-full w-full" />
    </div>
  );
});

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
