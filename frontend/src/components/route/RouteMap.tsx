'use client';

import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type Marker } from 'maplibre-gl';
import type { Feature } from 'geojson';
import type { GeoPoint } from '@locavia/shared';
import type { Dish } from '@/components/map/dish-icons';
import { applyLocaviaTheme, getMapStyle } from '@/components/map/map-style';

const SRC = 'route';

/**
 * Bản đồ xem lộ trình: chấm vị trí người dùng, ghim quán (màu món), đường đi xanh có viền trắng.
 * Tự canh khung để thấy trọn đường, chừa chỗ cho thẻ trên (điểm đi/đến) và thẻ dưới (km, phút).
 */
export function RouteMap({ from, to, dish, geometry }: { from: GeoPoint | null; to: GeoPoint; dish: Dish; geometry: [number, number][] | null }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const readyRef = useRef(false);
  const fromMarker = useRef<Marker | null>(null);
  const latest = useRef({ from, geometry });
  latest.current = { from, geometry };

  useEffect(() => {
    if (!container.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: getMapStyle(),
      center: [to.lng, to.lat],
      zoom: 15,
      pitch: 30,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    // Ghim quán theo màu món
    const pin = document.createElement('div');
    pin.className = 'route-dest';
    pin.style.setProperty('--dish', dish.color);
    pin.style.setProperty('--dish-soft', dish.soft);
    pin.innerHTML = `<span class="route-dest__bubble">${dish.emoji}</span><span class="route-dest__stem"></span>`;
    const destMarker = new maplibregl.Marker({ element: pin, anchor: 'bottom' }).setLngLat([to.lng, to.lat]).addTo(map);

    map.on('load', () => {
      applyLocaviaTheme(map);
      const sky = getComputedStyle(document.documentElement).getPropertyValue('--color-sky').trim() || '#0284c7';
      map.addSource(SRC, { type: 'geojson', data: lineData(null) });
      map.addLayer({ id: 'route-casing', type: 'line', source: SRC, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 11 } });
      map.addLayer({ id: 'route-line', type: 'line', source: SRC, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': sky, 'line-width': 6 } });
      readyRef.current = true;
      draw();
    });

    return () => {
      destMarker.remove();
      fromMarker.current?.remove();
      fromMarker.current = null;
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to.lat, to.lng]);

  useEffect(() => {
    draw();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from?.lat, from?.lng, geometry]);

  function draw() {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const { from: f, geometry: g } = latest.current;

    if (f) {
      if (!fromMarker.current) {
        const el = document.createElement('div');
        el.className = 'user-marker';
        el.innerHTML = '<span class="user-marker__pulse"></span><span class="user-marker__dot"></span>';
        fromMarker.current = new maplibregl.Marker({ element: el }).setLngLat([f.lng, f.lat]).addTo(map);
      } else fromMarker.current.setLngLat([f.lng, f.lat]);
    }
    (map.getSource(SRC) as GeoJSONSource | undefined)?.setData(lineData(g));

    const pts: [number, number][] = g?.length ? g : f ? [[f.lng, f.lat], [to.lng, to.lat]] : [];
    if (pts.length >= 2) {
      const b = new maplibregl.LngLatBounds();
      pts.forEach((p) => b.extend(p));
      map.fitBounds(b, { padding: { top: 230, bottom: 250, left: 50, right: 50 }, maxZoom: 16.5, duration: 700, pitch: 30 });
    }
  }

  return (
    <div className="absolute inset-0">
      <div ref={container} className="locavia-map h-full w-full" />
    </div>
  );
}

function lineData(g: [number, number][] | null): Feature {
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: g ?? [] } };
}
