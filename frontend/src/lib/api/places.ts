import type { PlaceDetail, PlaceSummary, PublicFeedback } from '@locavia/shared';
import { readDirectory } from '../place-directory';
import { api } from './client';

export const fetchPlaces = (signal?: AbortSignal) => readDirectory((offset, limit) =>
  api<PlaceSummary[]>(offset ? `/places?limit=${limit}&offset=${offset}` : '/places', { signal }),
);

export const fetchPlace = (id: string, signal?: AbortSignal) =>
  api<PlaceDetail>(`/places/${encodeURIComponent(id)}`, { signal });

/** Feedback đã duyệt của quán */
export const fetchPlaceFeedback = (placeId: string) => api<PublicFeedback[]>(`/feedback?placeId=${encodeURIComponent(placeId)}`);
