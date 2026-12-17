/**
 * Lỗi gọi API có phân loại để giao diện hiện đúng trạng thái:
 * - status 0      → mất mạng / không tới được máy chủ
 * - 401           → cần đăng nhập
 * - 422/403/409…  → lỗi nghiệp vụ, `code` lấy từ body (vd TOO_FAR, VALID_CHECKIN_REQUIRED)
 * - 5xx           → máy chủ / database lỗi (KHÔNG coi là "không có dữ liệu")
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    readonly body: unknown,
  ) {
    super(`API ${status}${code ? ` ${code}` : ''}`);
  }

  get isNetwork() {
    return this.status === 0;
  }
  get isServer() {
    return this.status >= 500;
  }
}

/** Gọi backend qua proxy /api của Next.js (xem next.config.ts). Cookie đăng nhập httpOnly tự gửi kèm. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { ...(init?.body instanceof FormData ? {} : { 'content-type': 'application/json' }), ...(init?.headers ?? {}) },
      credentials: 'include',
    });
  } catch {
    throw new ApiError(0, 'NETWORK', null);
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, errorCode(body), body);
  return body as T;
}

/** NestJS trả { message: 'CODE' } hoặc { message: { reason } } hoặc { reason } */
function errorCode(body: unknown): string | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (typeof b.reason === 'string') return b.reason;
  if (typeof b.message === 'string') return b.message;
  return null;
}
