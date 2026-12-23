import type { ExpressionSpecification, FilterSpecification, Map } from 'maplibre-gl';
import type { MultiPolygon, LineString, Point } from 'geojson';
import { LANDMARKS } from './landmarks';
import { riverBanks } from './landmark-grounding';
import heroMask from './thuan-phuoc-hero-mask.json';

const height: ExpressionSpecification = ['max', 1, ['to-number', ['coalesce', ['get','render_height'], ['get','height'], 7], 7]];

function clearOfModels(): FilterSpecification {
  const filters: ExpressionSpecification[] = [['>', ['distance', heroMask as MultiPolygon], 1]];
  for (const lm of LANDMARKS) {
    if (!lm.model3d) continue;
    const bank = riverBanks[lm.id];
    let shape: Point | LineString = { type: 'Point', coordinates: [lm.lng, lm.lat] };
    if (bank) {
      const angle = lm.model3d.rotationDeg * Math.PI / 180;
      const lonScale = 111320 * Math.cos(lm.lat * Math.PI / 180);
      shape = { type: 'LineString', coordinates: [bank.left, bank.right].map(m =>
        [lm.lng + Math.cos(angle) * m / lonScale, lm.lat + Math.sin(angle) * m / 111320]) };
    }
    filters.push(['>', ['distance', shape], lm.id === 'linh-ung' ? 100 : 20]);
  }
  return ['all', ...filters];
}

export function addUrbanBuildings(map: Map) {
  const layers = map.getStyle().layers;
  const native = layers.find(l => (l.type === 'fill' || l.type === 'fill-extrusion') && l['source-layer'] === 'building');
  const before = layers.find(l => l.type === 'symbol')?.id;
  const filter = clearOfModels();
  map.setLight({ anchor: 'map', position: [1.3, 215, 43], color: '#FFFCF6', intensity: 0.40 });
  function add(id: string, source: string, sourceLayer?: string) {
    const data = { source, ...(sourceLayer && { 'source-layer': sourceLayer }), minzoom: 14.5, filter };
    // MapLibre exposes vertical-gradient but no fill-extrusion AO. A blurred footprint
    // under the walls gives a contact penumbra using the same geometry and exclusion filter.
    map.addLayer({ id: id + '-contact', type: 'line', ...data,
      paint: { 'line-color': '#6A6254', 'line-opacity': 0.23,
        'line-width': ['interpolate', ['linear'], ['zoom'], 14.5, 1.2, 18, 4.5], 'line-blur': 1.8,
        'line-translate': [0.7, 1.0], 'line-translate-anchor': 'viewport' } }, before);
    map.addLayer({ id, type: 'fill-extrusion', ...data, paint: {
      'fill-extrusion-height': height,
      'fill-extrusion-base': ['max', 0, ['to-number', ['coalesce',['get','render_min_height'],['get','min_height'],0], 0]],
      'fill-extrusion-color': ['interpolate',['linear'],height,5,'#EDE7DA',40,'#E3DBC9'],
      'fill-extrusion-vertical-gradient': true,
    } }, before);
  }
  if (native && 'source' in native) {
    // Replace all native representations of the footprint to keep the hero exclusion consistent.
    for (const layer of layers) {
      if ((layer.type === 'fill' || layer.type === 'fill-extrusion') && layer.source === native.source &&
        layer['source-layer'] === 'building') map.setLayoutProperty(layer.id, 'visibility', 'none');
    }
    add('urban-filler-buildings', native.source, 'building');
  }
  function loadNeighborhood() {
    if (map.getZoom() < 14.5 || !map.getBounds().intersects([[108.213,16.082],[108.225,16.097]])) return;
    map.off('moveend', loadNeighborhood);
    const source = 'thuan-phuoc-building-footprints';
    map.addSource(source, { type: 'geojson', data: '/landmarks/thuan-phuoc-buildings.geojson', tolerance: 0.15,
      attribution: '© <a href="https://overturemaps.org/attribution/">Overture Maps</a> / Microsoft / Google Open Buildings · ODbL' });
    add('thuan-phuoc-filler-buildings', source);
  }
  map.on('moveend', loadNeighborhood);
  loadNeighborhood();
}
