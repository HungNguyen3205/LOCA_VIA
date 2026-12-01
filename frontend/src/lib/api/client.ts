export class ApiRequestError extends Error {
  constructor(readonly status: number, path: string, readonly code?: string) {
    super('API ' + status + ': ' + path);
  }
}

/** Gọi backend qua proxy /api của Next.js (xem next.config.ts) */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch('/api' + path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    credentials: 'include',
  });
  if (!res.ok) {
    const body = await res.json().catch(() => undefined);
    const code = typeof body?.message === 'string' && /^[A-Z_]+$/.test(body.message) ? body.message : undefined;
    throw new ApiRequestError(res.status, path, code);
  }
  return res.json() as Promise<T>;
}
