import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './public.decorator';
import type { RequestUser } from './current-user.decorator';

export const AUTH_COOKIE = 'locavia_token';

/**
 * Xác thực mặc định cho MỌI route (trừ route gắn @Public()).
 * Token lấy từ cookie httpOnly `locavia_token` (trình duyệt) hoặc header `Authorization: Bearer` (kiểm thử/API).
 * Route @Public vẫn đọc token nếu có (để biết ai đang xem) nhưng không bắt buộc.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    if (ctx.getType() !== 'http') return true;
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [ctx.getHandler(), ctx.getClass()]);
    const req = ctx.switchToHttp().getRequest<Request & { user?: RequestUser }>();
    const token = extractToken(req);
    if (token) {
      try {
        const payload = await this.jwt.verifyAsync<{ sub: string; role: RequestUser['role'] }>(token);
        req.user = { id: payload.sub, role: payload.role };
      } catch {
        // token hết hạn / sai → coi như chưa đăng nhập
      }
    }
    if (isPublic || req.user) return true;
    throw new UnauthorizedException('LOGIN_REQUIRED');
  }
}

function extractToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  const cookie = (req as Request & { cookies?: Record<string, string> }).cookies?.[AUTH_COOKIE];
  return cookie || null;
}
