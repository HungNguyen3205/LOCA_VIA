import type { PlaceDetail, PlaceSummary, PublicFeedback } from '@locavia/shared';
import { api } from './client';

/** Toàn bộ quán công khai (MVP 20–50 quán) – tìm/lọc làm ngay trên máy bằng `matchesFilter` (shared) */
export const fetchPlaces = (local = false) => api<PlaceSummary[]>(local ? '/places?sort=local' : '/places', { cache:'no-store' });

export const fetchPlace = (id: string) => api<PlaceDetail>(`/places/${encodeURIComponent(id)}`);

/** Feedback đã duyệt của quán */
export const fetchPlaceFeedback = (placeId: string) => api<PublicFeedback[]>(`/feedback?placeId=${encodeURIComponent(placeId)}`);
