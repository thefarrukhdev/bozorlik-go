export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiClientConfig {
  baseUrl: string;
  getAccessToken: () => string | null;
  getRefreshToken?: () => string | null;
  onTokensUpdated?: (accessToken: string, refreshToken: string) => void;
  onUnauthorized?: () => void;
}

export function createApiClient(config: ApiClientConfig) {
  let refreshPromise: Promise<boolean> | null = null;

  async function tryRefresh(): Promise<boolean> {
    const refreshToken = config.getRefreshToken?.();
    if (!refreshToken) return false;
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
      try {
        const res = await fetch(`${config.baseUrl}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as {
          accessToken: string;
          refreshToken: string;
        };
        config.onTokensUpdated?.(data.accessToken, data.refreshToken);
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  }

  async function request<T>(
    path: string,
    init: RequestInit = {},
    retryOn401 = true,
  ): Promise<T> {
    const headers = new Headers(init.headers);
    const token = config.getAccessToken();
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    if (
      init.body &&
      !(init.body instanceof FormData) &&
      !headers.has('Content-Type')
    ) {
      headers.set('Content-Type', 'application/json');
    }

    const res = await fetch(`${config.baseUrl}${path}`, {
      ...init,
      headers,
    });

    if (res.status === 401 && retryOn401 && path !== '/auth/refresh') {
      const refreshed = await tryRefresh();
      if (refreshed) {
        return request<T>(path, init, false);
      }
      config.onUnauthorized?.();
    }

    if (!res.ok) {
      let message = `HTTP ${res.status}`;
      let details: unknown = undefined;
      try {
        const body = (await res.json()) as {
          message?: string | string[];
          error?: string;
        };
        details = body;
        if (Array.isArray(body.message)) {
          message = body.message.join(', ');
        } else if (body.message) {
          message = body.message;
        } else if (body.error) {
          message = body.error;
        }
      } catch {
        // non-JSON response
      }
      throw new ApiError(res.status, message, details);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    return (await res.json()) as T;
  }

  return {
    get: <T>(path: string) => request<T>(path, { method: 'GET' }),
    post: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: 'POST',
        body:
          body instanceof FormData
            ? body
            : body !== undefined
              ? JSON.stringify(body)
              : undefined,
      }),
    patch: <T>(path: string, body?: unknown) =>
      request<T>(path, {
        method: 'PATCH',
        body: body !== undefined ? JSON.stringify(body) : undefined,
      }),
    delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
  };
}
