'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthUser, LoginRequest, RegisterRequest } from '@locavia/shared';
import { api } from './api/client';

interface AuthState {
  /** undefined = đang kiểm tra; null = chưa đăng nhập */
  user: AuthUser | null | undefined;
  login: (body: LoginRequest) => Promise<AuthUser>;
  register: (body: RegisterRequest) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/**
 * Phiên đăng nhập: token nằm trong cookie httpOnly (JS không đọc được), giao diện chỉ hỏi /api/auth/me.
 * Quyền thật luôn do backend kiểm tra – state này chỉ để hiện/ẩn nút.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  const refresh = useCallback(async () => {
    try {
      setUser(await api<AuthUser>('/auth/me'));
    } catch {
      // 401 hoặc lỗi mạng/máy chủ → coi như chưa đăng nhập; màn cần đăng nhập sẽ tự báo khi gọi API
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo<AuthState>(
    () => ({
      user,
      refresh,
      login: async (body) => {
        const r = await api<{ user: AuthUser }>('/auth/login', { method: 'POST', body: JSON.stringify(body) });
        setUser(r.user);
        return r.user;
      },
      register: async (body) => {
        const r = await api<{ user: AuthUser }>('/auth/register', { method: 'POST', body: JSON.stringify(body) });
        setUser(r.user);
        return r.user;
      },
      logout: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => {});
        setUser(null);
      },
    }),
    [user, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải nằm trong <AuthProvider>');
  return ctx;
}
