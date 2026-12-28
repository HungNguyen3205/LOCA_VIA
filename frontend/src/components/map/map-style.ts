import type { ExpressionSpecification, Map, StyleSpecification } from 'maplibre-gl';
import type { FeatureCollection } from 'geojson';

export type MapTheme = 'light' | 'dark';
import { addComicRoads, comicRoadFilter } from './comicTheme';
import waterfront from './nhu-nguyet-road.json';

export function getMapStyle(): string | StyleSpecification {
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  const custom = process.env.NEXT_PUBLIC_MAPTILER_STYLE;
  if (key && custom) return `https://api.maptiler.com/maps/${custom}/style.json?key=${key}`;
  return 'https://tiles.openfreemap.org/styles/positron';
}

function classicRoadWidth(major: boolean, curb: boolean): ExpressionSpecification {
  const edge = curb ? 4.5 : 0;
  const widths = major ? [2.3, 8, 28, 94] : [1.2, 4.6, 15, 57];
  return ['interpolate', ['exponential', 1.75], ['zoom'],
    13, widths[0] + edge * 0.3, 16, widths[1] + edge, 18, widths[2] + edge, 20, widths[3] + edge];
}

function addUrbanRoads(map: Map, comic: boolean) {
  const line = map.getStyle().layers.find(l => l.id === 'highway_minor');
  if (line?.type !== 'line') return;
  const before = map.getStyle().layers.find(l => l.id.startsWith('railway') || l.type === 'symbol')?.id;
  const layout = { 'line-join': 'round', 'line-cap': 'round' } as const;
  const street = { source: line.source, 'source-layer': line['source-layer'] };
  map.addSource('nhu-nguyet-centerline', { type: 'geojson', data: waterfront as FeatureCollection });

  if (comic) {
    addComicRoads(map, line.source, line['source-layer'] ?? 'transportation', before);
    return;
  }

  for (const id of ['highway_minor','highway_major_inner','highway_major_casing','highway_major_subtle',
    'highway_motorway_inner','highway_motorway_casing','highway_motorway_subtle']) {
    const layer = map.getStyle().layers.find(l => l.id === id);
    if (layer) map.setLayerZoomRange(id, layer.minzoom ?? 0, 13);
  }
  for (const isMajor of [false, true]) {
    const classes = isMajor ? ['motorway','trunk','primary','secondary'] :
      ['tertiary','minor','residential','street','unclassified','service','track','living_street'];
    const filter = comicRoadFilter(classes);
    const sources = [{ id: isMajor ? 'major' : 'minor', data: { ...street, filter } },
      ...(isMajor ? [{ id: 'riverside', data: { source: 'nhu-nguyet-centerline' } }] : [])];
    for (const curb of [true, false]) for (const {id, data} of sources) {
      map.addLayer({ id: `urban-${id}-${curb ? 'curb' : 'asphalt'}`, type: 'line', ...data, minzoom: 13, layout,
        paint: { 'line-color': curb ? '#DCD8CE' : isMajor ? '#7B828A' : '#9BA2A9', 'line-width': classicRoadWidth(isMajor, curb) },
      }, before);
    }
    if (isMajor) for (const {id, data} of sources) {
      map.addLayer({ id: `urban-${id}-centerline`, type: 'line', ...data, minzoom: 15,
        layout: { 'line-join': 'round' }, paint: { 'line-color': '#FFFFFF', 'line-opacity': 0.65,
          'line-width': ['interpolate', ['linear'], ['zoom'], 15, 0.55, 19, 1.65], 'line-dasharray': [4, 5] },
      }, before);
    }
  }
}

export function applyLocaviaTheme(map: Map, comic = false) {
  if (process.env.NEXT_PUBLIC_MAPTILER_KEY && process.env.NEXT_PUBLIC_MAPTILER_STYLE) return;
  const layers = map.getStyle().layers;
  for (const [id, prop, value] of [
    ['background', 'background-color', '#EFECE4'], ['landuse_residential', 'fill-color', '#EAE6DC'],
    ['park', 'fill-color', '#9FD86B'], ['landcover_wood', 'fill-color', '#8CCB5E'],
    ['water', 'fill-color', '#7cc8ef'], ['waterway', 'line-color', '#7cc8ef'],
  ]) if (map.getLayer(id)) map.setPaintProperty(id, prop, value);

  const residential = layers.find(l => l.id === 'landuse_residential');
  if (residential?.type === 'fill') for (const sourceLayer of ['landuse', 'landcover']) {
    map.addLayer({ id: 'urban-green-' + sourceLayer, type: 'fill', source: residential.source, 'source-layer': sourceLayer,
      filter: ['any', ...['class', 'subclass'].map((key): ExpressionSpecification =>
        ['in', ['get', key], ['literal', ['park','grass','pitch','garden','wood','scrub']]])],
      paint: { 'fill-color': ['match', ['get','class'], ['wood','scrub'], '#8CCB5E', '#9FD86B'] },
    }, 'waterway');
  }
  addUrbanRoads(map, comic);
  for (const layer of layers) {
    if (layer.type !== 'symbol') continue;
    if (/shield|label_other|airport|label_country|label_state/.test(layer.id)) {
      map.setLayoutProperty(layer.id, 'visibility', 'none');
    } else if (layer['source-layer'] === 'transportation_name') {
      map.setPaintProperty(layer.id, 'text-color', '#475057');
      map.setPaintProperty(layer.id, 'text-halo-color', '#fffdf7');
      map.setPaintProperty(layer.id, 'text-halo-width', 1.25);
    } else map.setPaintProperty(layer.id, 'text-color', '#716957');
  }
}
