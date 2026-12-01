'use client';

import { useEffect, useRef } from 'react';
import maplibregl, { type GeoJSONSource, type Map, type Marker } from 'maplibre-gl';
import type { FeatureCollection, Point } from 'geojson';
import type { PlaceSummary } from '@locavia/shared';
import { getDish } from './dish-icons';
import { applyLocaviaTheme, getMapStyle } from './map-style';

const DA_NANG: [number, number] = [108.2208, 16.0614];
const SOURCE = 'places';

interface Props {
  places: PlaceSummary[];
  selectedId: string | null;
  onSelect: (place: PlaceSummary) => void;
  locale: 'vi' | 'en';
}

/**
 * Bản đồ map-first:
 * - Nền nhạt, nghiêng 40° có nhà 3D (cảm giác isometric)
 * - Mỗi quán là marker icon món ăn (DOM) → hover nảy, chọn thì nhún
 * - Thu nhỏ thì gom cụm thành bong bóng số; bấm cụm để phóng to
 */
export function MapView({ places, selectedId, onSelect, locale }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const markers = useRef(new globalThis.Map<string, Marker>());
  const placesRef = useRef(places);
  const onSelectRef = useRef(onSelect);
  const selectedRef = useRef(selectedId);
  placesRef.current = places;
  onSelectRef.current = onSelect;
  selectedRef.current = selectedId;

  // Khởi tạo bản đồ một lần
  useEffect(() => {
    if (!container.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: container.current,
      style: getMapStyle(),
      center: DA_NANG,
      zoom: 13.4,
      pitch: 40,
      bearing: -12,
      maxPitch: 60,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    map.on('load', () => {
      applyLocaviaTheme(map);
      map.addSource(SOURCE, { type: 'geojson', data: toGeoJSON(placesRef.current), cluster: true, clusterRadius: 56, clusterMaxZoom: 14 });
      // Lớp vô hình chỉ để MapLibre tính cụm; marker thật là DOM
      map.addLayer({ id: 'places-hit', type: 'circle', source: SOURCE, paint: { 'circle-opacity': 0, 'circle-radius': 1 } });
      syncMarkers();
      fitToPlaces(map, placesRef.current, false);
    });
    map.on('moveend', syncMarkers);
    map.on('sourcedata', (e) => {
      if (e.sourceId === SOURCE && e.isSourceLoaded) syncMarkers();
    });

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
      const dish = getDish(place?.iconKey ?? place?.dishType);
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'dish-marker';
      el.dataset.placeId = id;
      el.style.setProperty('--dish', dish.color);
      el.style.setProperty('--dish-soft', dish.soft);
      el.setAttribute('aria-label', place?.name ?? dish[locale]);
      el.innerHTML = `<span class="dish-marker__inner"><span class="dish-marker__bubble"><img alt="" src="${dish.icon}" /></span><span class="dish-marker__stem"></span><span class="dish-marker__shadow"></span></span>`;
      // Chưa có file icon → hiện emoji
      el.querySelector('img')!.addEventListener('error', (ev) => {
        (ev.target as HTMLElement).outerHTML = `<span class="dish-marker__emoji">${dish.emoji}</span>`;
      });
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
      current.forEach((m) => m.remove());
      current.clear();
      map.remove();
      mapRef.current = null;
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
        zoom: Math.max(map.getZoom(), 15),
        padding: { bottom: 260, top: 0, left: 0, right: 0 },
        duration: 700,
      });
    }
  }, [selectedId, places]);

  function highlight(id: string | null) {
    markers.current.forEach((m, key) => {
      m.getElement().dataset.active = String(key === id);
    });
  }

  // Khung ngoài định vị; MapLibre gán `position: relative` cho div bên trong nên div đó chỉ dùng h-full/w-full
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" />
    </div>
  );
}

/** Đưa toàn bộ quán đang hiển thị vào khung nhìn, chừa chỗ cho thanh tìm kiếm (trên) và thanh điều hướng (dưới) */
function fitToPlaces(map: Map, places: PlaceSummary[], animate: boolean) {
  if (places.length === 0) return;
  const bounds = new maplibregl.LngLatBounds();
  places.forEach((p) => bounds.extend([p.location.lng, p.location.lat]));
  map.fitBounds(bounds, {
    padding: { top: 230, bottom: 140, left: 48, right: 48 },
    maxZoom: 15.5,
    pitch: 40,
    bearing: -12,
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
