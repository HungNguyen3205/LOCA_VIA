import type { CollectorProvider, DiscoveryKeyword, SourceRights } from './collector';

export const campaignProviders = ['website','rss','facebook','tiktok'] as const;
export type CampaignProvider = (typeof campaignProviders)[number];
export interface CampaignTarget { url: string; platform: CampaignProvider; rights: SourceRights }
export interface CampaignDraft {
  name: string; area: string; keywordIds: string[]; targets: CampaignTarget[]; intervalMinutes?: number | null;
}
export interface FoodCampaign extends CampaignDraft {
  id: string; enabled: boolean; nextRunAt: string | null; lastQueuedAt: string | null; updatedAt: string; revision: number;
}
export type StudioQueueKind = 'collect' | 'refresh' | 'extract';
export interface StudioQueueJob {
  id: string; campaignId: string | null; kind: StudioQueueKind; attempts: number; state: 'queued' | 'running' |
    'completed' | 'blocked' | 'failed' | 'cancelled';
  resultCode: string | null; createdAt: string; updatedAt: string; nextAt: string; label: string;
  sourceId: string | null; collectorJobId: string | null; extractionJobId: string | null; scheduled: boolean;
}
export interface StudioQueueEvent { queueId: string; action: string; code: string | null; at: string }
export const recheckFields = ['price','hours','address','businessStatus'] as const;
export type RecheckField = (typeof recheckFields)[number];
export interface FoodRecheck {
  id: string; placeId: string; caseId: string | null; name: string; field: RecheckField;
  reason: 'age' | 'source_changed'; state: 'open' | 'verified' | 'dismissed'; previousAt: string;
  createdAt: string; note: string | null;
}
export interface FoodAutomationOverview {
  schedulerEnabled: boolean; aiConfigured: boolean; areas: string[];
  budgets: { webPerDay: number; aiPerDay: number; webUsedToday: number; aiUsedToday: number; workerConcurrency: number };
  providers: CollectorProvider[]; keywords: DiscoveryKeyword[];
  campaigns: FoodCampaign[]; queue: StudioQueueJob[]; events: StudioQueueEvent[];
  rechecks: FoodRecheck[];
}
