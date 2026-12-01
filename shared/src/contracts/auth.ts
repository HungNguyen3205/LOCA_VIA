import type { Role } from '../enums';

export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  role: Role;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}
