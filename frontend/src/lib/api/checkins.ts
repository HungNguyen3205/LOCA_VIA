import type {
  CheckInHistoryItem,
  CheckInRequest,
  CheckInResult,
  CreateFeedbackRequest,
  FeedbackDto,
  ModerationDecision,
} from '@locavia/shared';
import { api } from './client';

/** Gửi vị trí để backend kiểm tra ≤ 50 m (RULE-02). Backend không lưu toạ độ (RULE-03). 422 → ApiError có code lý do */
export const createCheckIn = (body: CheckInRequest) => api<CheckInResult>('/checkins', { method: 'POST', body: JSON.stringify(body) });

export const fetchMyCheckIns = () => api<CheckInHistoryItem[]>('/checkins/me');

export const createFeedback = (body: CreateFeedbackRequest) => api<FeedbackDto>('/feedback', { method: 'POST', body: JSON.stringify(body) });

export const fetchMyFeedback = () => api<FeedbackDto[]>('/feedback/me');

// ===== Admin =====
export const fetchModerationFeedback = (status = 'PENDING') => api<FeedbackDto[]>(`/moderation/feedback?status=${status}`);

export const moderateFeedback = (id: string, body: ModerationDecision) =>
  api<{ id: string; status: string }>(`/moderation/feedback/${id}`, { method: 'POST', body: JSON.stringify(body) });
