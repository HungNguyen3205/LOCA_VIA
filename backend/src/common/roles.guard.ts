import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Role } from '@locavia/shared';
import { ROLES_KEY } from './roles.decorator';

/** RBAC phía server: route gắn @Roles(...) chỉ cho vai trò tương ứng (user lấy từ JWT – AuthGuard chạy trước). */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(ctx: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [ctx.getHandler(), ctx.getClass()]);
    if (!required?.length) return true;
    const user = ctx.switchToHttp().getRequest().user as { role?: Role } | undefined;
    if (user?.role && required.includes(user.role)) return true;
    throw new ForbiddenException('FORBIDDEN');
  }
}
