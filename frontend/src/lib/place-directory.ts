import type { GeoPoint, PlaceSummary } from '@locavia/shared';

export function hasPlaceLocation(point?: GeoPoint | null): point is GeoPoint {
  return !!point && Number.isFinite(point.lat) && Number.isFinite(point.lng)
    && Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180
    && (point.lat !== 0 || point.lng !== 0);
}

type Destination = PlaceSummary & { pendingPreview?: boolean; status?: string };

export function canRouteTo(place: Destination) {
  return !place.pendingPreview && !place.isDemo
    && (place.status === undefined || place.status === 'APPROVED')
    && hasPlaceLocation(place.location);
}

// The private preview includes sample pins with approximate locations. Keep them out of the live directory.
export function canOpenDirections(place: Destination) {
  if (!place.pendingPreview) return canRouteTo(place);
  return place.id.startsWith('preview-') && place.status === undefined && !place.isDemo
    && hasPlaceLocation(place.location);
}

// /places is public-only. Publish a complete snapshot so a failed page cannot remove existing pins.
export async function readDirectory(page: (offset: number, limit: number) => Promise<PlaceSummary[]>) {
  const limit = 200;
  const places = new Map<string, PlaceSummary>();
  for (let offset = 0; ; offset += limit) {
    const rows = await page(offset, limit);
    const previousSize = places.size;
    for (const place of rows) places.set(place.id, place);
    if (rows.length < limit) break;
    if (places.size === previousSize) throw new Error('Repeated place page');
  }
  return Array.from(places.values()).filter(canRouteTo);
}

// Keep object identity for unchanged pins to avoid refocusing an open card on refresh.
export function reconcileDirectory(previous: PlaceSummary[], next: PlaceSummary[]) {
  const old = new Map(previous.map(p => [p.id, p]));
  const result = next.map(place => {
    const match = old.get(place.id);
    return match && JSON.stringify(match) === JSON.stringify(place) ? match : place;
  });
  return previous.length === result.length && result.every((p, i) => p === previous[i]) ? previous : result;
}

export function liveSelection(sample: PlaceSummary, places: PlaceSummary[]) {
  // Branches may share a name. Never transfer an open card to another address.
  return places.find(p => p.name === sample.name && p.address === sample.address)?.id ?? null;
}
