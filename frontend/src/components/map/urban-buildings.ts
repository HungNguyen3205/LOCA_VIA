import type { ExpressionSpecification, FilterSpecification, Map } from 'maplibre-gl';
import type { MultiPolygon, LineString, Point } from 'geojson';
import {
  COMIC_RESIDENTIAL_STYLE,
  comicColors,
  comicResidentialThinFilter,
} from './comicTheme';
import { architectureIds } from './architecture-sites';
import { isMapModel, LANDMARKS } from './landmarks';
import { riverBanks } from './landmark-grounding';
import heroMask from './thuan-phuoc-hero-mask.json';

const height: ExpressionSpecification = ['max', 1, ['to-number', ['coalesce', ['get','render_height'], ['get','height'], 7], 7]];

function clearOfModels(): FilterSpecification {
  const filters: ExpressionSpecification[] = [['>', ['distance', heroMask as MultiPolygon], 1]];
  for (const lm of LANDMARKS) {
    if (!isMapModel(lm)) continue;
    // These sites share a MultiPolygon with neighbouring blocks in OpenFreeMap.
    // Keep the flat footprints under the models instead of hiding the entire tile.
    if (architectureIds.has(lm.id) || lm.id === 'cong-vien-apec' || lm.id === 'trung-tam-trien-lam') continue;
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

export function addUrbanBuildings(map: Map, comic = false) {
  const layers = map.getStyle().layers;
  const native = layers.find(l => (l.type === 'fill' || l.type === 'fill-extrusion') && l['source-layer'] === 'building');
  const before = layers.find(l => l.type === 'symbol')?.id;
  const filter = clearOfModels();
  function add(source: string, sourceLayer?: string) {
    // Every mapped footprint is flat. Only the GLB layer supplies 3D architecture.
    const filters: ExpressionSpecification[] = [];
    if (sourceLayer) filters.push(filter as ExpressionSpecification);
    if (comic) filters.push(comicResidentialThinFilter(height));
    const residential = {
      source,
      ...(sourceLayer && { 'source-layer': sourceLayer }),
      ...(filters.length > 0 && { filter: ['all', ...filters] as FilterSpecification }),
    };
    const prefix = sourceLayer ? 'residential' : 'thuan-phuoc-residential';
    const belowRoads = layers.find(layer => layer.id === 'urban-minor-curb')?.id ?? before;
    map.addLayer({ id: prefix + '-shadow', type: 'fill', ...residential, minzoom: COMIC_RESIDENTIAL_STYLE.shadow.minzoom, paint: {
      'fill-color': comic ? '#2D241C' : '#ABAAA4',
      'fill-opacity': COMIC_RESIDENTIAL_STYLE.shadow.opacity,
      'fill-translate': COMIC_RESIDENTIAL_STYLE.shadow.translate,
      'fill-translate-anchor': 'viewport',
    } }, belowRoads);
    map.addLayer({ id: prefix + '-fill', type: 'fill', ...residential, minzoom: COMIC_RESIDENTIAL_STYLE.fill.minzoom, paint: {
      // Use mod 4 so the remaining even-id houses still alternate cleanly between two warm comic tones.
      'fill-color': comic ? ['case', ['==', ['%', ['to-number', ['id'], 0], 4], 0],
        comicColors.residential, comicColors.residentialLight] : '#EDE7DA',
      'fill-opacity': COMIC_RESIDENTIAL_STYLE.fill.opacity,
    } }, belowRoads);
    map.addLayer({ id: prefix + '-outline', type: 'line', ...residential, minzoom: COMIC_RESIDENTIAL_STYLE.outline.minzoom, paint: {
      'line-color': comic ? comicColors.softInk : '#9B958C',
      'line-width': COMIC_RESIDENTIAL_STYLE.outline.width,
      'line-opacity': COMIC_RESIDENTIAL_STYLE.outline.opacity,
    } }, belowRoads);
  }
  if (native && 'source' in native) {
    // Replace all native representations of the footprint to keep the hero exclusion consistent.
    for (const layer of layers) {
      if ((layer.type === 'fill' || layer.type === 'fill-extrusion') && layer.source === native.source &&
        layer['source-layer'] === 'building') map.setLayoutProperty(layer.id, 'visibility', 'none');
    }
    add(native.source, 'building');
  }
  function loadNeighborhood() {
    if (map.getZoom() < 14.5 || !map.getBounds().intersects([[108.213,16.082],[108.225,16.097]])) return;
    map.off('moveend', loadNeighborhood);
    const source = 'thuan-phuoc-building-footprints';
    map.addSource(source, { type: 'geojson', generateId: true, data: '/landmarks/thuan-phuoc-buildings.geojson', tolerance: 0.15,
      attribution: '© <a href="https://overturemaps.org/attribution/">Overture Maps</a> / Microsoft / Google Open Buildings · ODbL' });
    add(source);
  }
  map.on('moveend', loadNeighborhood);
  loadNeighborhood();
}
