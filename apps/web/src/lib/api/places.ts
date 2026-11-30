import type { PlaceSummary } from '@locavia/shared';
import { api } from './client';

export const fetchPlaces = () => api<PlaceSummary[]>('/places');
