import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Giới hạn tần suất theo tài khoản (nếu đã đăng nhập) hoặc IP thật của người dùng.
 * Frontend proxy /api qua Next.js → IP lấy từ X-Forwarded-For (main.ts bật `trust proxy` cho loopback).
 */
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, any>): Promise<string> {
    if (req.user?.id) return `u:${req.user.id}`;
    return `ip:${req.ips?.[0] ?? req.ip}`;
  }
}
