import type { RelevanceClass, RelevanceDimension } from './collector';
import type { FoodField } from './food-verification';

export interface FoodDiscoveryProfile {
  score: number | null;
  evidenceFields: number;
  evidenceSources: number;
  classification: RelevanceClass;
  regionalCuisine: 'documented' | 'unknown';
}
export interface FoodCoverageGroup {
  label: string | null;
  count: number;
  withPrice: number;
  withHours: number;
  withLocalEvidence: number;
}
export interface FoodIntelligenceOverview {
  total: number;
  managed: number;
  byDish: FoodCoverageGroup[];
  byArea: FoodCoverageGroup[];
  missing: Array<{ field: FoodField; count: number }>;
  stale: Array<{ field: FoodField; count: number }>;
  sources: Array<{ platform: string; count: number }>;
  legacyReferenceCount: number;
  relevance: Record<RelevanceClass,number>;
  opportunities: Array<{ area: string | null; field: FoodField; count: number }>;
  scoring: { weights: Record<RelevanceDimension,number>; threshold: number };
}
