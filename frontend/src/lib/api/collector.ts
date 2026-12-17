import {
  sourcePermissions, type CollectionJob, type CollectionPreview, type CollectorPage, type CollectorProvider, type DiscoveryKeyword,
  type FoodExtractionInput, type RawCollection, type SourceContent, type SourceRights, type SourcePlatform, type LocalRelevanceAssessment,
} from '@locavia/shared';
import { api } from './client';

export interface BatchInput {
  urls: string;
  automatic: boolean;
  rss: boolean;
  rights: SourceRights;
  keywordIds: string[];
}

type ManualInput = Omit<SourceContent, 'cleanedText' | 'metadata'> & {
  url?: string; rss?: boolean; platform?: SourcePlatform; rights: SourceRights; keywordIds: string[];
  evidence: LocalRelevanceAssessment['evidence'];
};

function confirmedRights(rights: SourceRights): SourceRights {
  if (rights.basis?.trim() || !sourcePermissions.some((permission) => rights[permission] === 'allowed')) return rights;
  return { ...rights, basis: 'Quản trị viên xác nhận các quyền đã chọn trong Collector.' };
}

/** API Collector – xác thực bằng cookie đăng nhập (httpOnly) như mọi API khác, cần tài khoản ADMIN. */
export function collectorApi() {
  const root = '/admin/data-studio/collector';
  const call = <T>(path: string, method = 'GET', payload?: unknown) => api<T>(root + path, {
    method,
    body: payload === undefined ? undefined : JSON.stringify(payload),
    cache: 'no-store',
  });
  return {
    providers: () => call<CollectorProvider[]>('/providers'),
    preview: (data: BatchInput) => call<CollectionPreview>('/preview', 'POST', { ...data, rights: confirmedRights(data.rights) }),
    confirm: (data: BatchInput, token: string) => call<CollectionJob[]>('/confirm', 'POST', { ...data, rights: confirmedRights(data.rights), token }),
    manual: (data: ManualInput) => call<RawCollection>('/manual', 'POST', { ...data, rights: confirmedRights(data.rights) }),
    jobs: (offset = 0) => call<CollectorPage<CollectionJob>>('/jobs?offset=' + offset),
    run: (id: string) => call<CollectionJob>('/jobs/' + id + '/run', 'POST'),
    cancel: (id: string) => call<CollectionJob>('/jobs/' + id + '/cancel', 'POST'),
    sources: (query: URLSearchParams) => call<CollectorPage<RawCollection>>('/sources?' + query.toString()),
    source: (id: string) => call<RawCollection>('/sources/' + id),
    rights: (id: string, rights: SourceRights) => call<RawCollection>('/sources/' + id + '/rights', 'PATCH', confirmedRights(rights)),
    relevance: (id: string, evidence: LocalRelevanceAssessment['evidence']) =>
      call<RawCollection>('/sources/' + id + '/relevance', 'PATCH', evidence),
    aiInput: (id: string) => call<FoodExtractionInput>('/sources/' + id + '/ai-input'),
    keywords: () => call<DiscoveryKeyword[]>('/keywords'),
    saveKeyword: (data: Omit<DiscoveryKeyword, 'id' | 'sourceCount' | 'lastCollectedAt'>, id?: string) =>
      call<{ id: string }>(id ? '/keywords/' + id : '/keywords', id ? 'PATCH' : 'POST', data),
  };
}

export type CollectorApi = ReturnType<typeof collectorApi>;
