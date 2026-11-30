export interface CheckInRequest {
  placeId: string;
  lat: number;
  lng: number;
  /** Độ chính xác do thiết bị trả về (mét) */
  accuracy: number;
}

export interface CheckInResult {
  ok: boolean;
  checkInId?: string;
  distanceMeters?: number;
  reason?: 'TOO_FAR' | 'LOW_ACCURACY' | 'PLACE_NOT_FOUND';
}
