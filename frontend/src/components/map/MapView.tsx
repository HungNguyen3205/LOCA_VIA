'use client';

import dynamic from 'next/dynamic';
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type MapMouseEvent, type Marker } from 'maplibre-gl';
import { useTranslations } from 'next-intl';
import type { FeatureCollection, Point } from 'geojson';
import type { GeoPoint, PlaceSummary } from '@locavia/shared';
import { type Dish, comicDishArt, comicDishSrc, getDish, getStore, menuDish } from './dish-icons';
import { isDevNoodleShop, type MapPlace } from './map-menu';
import { ComicDishCard } from './ComicDishCard';
import { createLandmarks3DLayer } from './landmark-3d-layer';
import { placeModelLabels } from './landmark-labels';
import { createTapCombo, isHanBridgeHit } from './comic-3d';
import { findLandmarkFxByCallout, findLandmarkFxHit, type LandmarkFxSpot } from './comic-fx';
import {
  addPilotArt, APEC_PARK, buildComicLodItems, EXHIBITION_CENTER,
  NHU_NGUYET_CARTS, REGIONAL_BRIDGE_LABELS, TIEN_SON_BRIDGE, updatePilotSounds,
} from './comic-pilot';
import { addOverviewArt } from './comic-overview';
import { applyNightPalette, applyComicTheme, COMIC_LOD, getComicLodTier } from './comicTheme';
import { addUrbanBuildings } from './urban-buildings';
import { DEV_SHOP_SITE, architectureCallouts, architectureIds, architectureViews } from './architecture-sites';
import { isMapModel, LANDMARKS } from './landmarks';
import { applyLocaviaTheme, getMapStyle } from './map-style';
import { addThuanPhuocParks } from './thuan-phuoc-landscape';

const DA_NANG: [number, number] = [108.2208, 16.0614];
const SOURCE = 'places';

function cartView(narrow: boolean) {
  return {
    center: [NHU_NGUYET_CARTS.lng, NHU_NGUYET_CARTS.lat] as [number, number],
    zoom: narrow ? 18.6 : 20.3, bearing: -80, pitch: 60,
  };
}

/** Từ mức zoom này marker đổi sang icon cửa hàng isometric (màn "phóng gần") */
const NEAR_ZOOM = 16;

export interface MapViewHandle {
  /** Xoay bản đồ thêm deltaDeg độ so với góc hiện tại */
  rotateBy: (deltaDeg: number) => void;
  /** Đưa góc xoay bản đồ về hướng Bắc (0°) */
  resetNorth: () => void;
}

const RouteScreen = dynamic(() => import('../route/RouteScreen').then(m => m.RouteScreen), { ssr: false });

export interface MapTrip { place: MapPlace; dish: Dish; itemName?: string }

