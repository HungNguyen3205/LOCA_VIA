/**
 * Ngưỡng check-in (đọc từ biến môi trường mỗi lần để dễ chỉnh/kiểm thử).
 * - RULE-02: khoảng cách tới tọa độ quán ≤ CHECKIN_RADIUS_METERS (mặc định 50 m, tính cả biên) – kiểm tra bằng
 *   PostGIS ST_DWithin ở backend, không tin kết quả phía client.
 * - CHECKIN_MAX_ACCURACY_METERS: độ chính xác GPS kém hơn ngưỡng này → từ chối (mặc định 50 m).
 *   GIẢ ĐỊNH Alpha (OQ-04 chưa chốt): chưa có chống giả mạo vị trí; ngưỡng cần nhóm thử ngoài thực địa rồi chốt.
 * - RULE-03: KHÔNG lưu lat/lng vào database hoặc log; chỉ lưu khoảng cách + accuracy đã làm tròn.
 */
export function checkinRadius() {
  return clamp(Number(process.env.CHECKIN_RADIUS_METERS ?? 50), 5, 50); // không cho cấu hình vượt 50 m (RULE-02)
}

export function checkinMaxAccuracy() {
  return clamp(Number(process.env.CHECKIN_MAX_ACCURACY_METERS ?? 50), 5, 500);
}

/**
 * GIẢ ĐỊNH Alpha (chưa có trong tài liệu): cùng người + cùng quán trong khoảng này → trả lại check-in cũ thay vì tạo mới
 * (tránh bấm nhiều lần tạo nhiều lượt). Cửa sổ gửi feedback sau check-in: FEEDBACK_WINDOW_DAYS.
 */
export const CHECKIN_REUSE_MINUTES = 60;
export const FEEDBACK_WINDOW_DAYS = 7;

function clamp(n: number, lo: number, hi: number) {
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : hi;
}
