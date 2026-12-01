import type { CheckInRequest, CheckInResult } from '@locavia/shared';
import { api } from './client';

/** Gửi vị trí để backend kiểm tra ≤ 50 m (RULE-02). Backend không lưu toạ độ thô (RULE-03). */
export const createCheckIn = (body: CheckInRequest) => api<CheckInResult>('/checkins', { method: 'POST', body: JSON.stringify(body) });
