import type {
  ImportDryRunRequest,
  ImportDryRunResponse,
  ImportJobRecord,
  ModerationQueueRecord,
  PlaceDetail,
  PlaceSubmissionRecord,
  PlaceSummary,
} from '@locavia/shared';
import { api } from './client';
import { fetchPlaces } from './places';

export const dataStudioApi = {
  fetchPlaces,
  fetchPlaceDetail: (id: string) =>
    api<PlaceSummary & Partial<PlaceDetail>>(`/places/${encodeURIComponent(id)}`),

  fetchImportJobs: () => api<ImportJobRecord[]>('/imports'),
  dryRunImport: (payload: ImportDryRunRequest) =>
    api<ImportDryRunResponse>('/imports/dry-run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getImportTemplateUrl: () => '/api/imports/template',

  fetchSubmissions: () => api<PlaceSubmissionRecord[]>('/submissions'),
  fetchModerationQueue: () => api<ModerationQueueRecord[]>('/moderation'),
  fetchAnalytics: () => api<unknown[]>('/analytics'),
};
