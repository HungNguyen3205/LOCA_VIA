'use client';

import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type Marker } from 'maplibre-gl';
import type { Feature, FeatureCollection } from 'geojson';
import type { GeoPoint, TravelMode } from '@locavia/shared';
import type { Dish } from '@/components/map/dish-icons';
import { applyLocaviaTheme, getMapStyle } from '@/components/map/map-style';

const SRC = 'nav-route';
const ZOOM: Record<TravelMode, number> = { motorbike: 17, car: 16.6, walk: 17.6 };

export interface NavMapView {
  /** Vị trí hiển thị (đã bám vào đường nếu đang đi đúng đường) */
  position: [number, number];
  /** Hướng đi (độ) – bản đồ xoay theo hướng này khi đang bám theo */
  bearing: number;
  done: [number, number][];
  rest: [number, number][];
}

/**
 * Bản đồ dẫn đường: xoay theo hướng đi, nghiêng 55°, mũi tên vị trí, đường đã đi chuyển màu xám.
 * Người dùng kéo bản đồ → ngừng bám theo (`onUserPan`), bấm "Về vị trí" để bám lại.
 */
export function NavMap({
  to,
  dish,
  mode,
  view,
  follow,
  onUserPan,
}: {
  to: GeoPoint;
  dish: Dish;
  mode: TravelMode;
  view: NavMapView | null;
  follow: boolean;
  onUserPan: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const readyRef = useRef(false);
  const puck = useRef<Marker | null>(null);
  const latest = useRef({ view, follow, onUserPan });
  latest.current = { view, follow, onUserPan };

  useEffect(() => {
    if (!container.current || mapRef.current) return;
    const start = latest.current.view?.position ?? [to.lng, to.lat];
    const map = new maplibregl.Map({
      container: container.current,
      style: getMapStyle(),
      center: start,
      zoom: ZOOM[mode],
      pitch: 55,
      bearing: latest.current.view?.bearing ?? 0,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    const pin = document.createElement('div');
    pin.className = 'route-dest';
    pin.style.setProperty('--dish', dish.color);
    pin.style.setProperty('--dish-soft', dish.soft);
    pin.innerHTML = `<span class="route-dest__bubble">${dish.emoji}</span><span class="route-dest__stem"></span>`;
    const destMarker = new maplibregl.Marker({ element: pin, anchor: 'bottom' }).setLngLat([to.lng, to.lat]).addTo(map);

    const el = document.createElement('div');
    el.className = 'nav-puck';
    el.innerHTML = '<span class="nav-puck__halo"></span><svg viewBox="0 0 24 24" class="nav-puck__arrow" aria-hidden="true"><path d="M12 2 4.5 20.5 12 16.5l7.5 4z"/></svg>';
    puck.current = new maplibregl.Marker({ element: el, rotationAlignment: 'map', pitchAlignment: 'map' }).setLngLat(start).addTo(map);

    // Chỉ thao tác của người dùng (có originalEvent) mới tắt chế độ bám theo
    const stopFollow = (e: { originalEvent?: unknown }) => {
      if (e.originalEvent) latest.current.onUserPan();
    };
    map.on('dragstart', stopFollow);
    map.on('rotatestart', stopFollow);

    map.on('load', () => {
      applyLocaviaTheme(map);
      const css = getComputedStyle(document.documentElement);
      const sky = css.getPropertyValue('--color-sky').trim() || '#0284c7';
      const muted = css.getPropertyValue('--color-muted').trim() || '#8a7f72';
      map.addSource(SRC, { type: 'geojson', data: lines(null) });
      const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
      map.addLayer({ id: 'nav-casing', type: 'line', source: SRC, layout, paint: { 'line-color': '#ffffff', 'line-width': 14 } });
      map.addLayer({ id: 'nav-done', type: 'line', source: SRC, layout, filter: ['==', ['get', 'part'], 'done'], paint: { 'line-color': muted, 'line-width': 8, 'line-opacity': 0.55 } });
      map.addLayer({ id: 'nav-rest', type: 'line', source: SRC, layout, filter: ['==', ['get', 'part'], 'rest'], paint: { 'line-color': sky, 'line-width': 8 } });
      readyRef.current = true;
      update(true);
    });

    return () => {
      destMarker.remove();
      puck.current?.remove();
      puck.current = null;
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to.lat, to.lng]);

  useEffect(() => {
    update(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, follow]);

  function update(instant: boolean) {
    const map = mapRef.current;
    const { view: v, follow: f } = latest.current;
    if (!map || !v) return;
    puck.current?.setLngLat(v.position).setRotation(v.bearing);
    if (readyRef.current) (map.getSource(SRC) as GeoJSONSource | undefined)?.setData(lines(v));
    if (f) {
      // Đặt vị trí ở phần dưới màn hình để thấy đường phía trước nhiều hơn
      const h = map.getContainer().clientHeight;
      map.easeTo({
        center: v.position,
        bearing: v.bearing,
        pitch: 55,
        zoom: ZOOM[mode],
        padding: { top: Math.round(h * 0.35), bottom: 120, left: 0, right: 0 },
        duration: instant ? 0 : 900,
        easing: (t) => t,
      });
    }
  }

  return (
    <div className="absolute inset-0">
      <div ref={container} className="locavia-map h-full w-full" />
    </div>
  );
}

function lines(v: NavMapView | null): FeatureCollection {
  const f = (part: string, coords: [number, number][]): Feature => ({ type: 'Feature', properties: { part }, geometry: { type: 'LineString', coordinates: coords } });
  return { type: 'FeatureCollection', features: v ? [f('done', v.done), f('rest', v.rest)] : [] };
}
