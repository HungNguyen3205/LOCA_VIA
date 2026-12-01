import { ContentStatus } from '../enums';

export type ValidationSeverity = 'error' | 'warning';

export interface ImportValidationIssue {
  rowNumber: number;
  field: string;
  code: string;
  severity: ValidationSeverity;
  message: string;
  suggestion?: string;
}

export interface NormalizedPlaceCandidate {
  rowNumber: number;
  name: string;
  nameEn?: string | null;
  address: string;
  district?: string | null;
  lat: number | null;
  lng: number | null;
  dishType?: string | null;
  iconKey?: string | null;
  priceMinVnd: number | null;
  priceMaxVnd: number | null;
  openingHours?: string | null;
  description?: string | null;
  signatureDishes: string[];
  source?: string | null;
  sourceUrl?: string | null;
  completenessScore: number;
  missingFields: string[];
  issues: ImportValidationIssue[];
  duplicateSuspectOfRow?: number | null;
  rowStatus: 'valid' | 'warning' | 'error';
  raw: Record<string, string>;
}

export interface ImportDryRunRequest {
  fileName: string;
  fileType: 'csv' | 'json';
  content: string;
}

export interface ImportDryRunResponse {
  previewToken: string;
  fileName: string;
  fileType: 'csv' | 'json';
  totalRows: number;
  validRows: number;
  warningRows: number;
  errorRows: number;
  duplicateSuspectRows: number;
  eligibleForReviewRows: number;
  rows: NormalizedPlaceCandidate[];
  issues: ImportValidationIssue[];
  confirmSupported: boolean;
  confirmBlockedReason?: string;
}

export interface ImportJobRecord {
  id: string;
  fileName: string;
  createdBy: string;
  totalRows: number | null;
  okRows: number | null;
  errors: ImportValidationIssue[] | null;
  createdAt: string;
}

export interface PlaceSubmissionRecord {
  id: string;
  submittedBy?: string | null;
  payload: Record<string, unknown>;
  status: ContentStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  createdAt: string;
}

export interface ModerationQueueRecord {
  id: string;
  targetType: 'place' | 'feedback' | 'media' | 'submission';
  targetId: string;
  title: string;
  status: ContentStatus;
  createdAt: string;
}
