import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Role } from '@locavia/shared';

export interface RequestUser {
  id: string;
  role: Role;
}

/** Người dùng đã xác thực (do AuthGuard gắn vào request) */
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext): RequestUser => ctx.switchToHttp().getRequest().user);
