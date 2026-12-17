import type { FoodCaseDetail, FoodCaseSummary, FoodReviewDecisionRequest, FoodSourceLinkRequest, FoodVerificationRequest } from '@locavia/shared';
import { api } from './client';

export function foodStudioCall<T>(path: string, payload?: unknown): Promise<T> {
  return api<T>('/admin/data-studio/' + path, {
    method: payload === undefined ? 'GET' : 'POST',
    body: payload === undefined ? undefined : JSON.stringify(payload),
    cache: 'no-store',
  });
}

export const foodVerificationApi = {
  list: () => foodStudioCall<FoodCaseSummary[]>('verification'),
  create: (sourceId: string) => foodStudioCall<FoodCaseDetail>('verification', { sourceId }),
  detail: (id: string) => foodStudioCall<FoodCaseDetail>('verification/' + id),
  source: (id: string, data: FoodSourceLinkRequest) => foodStudioCall<FoodCaseDetail>('verification/' + id + '/sources', data),
  field: (id: string, data: FoodVerificationRequest) => foodStudioCall<FoodCaseDetail>('verification/' + id + '/fields', data),
  placeMatch: (id: string, data: { revision: number; placeId: string; decision: 'attach' | 'distinct'; note: string }) =>
    foodStudioCall<FoodCaseDetail>('verification/' + id + '/place-match', data),
  decision: (id: string, data: FoodReviewDecisionRequest) => foodStudioCall<FoodCaseDetail>('verification/' + id + '/decision', data),
};
