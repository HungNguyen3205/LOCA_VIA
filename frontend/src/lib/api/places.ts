import type { PlaceDetail, PlaceSummary } from '@locavia/shared';
import { api } from './client';

export const fetchPlaces = () => api<PlaceSummary[]>('/places');

export const fetchPlace = (id: string) => api<PlaceSummary & Partial<PlaceDetail>>(`/places/${encodeURIComponent(id)}`);
