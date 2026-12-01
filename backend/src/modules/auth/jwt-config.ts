import { Logger } from '@nestjs/common';

export const JWT_TTL_SECONDS = 7 * 24 * 3600;

/**
 * Production bắt buộc có JWT_SECRET. Dev dùng khoá cố định (kèm cảnh báo) để không mất phiên
 * mỗi lần backend tự khởi động lại trong chế độ watch.
 */
export function jwtSecret(): string {
  const s = process.env.JWT_SECRET;
  if (s && s !== 'change-me') return s;
  if (process.env.NODE_ENV === 'production') throw new Error('JWT_SECRET chưa được đặt (bắt buộc ở production)');
  new Logger('Auth').warn('JWT_SECRET chưa đặt – đang dùng khoá dev, KHÔNG dùng cho production');
  return 'locavia-dev-only-secret';
}
