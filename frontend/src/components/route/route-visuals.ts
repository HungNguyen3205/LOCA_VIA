import maplibregl, { type Map } from 'maplibre-gl';
import type { GeoPoint } from '@locavia/shared';
import { comicDishSrc, type Dish } from '../map/dish-icons';

const ART = [
  'comic-overview-art', 'pilot-district-stencils', 'pilot-ground-prints', 'pilot-food-sounds',
  'pilot-doodles', 'east-bank-dish-stickers', 'comic-landmark-callouts',
];

// Keep the existing WebGL canvas, landmarks, labels and filters alive for the return trip.
export function enterDirections(map: Map) {
  map.stop();
  const camera = {
    center: map.getCenter(), zoom: map.getZoom(), pitch: map.getPitch(),
    bearing: map.getBearing(), padding: map.getPadding(),
  };
  const hidden = new Set<string>();
  // Some doodles are installed asynchronously when the sprite finishes loading.
  function hideArt() {
    for (const id of ART) {
      if (hidden.has(id) || !map.getLayer(id) || map.getLayoutProperty(id, 'visibility') === 'none') continue;
      hidden.add(id);
      map.setLayoutProperty(id, 'visibility', 'none');
    }
  }
  hideArt();
  map.on('styledata', hideArt);
  map.jumpTo({ pitch: 0, bearing: 0, padding: { top: 0, bottom: 0, left: 0, right: 0 } });
  return () => {
    map.off('styledata', hideArt);
    if (!map.getStyle()) return;
    for (const id of hidden) {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', 'visible');
    }
    map.stop().jumpTo(camera);
  };
}

export function destinationMarker(map: Map, to: GeoPoint, dish: Dish, comic: boolean) {
  const pin = document.createElement('div');
  pin.className = 'route-dest';
  pin.style.setProperty('--dish', dish.color);
  pin.style.setProperty('--dish-soft', dish.soft);
  const bubble = document.createElement('span');
  bubble.className = 'route-dest__bubble';
  bubble.textContent = dish.emoji;
  if (comic) {
    const img = new Image();
    img.alt = '';
    img.onload = () => bubble.replaceChildren(img);
    img.src = comicDishSrc(dish);
  }
  const stem = document.createElement('span');
  stem.className = 'route-dest__stem';
  pin.append(bubble, stem);
  return new maplibregl.Marker({ element: pin, anchor: 'bottom' }).setLngLat([to.lng, to.lat]).addTo(map);
}

export function removeJourneyLayers(map: Map, source: string, layers: string[]) {
  if (!map.getStyle()) return;
  map.stop();
  for (const id of layers) if (map.getLayer(id)) map.removeLayer(id);
  if (map.getSource(source)) map.removeSource(source);
}
