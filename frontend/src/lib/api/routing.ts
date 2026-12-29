import type { RouteRequest, RouteResponse } from '@locavia/shared';
import { api } from './client';

/** Gọi backend tính đường (backend gọi Valhalla, không lưu toạ độ) */
export const fetchRoute = (body: RouteRequest, signal?: AbortSignal) => api<RouteResponse>('/routing/route', { signal, method: 'POST', body: JSON.stringify(body) });
