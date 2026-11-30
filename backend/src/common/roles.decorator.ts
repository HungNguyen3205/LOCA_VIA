import { SetMetadata } from '@nestjs/common';
import type { Role } from '@locavia/shared';

export const ROLES_KEY = 'roles';
/** Gắn lên route admin: @Roles(Role.Admin) */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