interface Props {
  trip: MapTrip | null;
  onDirections: (trip: MapTrip) => void;
  onExitRoute: () => void;
  comic: boolean;
  dark: boolean;
  places: MapPlace[];
  filterKey: string;
  selectedId: string | null;
  onDismiss: () => void;
  onLocate: () => void;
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
 * - Nền vector, nhà 2.5D và cột mốc GLB định vị theo bản đồ
 * - Hỗ trợ chế độ xoay 360° (kéo trực tiếp để quay/nghiêng hoặc tự quay quanh tâm)
 * - Mỗi quán là marker món ăn (DOM); phóng gần (zoom ≥ 16) đổi sang icon cửa hàng
 * - Comic hiện thẻ món đại diện khi thu nhỏ. Classic gom cụm theo số quán.
 * - Chấm vị trí người dùng khi họ bấm "Vị trí của tôi" (không bắt buộc – FR-06)
 */
export const MapView = forwardRef<MapViewHandle, Props>(function MapView(
  { comic, dark, places, filterKey, trip, onDirections, onExitRoute, selectedId, onSelect, onDismiss, onLocate, userLocation, locale, tilted, orbit360, autoSpin, onAutoSpinChange, onBearingChange, onMapError },
  ref,
) {
  const tMap = useTranslations('map');
  const tMapRef = useRef(tMap);
  tMapRef.current = tMap;
  const swingBubbleText = tMap('hanBridgeSwingBubble');
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const previewRef = useRef(false);
  const beforeSelection = useRef<{ center: maplibregl.LngLat; zoom: number; bearing: number } | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const markers = useRef(new globalThis.Map<string, Marker>());
  const userMarker = useRef<Marker | null>(null);
  const placesRef = useRef(places);
  const onSelectRef = useRef(onSelect);
  const selectedRef = useRef(selectedId);
  const routing = useRef(false);
  routing.current = !!trip;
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
    const params = new URLSearchParams(window.location.search);
    const scene = params.get('preview') ?? (params.get('place') === DEV_SHOP_SITE.id ? DEV_SHOP_SITE.id : null);
    const narrow = root.clientWidth < 600;
    const comicView = {
      center: [narrow ? 108.21704 : 108.21724, 16.09115] as [number, number],
      zoom: narrow ? 16.22 : 17.29, bearing: 5,
    };
    const views: Record<string, { center: [number, number]; zoom: number; bearing: number; pitch?: number }> = {
      ...architectureViews(narrow),
      'ba-na-hills': { center: [107.9917, 15.99555], zoom: narrow ? 14.56 : 16.0, bearing: -5, pitch: 48 },
      'ngu-hanh-son': { center: [108.25996, 16.00173], zoom: narrow ? 14.53 : 15.64, bearing: 9, pitch: 48 },
      'thuan-phuoc-bridge': { center: [108.22096, 16.09534], zoom: narrow ? 15.6 : 16.75, bearing: -22 },
      'thuan-phuoc-urban': comic ? comicView : { center: [108.21794, 16.08955], zoom: narrow ? 16.6 : 17.1, bearing: 14 },
      'thuan-phuoc-houses': { center: [108.21768, 16.08933], zoom: 18.05, bearing: TILT.bearing },
      'thuan-phuoc': { center: [108.21687, 16.09155], zoom: narrow ? 15.65 : 16, bearing: TILT.bearing },
      'ca-vien-chien': cartView(narrow),
      'nhu-nguyet': { center: [108.2191, 16.0884], zoom: narrow ? 14.9 : 15.5, bearing: 153 },
      'han-river': { center: [108.2302, 16.0722], zoom: narrow ? 14.7 : 15.4, bearing: 10 },
      'dragon-bridge': { center: [108.2266, 16.06115], zoom: narrow ? 15.2 : 16.0, bearing: -14 },
      'nga-ba-hue': { center: [108.178836, 16.062031], zoom: narrow ? 15.2 : 16.05, bearing: -28 },
      'cho-han': { center: [108.224245, 16.068279], zoom: narrow ? 18 : 18.9, bearing: -77, pitch: 62 },
      'cho-con': { center: [108.21448, 16.06804], zoom: narrow ? 17.3 : 18.25, bearing: 36, pitch: 62 },
      // Frame the statue below the filter bar, with the temple and stupa on either side.
      'linh-ung': { center: [108.27733, 16.10057], zoom: narrow ? 17.2 : 17.95, bearing: 22, pitch: 60 },
      'city-hall': { center: [108.2229106, 16.07699], zoom: narrow ? 15.7 : 16.3, bearing: -18 },
      apec: { center: [APEC_PARK.lng, APEC_PARK.lat], zoom: narrow ? 18.4 : 19.25, bearing: 32, pitch: 55 },
      // Frame the entrance arch and hall together from Cách Mạng Tháng Tám.
      'trien-lam': {
        center: [EXHIBITION_CENTER.lng - 0.00019, EXHIBITION_CENTER.lat + 0.00031],
        zoom: narrow ? 16.95 : 17.84, bearing: 138, pitch: 60,
      },
      'cau-hoa-xuan': { center: [108.2230469, 16.0243192], zoom: narrow ? 16.34 : 17.83, bearing: 49, pitch: 61 },
      'cau-nguyen-tri-phuong': { center: [108.2140395, 16.0152686], zoom: narrow ? 14.96 : 16.45, bearing: 64, pitch: 61 },
      'cau-cam-le': { center: [108.2068146, 16.0091424], zoom: narrow ? 15.89 : 17.38, bearing: 71, pitch: 61 },
      'cau-do': { center: [108.1910459, 15.9993519], zoom: narrow ? 16.65 : 18.14, bearing: 82, pitch: 61 },
      'cau-nam-o': { center: [108.122666, 16.121548], zoom: narrow ? 16.12 : 17.61, bearing: 62, pitch: 61 },
      'cau-khue-dong': { center: [108.2293825, 16.0013264], zoom: narrow ? 15.7 : 17.19, bearing: 34, pitch: 61 },
      'cau-trung-luong': { center: [108.2351655, 16.0151304], zoom: narrow ? 16.52 : 18.01, bearing: 44, pitch: 61 },
      'cau-hoa-phuoc': { center: [108.2171061, 15.9690138], zoom: narrow ? 15.81 : 17.3, bearing: -17, pitch: 61 },
      'cau-vang': { center: [107.9964184, 15.9950878], zoom: narrow ? 17.47 : 18.96, bearing: 54, pitch: 61 },
      'cau-cu-de': { center: [108.0293268, 16.1370286], zoom: narrow ? 17.55 : 19.04, bearing: -78, pitch: 61 },
      'cau-dao-xanh': { center: [108.2261931, 16.0485414], zoom: narrow ? 18.01 : 19.5, bearing: 64, pitch: 61 },
      'cau-mikazuki': { center: [108.1465438, 16.0946295], zoom: narrow ? 17.28 : 18.77, bearing: -38, pitch: 61 },
      'cau-vuot-hoa-cam': { center: [108.1928778, 16.0142003], zoom: narrow ? 16.68 : 18.17, bearing: 7, pitch: 61 },
      'cau-dong-no': { center: [108.243229, 16.0149076], zoom: narrow ? 17.42 : 18.91, bearing: -46, pitch: 61 },
      'cau-co-co': { center: [108.265941, 15.9834959], zoom: narrow ? 17.79 : 19.28, bearing: -16, pitch: 61 },
      'cau-bo-quan': { center: [108.2470977, 16.0125251], zoom: narrow ? 17.12 : 18.61, bearing: -20, pitch: 61 },
      'cau-qua-giang': { center: [108.208846, 15.9722166], zoom: narrow ? 17.39 : 18.88, bearing: 84, pitch: 61 },
      'cau-vuot-2-9': { center: [108.2223226, 16.0495116], zoom: narrow ? 15.71 : 17.2, bearing: 91, pitch: 61 },
      'cau-tien-son': {
        center: [TIEN_SON_BRIDGE.lng, TIEN_SON_BRIDGE.lat],
        zoom: narrow ? 15.45 : 17, bearing: -29, pitch: 61,
      },
      'tien-son': { center: [108.2265612, 16.0367742], zoom: narrow ? 16 : 16.5, bearing: -12 },
      'nguyen-van-troi': { center: [108.2291164, 16.05107585], zoom: narrow ? 15 : 16, bearing: -12 },
      'skyline': { center: [108.2242, 16.0732], zoom: narrow ? 15.0 : 15.7, bearing: -18 },
    };
    const preview = scene && Object.hasOwn(views, scene) ? views[scene] : undefined;
    previewRef.current = Boolean(preview) || (comic && scene === 'mi-quang');
    let map: Map;
    try {
      map = new maplibregl.Map({
        container: root,
        style: getMapStyle(),
        center: preview?.center ?? DA_NANG,
        zoom: preview?.zoom ?? 13.4,
        ...(tiltedRef.current ? TILT : FLAT),
        ...(preview && tiltedRef.current ? { pitch: preview.pitch ?? 50, bearing: preview.bearing } : {}),
        maxPitch: MAX_PITCH,
        attributionControl: { compact: true },
        pixelRatio: Math.min(window.devicePixelRatio, 1.5),
        canvasContextAttributes: { antialias: !comic },
      });
    } catch {
      // Trình duyệt không hỗ trợ WebGL
      onMapErrorRef.current();
      return;
    }
    delete root.dataset.lite;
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
      applyLocaviaTheme(map, comic);
      addThuanPhuocParks(map, comic);
      if (comic) {
        applyComicTheme(map);
        addOverviewArt(map, locale, COMIC_LOD.detailMinZoom);
        addPilotArt(map, placesRef.current, architectureCallouts);
      }
      addUrbanBuildings(map, comic);
      map.addSource(SOURCE, { type: 'geojson', data: toGeoJSON(placesRef.current), cluster: true, clusterRadius: 56, clusterMaxZoom: 14 });
      // Lớp vô hình chỉ để MapLibre tính cụm; marker thật là DOM
      map.addLayer({ id: 'places-hit', type: 'circle', source: SOURCE, paint: { 'circle-opacity': 0, 'circle-radius': 1 } });
      setMapReady(true);
      syncMarkers();
      updateZoomState();
      syncBearing();
      if (!previewRef.current) fitToPlaces(map, placesRef.current, false, comic);
    });
    if (comic) {
      map.once('load', () => root.querySelector<HTMLButtonElement>(
        '.maplibregl-compact-show .maplibregl-ctrl-attrib-button',
      )?.click());
    }
    map.on('zoom', updateZoomState);
    map.on('rotate', syncBearing);
    map.on('moveend', syncMarkers);
    // Keep a new viewpoint chosen by the user while the card is open.
    map.on('movestart', event => {
      if (!routing.current && event.originalEvent) beforeSelection.current = null;
    });
    map.on('sourcedata', (e) => {
      if (e.sourceId === SOURCE && e.isSourceLoaded) syncMarkers();
    });

