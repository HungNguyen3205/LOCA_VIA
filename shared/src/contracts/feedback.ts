import { ContentStatus } from '../enums';

export interface CreateFeedbackRequest {
  checkInId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text?: string;
}

export interface UpdateFeedbackRequest {
  rating?: 1 | 2 | 3 | 4 | 5;
  text?: string;
}

/** Feedback công khai (đã duyệt) – không lộ email người viết */
export interface PublicFeedback {
  id: string;
  rating: number;
  text: string | null;
  authorName: string;
  createdAt: string;
}

/** Feedback của chính mình / admin xem */
export interface FeedbackDto {
  id: string;
  placeId: string;
  placeName: string;
  rating: number;
  text: string | null;
  status: ContentStatus;
  reviewNote: string | null;
  createdAt: string;
  /** Chỉ có khi admin xem */
  authorEmail?: string;
}

export interface ModerationDecision {
  action: 'approve' | 'reject';
  note?: string;
}
