import type { ExtractionCapabilities, ExtractionJob, FoodExtractionResult } from '@locavia/shared';
import { api } from './client';

const root = '/admin/data-studio/extraction';
function request<T>(path: string, method = 'GET', data?: unknown) {
  return api<T>(root + path, { method, cache: 'no-store', body: data === undefined ? undefined : JSON.stringify(data) });
}

function sendImage(path: string, image: File, sourceId?: string, area?: string) {
  const body = new FormData();
  body.append('image',image);
  body.append('confirmed','true');
  if (sourceId) body.append('sourceId',sourceId);
  if (area) body.append('area',area);
  return api<FoodExtractionResult>(root + path,{ method:'POST', cache:'no-store', body });
}

export const extractionApi = {
  capabilities: () => request<ExtractionCapabilities>('/capabilities'),
  history: (sourceId: string) => request<ExtractionJob[]>('/jobs?sourceId=' + encodeURIComponent(sourceId)),
  detail: (id: string) => request<FoodExtractionResult>('/jobs/' + id),
  start: (sourceId: string, area?: string) => request<FoodExtractionResult>('/jobs', 'POST', { sourceId, area }),
  image: (sourceId:string, image:File, area?:string) => sendImage('/jobs/image',image,sourceId,area),
  retryImage: (id:string, image:File) => sendImage('/jobs/' + id + '/retry-image',image),
  retry: (id: string) => request<FoodExtractionResult>('/jobs/' + id + '/retry', 'POST'),
  reanalyze: (id: string) => request<FoodExtractionResult>('/jobs/' + id + '/reanalyze', 'POST'),
};
