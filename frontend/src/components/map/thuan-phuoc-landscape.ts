import type { FeatureCollection } from 'geojson';
import type { Map } from 'maplibre-gl';
import grass from './thuan-phuoc-grass.json';

export const THUAN_PHUOC_SCENE = {
  id: 'thuan-phuoc-landscape',
  lng: 108.21655, lat: 16.093,
  extent: [108.213, 16.082, 108.225, 16.097] as [number, number, number, number],
  model3d: { url: '/landmarks/thuan-phuoc-offices.glb', metersPerUnit: 1, rotationDeg: 0, minZoom: 14.5 },
};

export function addThuanPhuocParks(map: Map, comic = false) {
  const source = 'thuan-phuoc-parks';
  const layers = map.getStyle().layers;
  const before = layers.find(l => l.type === 'line' || l.type === 'symbol')?.id;
  map.addSource(source, { type: 'geojson', tolerance: 0.12, data: grass as FeatureCollection,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' });
  // River-facing edge stays beneath the water so the original shore clips the relief.
  map.addLayer({ id: 'thuan-phuoc-bank-edge', type: 'fill', source, minzoom: 13,
    filter: ['==', ['get','surface'], 'bank-edge'], paint: { 'fill-color': '#c1bc95' },
  }, layers.find(l => l.type === 'fill' && l['source-layer'] === 'water')?.id ?? before);
  map.addLayer({ id: 'thuan-phuoc-parks', type: 'fill', source, minzoom: 13,
    filter: ['!=', ['get','surface'], 'bank-edge'],
    paint: { 'fill-color': ['match', ['get','surface'], 'path', '#E8DCC1', 'scrub', '#93CB68',
      'bank', '#9AD269', 'pocket', '#9FD86B', '#96CF66'] },
  }, before);

  if (comic) return;

  function loadGrassGrain() {
    if (map.getZoom() < 15 || !map.getBounds().intersects(THUAN_PHUOC_SCENE.extent)) return;
    map.off('moveend', loadGrassGrain);
    void map.loadImage('/landmarks/thuan-phuoc-grass.png').then(({ data }) => {
      if (!map.getLayer(source)) return;
      const image = 'thuan-phuoc-grass-grain';
      map.addImage(image, data, { pixelRatio: 2 });
      map.addLayer({ id: image, type: 'fill', source, minzoom: 15,
        filter: ['in', ['get','surface'], ['literal', ['bank','pond','scrub','pocket']]],
        paint: { 'fill-pattern': image, 'fill-opacity': 0.24 },
      }, before);
    }).catch(() => { /* The solid park surface is already visible. */ });
  }
  map.on('moveend', loadGrassGrain);
  loadGrassGrain();
}
