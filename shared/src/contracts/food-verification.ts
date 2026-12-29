import type { LocalRelevanceAssessment, SourcePlatform } from './collector';
import { relevanceDimensions } from './collector';
import type { FieldEvidence } from './extraction';
import type { GeoPoint, OpeningHours } from './places';
import type { ContentStatus } from '../enums';

export const foodFields = ['name', 'address', 'coordinates', 'district', 'category', 'price', 'hours', 'menu',
  'businessStatus', ...relevanceDimensions] as const;
export type FoodField = (typeof foodFields)[number];
export const foodSourceRelations = ['same_place', 'different_branch', 'unrelated'] as const;
export type FoodSourceRelation = (typeof foodSourceRelations)[number];
export const foodRequiredFields = ['name', 'address', 'coordinates'] as const;
export const businessStates = ['open', 'temporarily_closed', 'permanently_closed'] as const;

export interface VerifiedMenuItem { name: string; priceVnd: number | null; isSignature: boolean }
export type FoodFactValue = string | GeoPoint | OpeningHours | { minVnd: number | null; maxVnd: number | null } | VerifiedMenuItem[];
export interface FoodCaseSummary {
  id: string;
  name: string | null;
  suggestedName?: string | null;
  address: string | null;
  status: ContentStatus;
  revision: number;
  createdAt: string;
  placeId: string | null;
  matchedPlaceId: string | null;
  placePublished: boolean;
  verifiedFields: number;
}
export interface FoodSourceComparison {
  id: string;
  observedCaseId: string | null;
  relation: FoodSourceRelation;
  platform: SourcePlatform;
  url: string | null;
  title: string | null;
  available: boolean;
  publishable: boolean;
  publishedAt: string | null;
  collectedAt: string;
  linkedAt: string;
  claims: Record<string, string | null>;
  evidence: FieldEvidence[];
  conflicts: string[];
}
export interface FoodFact {
  field: FoodField;
  decision: 'verified' | 'disputed' | 'unknown';
  value: FoodFactValue | null;
  sourceId: string | null;
  note: string;
  verifiedAt: string;
  available: boolean;
}
export interface FoodMatch {
  kind: 'submission' | 'place';
  id: string;
  name: string;
  address: string | null;
  district: string | null;
  distanceMeters: number | null;
  comparison: 'strong' | 'potential' | 'possible_branch';
  signals: Array<'name' | 'address' | 'nearby' | 'distance_conflict' | 'address_conflict'>;
  relation?: FoodSourceRelation;
  sourceId?: string | null;
  placeDecision?: 'attach' | 'distinct';
}
export interface FoodCaseDetail extends FoodCaseSummary {
  sources: FoodSourceComparison[];
  facts: FoodFact[];
  matches: FoodMatch[];
  missingFields: FoodField[];
  conflictingFields: FoodField[];
  completeness: number;
  localRelevance: LocalRelevanceAssessment;
  timeline: Array<{ action: string; note: string | null; at: string; details: { sourceId?: string; placeId?: string; field?: FoodField } }>;
}
export interface FoodSourceLinkRequest {
  revision: number;
  sourceId: string;
  observedCaseId?: string;
  relation: FoodSourceRelation;
  note: string;
}
export interface FoodVerificationRequest {
  revision: number;
  field: FoodField;
  decision: FoodFact['decision'];
  sourceId?: string;
  value?: FoodFactValue;
  note: string;
}
export interface FoodReviewDecisionRequest {
  revision: number;
  decision: 'approve' | 'return' | 'reject';
  note: string;
}
