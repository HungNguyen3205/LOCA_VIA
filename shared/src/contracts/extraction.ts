import type { LocalRelevanceAssessment } from './collector';
import type { NormalizedPlaceCandidate } from './data-studio';

export const extractionFields = [
  'name', 'aliases', 'category', 'dishes', 'description', 'address', 'ward', 'area',
  'coordinates', 'phone', 'hours', 'price',
] as const;
export type ExtractionField = (typeof extractionFields)[number];
export const evidenceKinds = ['explicit', 'ambiguous', 'inferred'] as const;
export type EvidenceKind = (typeof evidenceKinds)[number];

export interface FieldEvidence {
  field: ExtractionField | `menu.${number}` | `local.${string}`;
  sourceId: string;
  segment: string;
  excerpt: string;
  kind: EvidenceKind;
  verificationRequired: true;
}

export interface ExtractedPrice {
  text: string;
  minVnd: number | null;
  maxVnd: number | null;
  basis: 'unspecified' | 'dish' | 'person' | 'promotion';
  currency: 'VND';
}

export interface ExtractedMenuItem {
  name: string;
  price: ExtractedPrice | null;
}

export interface ExtractionDraft {
  fields: Record<ExtractionField, string | null>;
  menu: ExtractedMenuItem[];
  verificationFields: ExtractionField[];
}

export interface ExtractedCandidate {
  id: string;
  suggestedName?: string;
  original: ExtractionDraft;
  edited: ExtractionDraft | null;
  editedAt: string | null;
  evidence: FieldEvidence[];
  extractionMethod?: 'source-address-line';
  conflictingFields: ExtractionField[];
  localRelevance: LocalRelevanceAssessment;
  normalized: NormalizedPlaceCandidate;
  duplicates: Array<{ id: string; name: string; address: string; match: 'potential' | 'strong' }>;
  canSubmit: boolean;
  submissionId: string | null;
}

export interface ExtractionCapabilities {
  provider: 'openai-compatible';
  configured: boolean;
  text: boolean;
  structured: boolean;
  image: boolean;
  maxImageBytes?: number;
  maxInputChars: number;
  maxCandidates: number;
}

export interface ExtractionJob {
  id: string;
  sourceId: string;
  status: 'processing' | 'completed' | 'insufficient' | 'failed' | 'permission_required';
  model: string;
  promptVersion: string;
  schemaVersion: string;
  attempts: number;
  candidateCount: number;
  errorCode: string | null;
  retryable: boolean;
  manualRetryable?: boolean;
  canReanalyze?: boolean;
  imageInput?: boolean;
  createdAt: string;
  startedAt: string;
  completedAt: string | null;
  usage: { inputTokens: number; outputTokens: number } | null;
}

export interface FoodExtractionResult extends ExtractionJob {
  candidates: ExtractedCandidate[];
}
