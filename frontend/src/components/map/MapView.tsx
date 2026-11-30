'use client';

import { useEffect, useRef, useState } from 'react';
import maplibregl, { type Map } from 'maplibre-gl';
import type { PlaceSummary } from '@locavia/shared';
import { DISH_ICONS } from './dish-icons';
import { PlaceBottomSheet } from './PlaceBottomSheet';
import { fetchPlaces } from '@/lib/api/places';

const DA_NANG: [number, number] = [108.2208, 16.0544];

/**
 * Bản đồ MapLibre: nền nhạt (style MapTiler tuỳ biến) + icon món ăn tại tọa độ thật.
 * - Thu nhỏ: gom cụm (cluster)
 * - Phóng lớn: hiện icon từng quán
 * - Bấm icon: mở bottom sheet
 */
export function MapView() {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const [selected, setSelected] = useState<PlaceSummary | null>(null);

  useEffect(() => {
    if (!container.current || map.current) return;
    const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
    const m = new maplibregl.Map({
      container: container.current,
      style: key
        ? `https://api.maptiler.com/maps/pastel/style.json?key=${key}`
        : 'https://demotiles.maplibre.org/style.json',
      center: DA_NANG,
      zoom: 13,
    });
    map.current = m;

    m.on('load', async () => {
      await Promise.all(
        Object.entries(DISH_ICONS).map(async ([id, url]) => {
          try {
            const img = await m.loadImage(url);
            if (!m.hasImage(id)) m.addImage(id, img.data);
          } catch {
            /* icon chưa có – bỏ qua */
          }
        }),
      );

      const places = await fetchPlaces().catch(() => [] as PlaceSummary[]);
      m.addSource('places', {
        type: 'geojson',
        cluster: true,
        clusterRadius: 50,
        clusterMaxZoom: 14,
        data: {
          type: 'FeatureCollection',
          features: places.map((p) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [p.location.lng, p.location.lat] },
            properties: { id: p.id, icon: p.iconKey ?? 'default', json: JSON.stringify(p) },
          })),
        },
      });
      m.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'places',
        filter: ['has', 'point_count'],
        paint: { 'circle-color': '#e85d2a', 'circle-radius': 18, 'circle-stroke-width': 3, 'circle-stroke-color': '#fff' },
      });
      m.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'places',
        filter: ['has', 'point_count'],
        layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 13 },
        paint: { 'text-color': '#fff' },
      });
      m.addLayer({
        id: 'place-icons',
        type: 'symbol',
        source: 'places',
        filter: ['!', ['has', 'point_count']],
        layout: { 'icon-image': ['get', 'icon'], 'icon-size': 0.5, 'icon-allow-overlap': true },
      });
      m.on('click', 'place-icons', (e) => {
        const json = e.features?.[0]?.properties?.json;
        if (json) setSelected(JSON.parse(json));
      });
    });

    return () => {
      m.remove();
      map.current = null;
    };
  }, []);

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <div ref={container} style={{ position: 'absolute', inset: 0 }} />
      <PlaceBottomSheet place={selected} onClose={() => setSelected(null)} />
    </div>
  );
}
