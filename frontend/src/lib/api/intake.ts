import type { ExtractedCandidate, ExtractionDraft, FoodExtractionResult, FoodMatch } from '@locavia/shared';
import { api } from './client';

export type IntakeKind = 'tiktok' | 'discovery';
type RunState = 'active' | 'paused' | 'stopped' | 'closed';
type JobState = 'queued' | 'running' | 'completed' | 'blocked' | 'failed' | 'cancelled';
export interface IntakeSource { host: string; basis: string; enabled: boolean; indexes: string[]; cloud: boolean }
export interface IntakeSettings {
  revision: number; enabled: boolean; intervalMinutes: number; queries: number; maxArticles: number; concurrency: number;
  dishes: string[]; areas: string[]; sources: IntakeSource[]; provider: 'local' | 'gemini' | 'auto'; model?: string;
}
export type IntakeCandidate = ExtractedCandidate & { matches: FoodMatch[] };
export type IntakeExtractionResult = Omit<FoodExtractionResult, 'candidates'> & { candidates: IntakeCandidate[] };
export interface ReviewSummary {
  id: string; submissionId: string | null; status: 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN'; reviewedAt: string | null;
}
export interface IntakeJobReference { id: string; runId: string }
export interface IntakeJob {
  id: string; kind: 'tiktok' | 'discovery-index' | 'discovery-article'; state: JobState; attempts: number;
  result_code: string | null; extraction_job_id: string | null; updated_at: string;
  payload: { url?: string; videoId?: string; postKind?: 'video' | 'photo' | null; title?: string; thumbnail?: string; query?: string; found?: number; metrics?: Record<string, number> };
  reviews: ReviewSummary[]; suspected: number;
  originalJob?: IntakeJobReference | null;
}
interface Cooldown { reason: string; available_at: string }
export interface IntakeRun {
  id: string; kind: IntakeKind; state: RunState; createdAt: string; jobs: IntakeJob[]; cooldown: Cooldown | null;
}
export interface IntakeOverview {
  runs: { id: string; state: RunState; created_at: string }[];
  settings: (IntakeSettings & { nextAt: string | null }) | null;
  cooldown: Cooldown | null; geminiConfigured: boolean; localModel: string; searxngConfigured: boolean;
  scheduleAllowed: boolean; defaultBatch: number; maxBatch: number; interactiveVerification?: boolean;
}
type DraftEdit = Omit<ExtractionDraft, 'menu'> & { menu: Array<{ name: string; price: string | null }> };

const root = '/admin/data-studio/intake';
const request = <T,>(path: string, method = 'GET', data?: unknown) =>
  api<T>(root + path, { method, cache: 'no-store', body: data === undefined ? undefined : JSON.stringify(data) });
const jobPath = (id: string) => '/jobs/' + id;

export const intakeApi = {
  overview: (kind: IntakeKind) => request<IntakeOverview>('/' + kind),
  health: () => request<{ ollama: string; searxng: string }>('/discovery/health'),
  run: (id: string) => request<IntakeRun>('/runs/' + id),
  createTikTok: (links: string, basis: string, titles: string[]) =>
    request<{ id: string; invalid: number[]; duplicates: number }>('/tiktok', 'POST', { links, basis, titles }),
  start: () => request<{ id: string }>('/discovery', 'POST'),
  save: (settings: IntakeSettings) => request<IntakeSettings>('/discovery/settings', 'PATCH', settings),
  action: (id: string, action: 'pause' | 'resume' | 'stop' | 'close') => request<IntakeRun>('/runs/' + id + '/action', 'POST', { action }),
  candidates: (id: string) => request<IntakeExtractionResult>(jobPath(id) + '/candidates'),
  edit: (id: string, candidate: string, draft: DraftEdit, expectedEditedAt: string | null) =>
    request<ExtractedCandidate>(jobPath(id) + '/candidates/' + candidate, 'PATCH', { draft, expectedEditedAt }),
  decide: (id: string, candidate: string, action: 'review' | 'reject') =>
    request<{ submissionId: string | null }>(jobPath(id) + '/candidates/' + candidate, 'POST', { action }),
  retry: (id: string, tiktokText?: string, verifyTikTok = false) => request<{ id: string }>(jobPath(id) + '/retry', 'POST',
    verifyTikTok ? { verifyTikTok } : tiktokText ? { tiktokText } : undefined),
  dismiss: (id: string) => request<{ id: string }>(jobPath(id) + '/dismiss', 'POST'),
  upload: (id: string, file: File) => {
    const body = new FormData();
    body.append('video', file);
    body.append('confirmed', 'true');
    return api<{ id: string }>(root + jobPath(id) + '/video', { method: 'POST', cache: 'no-store', body });
  },
};
