export interface CheckInRequest {
  placeId: string;
  lat: number;
  lng: number;
  /** Độ chính xác do thiết bị trả về (mét). Toạ độ chỉ dùng để tính khoảng cách, KHÔNG được lưu (RULE-03) */
  accuracy: number;
}

export type CheckInFailReason = 'TOO_FAR' | 'LOW_ACCURACY' | 'PLACE_NOT_FOUND';

/** 201: check-in hợp lệ (server đã xác nhận). 422: `ok: false` + lý do */
export interface CheckInResult {
  ok: boolean;
  checkInId?: string;
  distanceMeters?: number;
  reason?: CheckInFailReason;
  /** Ngưỡng đang áp dụng, để giao diện giải thích */
  radiusMeters?: number;
  maxAccuracyMeters?: number;
  /** true nếu trả lại check-in hợp lệ gần đây thay vì tạo mới */
  reused?: boolean;
}

export interface CheckInHistoryItem {
  id: string;
  placeId: string;
  placeName: string;
  distanceMeters: number;
  createdAt: string;
  /** Feedback của check-in này (nếu đã gửi) */
  feedback: { id: string; status: string; rating: number } | null;
  /** Còn gửi feedback được không (chưa gửi + chưa quá hạn) */
  canReview: boolean;
}
