export const sourcePlatforms = ['facebook', 'tiktok', 'website', 'rss', 'manual'] as const;
export type SourcePlatform = (typeof sourcePlatforms)[number];
export const collectionStatuses = [
  'queued', 'collecting', 'collected', 'partial', 'requires_manual_input',
  'permission_required', 'unsupported', 'failed', 'cancelled',
] as const;
export type CollectionStatus = (typeof collectionStatuses)[number];
export const relevanceDimensions = [
  'regionalCuisine', 'localOwnership', 'communityRelevance',
  'foodTradition', 'affordability', 'longstanding',
] as const;
export type RelevanceDimension = (typeof relevanceDimensions)[number];
export type RelevanceClass = 'unknown' | 'low' | 'medium' | 'high';

export interface LocalRelevanceAssessment {
  score: number | null;
  classification: RelevanceClass;
  reasons: RelevanceDimension[];
  evidence: Partial<Record<RelevanceDimension, string>>;
  missingEvidence: RelevanceDimension[];
  assessedAt: string;
}

export const sourcePermissions = ['reference', 'storage', 'ai', 'publication'] as const;
export type SourcePermission = (typeof sourcePermissions)[number];
export type PermissionDecision = 'unknown' | 'allowed' | 'restricted';

export interface SourceRights {
  reference: PermissionDecision;
  storage: PermissionDecision;
  ai: PermissionDecision;
  publication: PermissionDecision;
  basis?: string;
  retentionUntil?: string;
}

export interface SourceReference {
  platform: SourcePlatform;
  canonicalUrl?: string;
  externalContentId?: string;
}

export interface SourceContent {
  title?: string;
  rawText?: string;
  cleanedText?: string;
  transcript?: string;
  notes?: string;
  pageReference?: string;
  placeNames?: string[];
  dishes?: string[];
  priceNotes?: string;
  hashtags?: string[];
  publishedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface RawCollection extends SourceReference, SourceContent {
  id: string;
  originalUrl?: string;
  collectionMethod: 'manual' | 'website' | 'rss';
  collectionStatus: 'collected' | 'partial';
  rights: SourceRights;
  rightsUpdatedAt: string;
  providerAiRestricted?: boolean;
  collectedAt: string;
  localRelevance: LocalRelevanceAssessment;
  aiReady: boolean;
  keywordIds: string[];
}

export interface FoodExtractionInput {
  sourceId: string;
  platform: SourcePlatform;
  sourceUrl?: string;
  title?: string;
  cleanedText?: string;
  transcript?: string;
  observations?: Pick<SourceContent, 'placeNames' | 'dishes' | 'priceNotes' | 'notes'>;
  hashtags?: string[];
  collectedAt: string;
  metadata?: Record<string, unknown>;
  localRelevanceEvidence?: LocalRelevanceAssessment['evidence'];
  aiProcessingAllowed: true;
}

export interface CollectionJob extends SourceReference {
  id: string;
  sourceId?: string;
  originalUrl?: string;
  title?: string;
  status: CollectionStatus;
  accessStatus: 'manual' | 'authorized' | 'permission_required' | 'unsupported';
  errorCode?: string;
  attempts: number;
  canRetry: boolean;
  canCancel: boolean;
  canRun: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CollectionPreviewRow extends Partial<SourceReference> {
  input: string;
  line: number;
  disposition: 'invalid' | 'duplicate' | 'manual' | 'automatic' | 'permission_required' | 'unsupported';
}

export interface CollectionPreview {
  rows: CollectionPreviewRow[];
  total: number;
  valid: number;
  invalid: number;
  duplicate: number;
  manual: number;
  automatic: number;
  token: string;
}

export interface CollectorProvider {
  id: SourcePlatform;
  inputs: Array<'url' | 'text' | 'feed'>;
  status: 'available' | 'not_configured' | 'manual_only';
  capabilities: Array<'manual' | 'automatic' | 'discovery_link'>;
  authorization: 'source_rights' | 'allowlist_and_rights' | 'platform_approval_and_rights';
}

export const discoveryGroups = ['local', 'dish', 'time', 'area'] as const;
export type DiscoveryGroup = (typeof discoveryGroups)[number];
export interface DiscoveryKeyword {
  id: string;
  text: string;
  group: DiscoveryGroup;
  area?: string;
  category?: string;
  active: boolean;
  sourceCount: number;
  lastCollectedAt?: string;
}

export interface CollectorPage<T> {
  items: T[];
  nextOffset: number | null;
}
