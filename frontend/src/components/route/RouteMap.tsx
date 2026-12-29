'use client';

import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type Marker } from 'maplibre-gl';
import type { Feature } from 'geojson';
import type { GeoPoint } from '@locavia/shared';
import type { Dish } from '@/components/map/dish-icons';
import { applyLocaviaTheme, getMapStyle } from '@/components/map/map-style';

import { destinationMarker, removeJourneyLayers } from './route-visuals';

const SRC = 'route';

/**
 * Bản đồ xem lộ trình: chấm vị trí người dùng, ghim quán (màu món), đường đi xanh có viền trắng.
 * Tự canh khung để thấy trọn đường, chừa chỗ cho thẻ trên (điểm đi/đến) và thẻ dưới (km, phút).
 */
export function RouteMap({ from, to, dish, geometry, sharedMap }: { sharedMap?: Map; from: GeoPoint | null; to: GeoPoint; dish: Dish; geometry: [number, number][] | null }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const readyRef = useRef(false);
  const fromMarker = useRef<Marker | null>(null);
  const latest = useRef({ from, geometry });
  latest.current = { from, geometry };

  useEffect(() => {
    if ((!container.current && !sharedMap) || mapRef.current) return;
    const map = sharedMap ?? new maplibregl.Map({
      container: container.current!,
      style: getMapStyle(),
      center: [to.lng, to.lat],
      zoom: 15,
      pitch: 30,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    const destMarker = destinationMarker(map, to, dish, !!sharedMap);
    function mount() {
      if (!sharedMap) applyLocaviaTheme(map);
      const sky = sharedMap ? '#FF2E7E' : '#0284c7';
      map.addSource(SRC, { type: 'geojson', data: lineData(null) });
      map.addLayer({ id: 'route-casing', type: 'line', source: SRC, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': sharedMap ? '#141414' : '#ffffff', 'line-width': 11 } });
      map.addLayer({ id: 'route-line', type: 'line', source: SRC, layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': sky, 'line-width': 6 } });
      readyRef.current = true;
      draw();
    }
    if (sharedMap) mount();
    else map.once('load', mount);

    return () => {
      destMarker.remove();
      fromMarker.current?.remove();
      fromMarker.current = null;
      readyRef.current = false;
      if (sharedMap) removeJourneyLayers(map, SRC, ['route-line', 'route-casing']);
      else map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [to.lat, to.lng, sharedMap]);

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
        el.className = 'user-marker route-origin';
        el.innerHTML = '<span class="user-marker__pulse"></span><span class="user-marker__dot"></span>';
        fromMarker.current = new maplibregl.Marker({ element: el }).setLngLat([f.lng, f.lat]).addTo(map);
      } else fromMarker.current.setLngLat([f.lng, f.lat]);
    } else {
      fromMarker.current?.remove();
      fromMarker.current = null;
    }
    (map.getSource(SRC) as GeoJSONSource | undefined)?.setData(lineData(g));

    const { clientWidth: width, clientHeight: height } = map.getContainer();
    const padding = {
      top: Math.min(195, height * 0.32), bottom: Math.min(220, height * 0.36),
      left: Math.min(55, width * 0.14), right: Math.min(55, width * 0.14),
    };
    if (g?.length) {
      const bounds = new maplibregl.LngLatBounds();
      g.forEach(point => bounds.extend(point));
      if (f) bounds.extend(f);
      bounds.extend(to);
      map.fitBounds(bounds, { padding, maxZoom: 16.5, duration: 550, pitch: 0 });
    } else if (!f) {
      map.jumpTo({ center: to, zoom: 15, padding: { top: 0, left: 0, right: 0, bottom: 0 } });
    }
  }

  if (sharedMap) return null;
  return (
    <div className="absolute inset-0">
      <div ref={container} className="locavia-map h-full w-full" />
    </div>
  );
}

function lineData(g: [number, number][] | null): Feature {
  return { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: g ?? [] } };
}