    /** Cột mốc to/nhỏ theo zoom; phân tầng LOD 3 ngưỡng (< 14, 14–15.5, >= 15.5) và bật chế độ "phóng gần" */
    let lastLodTier: string | null = null;
    function updateZoomState() {
      const z = map.getZoom();
      // Cột mốc không phóng quá 1.15 lần để không che đường / quán khi phóng gần
      const scale = Math.min(1.15, Math.max(0.45, 2 ** ((z - 14) * 0.6)));
      root.style.setProperty('--map-scale', scale.toFixed(3));
      root.dataset.labels = String(z >= 13.5);
      root.dataset.far = String(z < 12);
      root.dataset.near = String(z >= NEAR_ZOOM);
      const tier = getComicLodTier(z);
      root.dataset.lod = tier;
      if (comic && tier !== lastLodTier) {
        lastLodTier = tier;
        syncMarkers();
      }
    }

    /** Đặt thẻ món theo khoảng trống trên màn hình hoặc cụm MapLibre (Classic). */
    function syncMarkers() {
      if (routing.current || !map.getSource(SOURCE)) return;
      const seen = new Set<string>();
      if (comic) {
        const items = buildComicLodItems(placesRef.current, map.getZoom(), point => map.project(point), {
          width: root.clientWidth,
          height: root.clientHeight,
        });
        for (const place of items) {
          seen.add(place.id);
          if (markers.current.has(place.id)) continue;
          const marker = new maplibregl.Marker({ element: placeElement(place.id), anchor: 'bottom' })
            .setLngLat(place.location)
            .addTo(map);
          markers.current.set(place.id, marker);
        }
      } else {
        for (const f of map.querySourceFeatures(SOURCE)) {
          const coords = (f.geometry as Point).coordinates as [number, number];
          const props = f.properties as Record<string, unknown>;
          const id = props.cluster ? `c-${props.cluster_id}` : String(props.id);
          if (seen.has(id)) continue;
          seen.add(id);
          if (markers.current.has(id)) continue;

          const count = Number(props.point_count);
          const el = props.cluster
            ? clusterElement(count, String(count), () => zoomToCluster(Number(props.cluster_id), coords))
            : placeElement(String(props.id));
          const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(coords).addTo(map);
          markers.current.set(id, marker);
        }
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
      const dish = menuDish(getDish(key), place?.matchedItem);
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
      if (comic && place) {
        el.classList.add('pilot-sticker');
        if (place.pendingPreview) {
          el.dataset.pending = 'true';
          el.setAttribute('aria-label', place.name + ' · ' + tMapRef.current('pendingPlace'));
        }
        const art = comicDishArt(dish);
        if (art) el.dataset.art = dish.key;
        if (isDevNoodleShop(place)) el.dataset.shop = DEV_SHOP_SITE.id;
        el.innerHTML = `<span class="dish-marker__inner"><span class="dish-marker__bubble">${sprite(
          comicDishSrc(dish), dish.emoji, 'dish-marker__emoji',
        )}</span></span>`;
        const label = document.createElement('span');
        label.className = 'dish-marker__name';
        label.textContent = place.matchedItem ?? (dish.key === 'default' ? place.signatureDish ?? place.name : dish[locale]);
        el.title = [place.name, label.textContent, place.pendingPreview && tMapRef.current('pendingPlace')].filter(Boolean).join(' · ');
        el.querySelector('.dish-marker__inner')!.append(label);
        el.setAttribute('aria-expanded', 'false');
      }
      bindSpriteFallbacks(el);
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!place) return;
        if (comic && !selectedRef.current) {
          beforeSelection.current = { center: map.getCenter(), zoom: map.getZoom(), bearing: map.getBearing() };
        }
        onSelectRef.current(place);
      });
      return el;
    }

    function clusterElement(count: number, label: string, onClick: () => void) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'cluster-marker';
      if (count >= 10) el.dataset.size = 'lg';
      el.innerHTML = `<span class="cluster-marker__inner">${escapeHtml(label)}</span>`;
      el.setAttribute('aria-label', label);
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
  }, [locale, comic]);

  // Khoá nhận diện thay đổi cột mốc / file .glb mới (tự nạp lại live khi watcher cập nhật landmarks-synced.json)
  const landmarksKey = LANDMARKS.map((lm) => `${lm.id}:${lm.lat}:${lm.lng}:${lm.model3d?.url ?? ''}:${lm.model3d?.rotationDeg ?? ''}`).join('|');

  useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;

    const active3DLandmarks = LANDMARKS.filter(isMapModel);
    const landmarkMarkers: Marker[] = [];
    const landmarkEls = new globalThis.Map<string, HTMLElement>();
    // Keep label and interaction anchors even for models without a fallback sprite.
    for (const lm of active3DLandmarks) {
      // These sites already have symbol labels and no DOM interactions in Comic.
      if (comic && architectureIds.has(lm.id)) continue;
      const el = document.createElement('div');
      el.className = 'landmark-marker';
      el.dataset.landmarkId = lm.id;
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--lm-size', `${lm.size}px`);
      const swingBubble = lm.id === 'cau-song-han'
        ? `<span class="han-bridge-bubble" role="status" aria-live="polite">${escapeHtml(swingBubbleText)}</span>`
        : '';
      const fallback = lm.image
        ? `<span class="landmark__sprite">${sprite(lm.image, lm.emoji, 'landmark__emoji')}</span>`
        : '';
      el.innerHTML =
        `${swingBubble}<div class="landmark__inner">${fallback}` +
        `<span class="landmark__label">${escapeHtml(lm[locale])}</span></div>`;
      bindSpriteFallbacks(el);
      landmarkEls.set(lm.id, el);
      landmarkMarkers.push(new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([lm.lng, lm.lat]).addTo(map));
    }

    const labels = placeModelLabels(map, active3DLandmarks, landmarkEls, comic ? REGIONAL_BRIDGE_LABELS : undefined);
    const landmarks3D = createLandmarks3DLayer([...active3DLandmarks, NHU_NGUYET_CARTS], (id) => {
      const el = landmarkEls.get(id);
      if (!el) return;
      el.setAttribute('data-has-3d', 'true');
      labels.show(id);
    }, comic, labels.setRegionalDecks);
    if (landmarks3D) {
      if (map.getLayer(landmarks3D.id)) map.removeLayer(landmarks3D.id);
      const callouts = 'comic-landmark-callouts';
      map.addLayer(landmarks3D, map.getLayer(callouts) ? callouts : undefined);
    }

    // Easter Egg 1: bấm liên tiếp 5 lần vào Cầu Sông Hàn → xoay nhịp giữa 90° kèm bong bóng truyện tranh, tự đóng sau 4 giây.
    // Chạm vào công trình hoặc thẻ nổi (Cầu Rồng, Trái Bắp, Chợ Hàn, Mỹ Khê...)
    // → bật hiệu ứng sprite truyện tranh 2D + khung nổ Comic trong 2 giây (CSS/SVG thuần, 0 particle 3D).
    const fxMarkers = new globalThis.Map<string, { marker: Marker; el: HTMLElement; timer?: number }>();
    const swingCombo = createTapCombo(5, 1500);
    let swingCloseTimer: number | undefined;
    const hanEl = landmarkEls.get('cau-song-han');

    function triggerHanBridgeTap() {
      if (!landmarks3D || !swingCombo.tap()) return;
      if (swingCloseTimer !== undefined) window.clearTimeout(swingCloseTimer);
      landmarks3D.triggerHanBridgeSwing(true);
      if (hanEl) hanEl.dataset.swinging = 'true';
      swingCloseTimer = window.setTimeout(() => {
        landmarks3D.triggerHanBridgeSwing(false);
        if (hanEl) delete hanEl.dataset.swinging;
        swingCloseTimer = undefined;
      }, 4000);
    }

    function triggerLandmarkFx(spot: LandmarkFxSpot) {
      let entry = fxMarkers.get(spot.id);
      if (!entry) {
        const el = document.createElement('div');
        el.className = spot.motion === 'flame' ? 'landmark-fx dragon-head-fx' : 'landmark-fx';
        el.dataset.motion = spot.motion;
        if (spot.atlas) {
          el.style.setProperty('--fx-col', String(spot.atlas[0]));
          el.style.setProperty('--fx-row', String(spot.atlas[1]));
        }
        const caption = tMapRef.current(`fx.${spot.messageKey}`);
        const spriteClass = spot.motion === 'flame' ? 'dragon-fire-plume' : 'landmark-fx__sprite';
        const burstClass = spot.motion === 'flame' ? 'dragon-fire-burst' : 'landmark-fx__burst';
        el.innerHTML =
          `<span class="${spriteClass}" aria-hidden="true"></span>` +
          `<span class="${burstClass}" role="status" aria-live="polite">${escapeHtml(caption)}</span>`;
        const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat([spot.lng, spot.lat])
          .addTo(map!);
        entry = { marker, el };
        fxMarkers.set(spot.id, entry);
      }
      if (entry.timer !== undefined) window.clearTimeout(entry.timer);
      // Reset data-firing + force reflow để bấm liên tiếp vẫn chạy lại hiệu ứng mượt mà
      delete entry.el.dataset.firing;
      void entry.el.offsetWidth;
      entry.el.dataset.firing = 'true';
      entry.timer = window.setTimeout(() => {
        delete entry!.el.dataset.firing;
        entry!.timer = undefined;
      }, spot.durationMs);
    }

    function resolveInteractiveHit(e: MapMouseEvent) {
      if (routing.current) return null;
      if (comic && !selectedRef.current && map!.getZoom() >= (DEV_SHOP_SITE.model3d.minZoom ?? 16.5)) {
        const [west, south, east, north] = DEV_SHOP_SITE.extent;
        const { lng, lat } = e.lngLat;
        if (lng >= west && lng <= east && lat >= south && lat <= north) {
          const place = placesRef.current.find(isDevNoodleShop);
          if (place) return { kind: 'shop' as const, place };
        }
      }
      const calloutHits = map!.getLayer('comic-landmark-callouts')
        ? map!.queryRenderedFeatures(e.point, { layers: ['comic-landmark-callouts'] })
        : [];
      const calloutId = typeof calloutHits[0]?.properties?.icon === 'string'
        ? calloutHits[0].properties.icon
        : undefined;
      if (calloutId === 'callout-cau-song-han') return { kind: 'han-bridge' as const };
      const fx = (calloutId ? findLandmarkFxByCallout(calloutId) : null)
        ?? findLandmarkFxHit(e.lngLat, map!.getZoom());
      if (fx) return { kind: 'fx' as const, spot: fx };
      if (isHanBridgeHit(e.lngLat, map!.getZoom())) return { kind: 'han-bridge' as const };
      return null;
    }

    function onMapClickForLandmarks(e: MapMouseEvent) {
      const hit = resolveInteractiveHit(e);
      if (!hit) return;
      if (hit.kind === 'shop') {
        beforeSelection.current = { center: map!.getCenter(), zoom: map!.getZoom(), bearing: map!.getBearing() };
        onSelectRef.current(hit.place);
      } else if (hit.kind === 'han-bridge') triggerHanBridgeTap();
      else triggerLandmarkFx(hit.spot);
    }
    function onMapDblClickForLandmarks(e: MapMouseEvent) {
      if (resolveInteractiveHit(e)) e.preventDefault();
    }
    map.on('click', onMapClickForLandmarks);
    map.on('dblclick', onMapDblClickForLandmarks);
    hanEl?.addEventListener('click', triggerHanBridgeTap);

    return () => {
      if (swingCloseTimer !== undefined) window.clearTimeout(swingCloseTimer);
      fxMarkers.forEach((entry) => {
        if (entry.timer !== undefined) window.clearTimeout(entry.timer);
        entry.marker.remove();
      });
      fxMarkers.clear();
      map.off('click', onMapClickForLandmarks);
      map.off('dblclick', onMapDblClickForLandmarks);
      hanEl?.removeEventListener('click', triggerHanBridgeTap);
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
  }, [mapReady, locale, landmarksKey, comic, swingBubbleText]);

  const fittedFilter = useRef(filterKey);
  // Cập nhật dữ liệu khi danh sách quán (sau tìm kiếm / lọc) thay đổi
  useEffect(() => {
    const map = mapRef.current;
    const src = map?.getSource(SOURCE) as GeoJSONSource | undefined;
    if (!map || !src) return;
    markers.current.forEach((m) => m.remove());
    markers.current.clear();
    src.setData(toGeoJSON(places));
    if (comic) updatePilotSounds(map, places);
    // A background refresh must not pull the user away from the area they are exploring.
    const shouldFit = fittedFilter.current !== filterKey;
    fittedFilter.current = filterKey;
    if (shouldFit && !routing.current && !previewRef.current && !(comic && selectedRef.current)) fitToPlaces(map, places, true, comic);
  }, [places, filterKey]);

  // Only change paint properties, retaining the active camera, GLBs and route.
  useEffect(() => {
    const map = mapRef.current;
    if (mapReady && dark && map) return applyNightPalette(map);
  }, [dark, mapReady]);

  // Đánh dấu quán đang chọn + bay tới
  useEffect(() => {
    highlight(selectedId);
    const map = mapRef.current;
    const place = places.find((p) => p.id === selectedId);
    if (map && place && !comic) {
      map.easeTo({
        center: [place.location.lng, place.location.lat],
        zoom: Math.max(map.getZoom(), NEAR_ZOOM),
        // Đặt quán vào khoảng trống giữa thanh chip (trên) và thẻ quán (dưới)
        padding: { top: 210, bottom: 380, left: 0, right: 0 },
        duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700,
      });
    }
  }, [selectedId, places, comic]);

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
      const element = m.getElement();
      element.dataset.active = String(key === id);
      if (comic) element.setAttribute('aria-expanded', String(key === id));
    });
  }

  const [returnItem, setReturnItem] = useState<{ placeId: string; name: string }>();
  function closeDishCard() {
    setReturnItem(undefined);
    const previous = beforeSelection.current;
    beforeSelection.current = null;
    onDismiss();
    if (previous) {
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      mapRef.current?.easeTo({ ...previous, duration: reduced ? 0 : 450 });
    }
  }

  const cardPlace = comic && mapReady && places.find(place => place.id === selectedId);
  // Khung ngoài định vị; MapLibre gán `position: relative` cho div bên trong nên div đó chỉ dùng h-full/w-full
  return (
    <div className="absolute inset-0">
      <div ref={container} className="locavia-map h-full w-full" />
      {trip && mapRef.current && (
        <RouteScreen embedded={{ ...trip, map: mapRef.current, onExit: onExitRoute }} />
      )}
      {!trip && cardPlace && mapRef.current && (
        <ComicDishCard key={cardPlace.id} map={mapRef.current} place={cardPlace} locale={locale}
          initialItem={returnItem?.placeId === cardPlace.id ? returnItem.name : undefined}
          onDirections={(dish, itemName) => {
            setReturnItem(itemName ? { placeId: cardPlace.id, name: itemName } : undefined);
            onDirections({ place: cardPlace, dish, itemName });
          }}
          onClose={closeDishCard} userLocation={userLocation} onLocate={onLocate} />
      )}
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
function fitToPlaces(map: Map, places: PlaceSummary[], animate: boolean, comic: boolean) {
  if (places.length === 0) return;
  const bounds = new maplibregl.LngLatBounds();
  places.forEach((p) => bounds.extend([p.location.lng, p.location.lat]));
  map.fitBounds(bounds, {
    padding: comic
      ? { top: Math.min(220, map.getContainer().clientHeight * 0.35), bottom: 112, left: 48, right: 56 }
      : { top: 230, bottom: 140, left: 48, right: 48 },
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
