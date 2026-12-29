import type { FoodCaseSummary, FoodField } from './food-verification';
import type { GeoPoint } from './places';

export const publicationIssues = ['review_required','verified_name','verified_address','verified_coordinates',
  'publishable_source','existing_place','unresolved_match','closed_business'] as const;
export type PublicationIssue = (typeof publicationIssues)[number];
export interface FoodPublication {
  case: FoodCaseSummary;
  status: 'draft' | 'eligible' | 'published' | 'withdrawn' | 'blocked';
  issues: PublicationIssue[];
  location: GeoPoint | null;
  missingFields: FoodField[];
  publishableFields: FoodField[];
  sourceCount: number;
  publicUrlCount: number;
  updatedAt: string | null;
}
