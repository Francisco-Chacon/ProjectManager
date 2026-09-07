const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
};

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(status: number, message: string, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

// ── Token en memoria — nunca en localStorage ────────────────────────────────
// El token vive sólo en esta variable de módulo. Al refrescar la página queda
// vacío, pero el AuthGuard del backend lee la cookie HttpOnly automáticamente,
// por lo que la sesión se restaura sin necesidad de exponer el token al DOM.
let _inMemoryToken: string | null = null;

export function getToken(): string | null {
  return _inMemoryToken;
}

export function setToken(token: string) {
  _inMemoryToken = token;
}

export function removeToken() {
  _inMemoryToken = null;
}

interface JwtPayload {
  sub: string;
  email: string;
  roles: string[];
  organizationId: string;
  organizationName: string;
  exp: number;
  iat: number;
}

function parseJwt(token: string): JwtPayload | null {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    const decoded = atob(payload);
    return JSON.parse(decoded) as JwtPayload;
  } catch {
    return null;
  }
}

export function getJwtPayload(): JwtPayload | null {
  const token = getToken();
  if (!token) return null;
  return parseJwt(token);
}

let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

async function refreshToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const currentToken = getToken();
      if (!currentToken) return null;

      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ token: currentToken }),
      });

      if (!response.ok) return null;

      const data = await response.json();
      const newToken = data.token ?? data.accessToken ?? data.access_token;
      if (newToken) {
        setToken(newToken);
        return newToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      isRefreshing = false;
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

async function showToast(message: string, variant: 'default' | 'destructive' = 'destructive') {
  try {
    const { toast } = await import('@/hooks/use-toast');
    toast({
      title: variant === 'destructive' ? 'Error' : 'Aviso',
      description: message,
      variant,
    });
  } catch {
    // toast system not available (SSR or not mounted)
  }
}

export async function apiClient<T = unknown>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const token = getToken();
  // Endpoints públicos que no requieren token (login, recovery).
  const PUBLIC_PATHS = ['/auth/login', '/auth/forgot-password', '/auth/reset-password'];
  const isPublic = PUBLIC_PATHS.some((p) => endpoint.includes(p));

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  // Adjuntar Bearer sólo si tenemos el token en memoria.
  // Si no hay token, `credentials: "include"` envía la cookie HttpOnly y el
  // AuthGuard del backend la valida directamente — sin exponer el token al JS.
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const makeRequest = () => {
    const isFormData =
      typeof options.body === 'object' && options.body !== null && 'append' in options.body;
    const reqHeaders = { ...headers };
    if (isFormData) {
      delete reqHeaders['Content-Type'];
    }
    return fetch(`${API_BASE_URL}${endpoint}`, {
      ...(options as RequestInit),
      headers: reqHeaders,
      credentials: 'include',
      body: isFormData
        ? (options.body as BodyInit)
        : options.body
          ? JSON.stringify(options.body)
          : undefined,
    });
  };

  let response = await makeRequest();

  if (response.status === 401 && !isPublic) {
    const isLoginPage = typeof window !== 'undefined' && window.location.pathname === '/login';

    if (token && !isRefreshing) {
      const newToken = await refreshToken();
      if (newToken) {
        headers['Authorization'] = `Bearer ${newToken}`;
        response = await makeRequest();
      } else {
        removeToken();
        if (!isLoginPage && typeof window !== 'undefined') {
          window.location.href = '/login';
        }
        throw new ApiError(401, 'Sesión expirada. Redirigiendo al login.');
      }
    } else if (!token) {
      // Sin token en memoria y sin cookie válida → redirigir al login
      if (!isLoginPage && typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      throw new ApiError(401, 'No autenticado');
    }
  }

  if (response.status === 403) {
    await showToast('No tenés permisos para realizar esta acción.');
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data?.message ?? data?.error ?? response.statusText, data);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  get: <T = unknown>(endpoint: string, options?: RequestOptions) =>
    apiClient<T>(endpoint, { ...options, method: 'GET' }),

  post: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiClient<T>(endpoint, { ...options, method: 'POST', body }),

  patch: <T = unknown>(endpoint: string, body?: unknown, options?: RequestOptions) =>
    apiClient<T>(endpoint, { ...options, method: 'PATCH', body }),

  delete: <T = unknown>(endpoint: string, options?: RequestOptions) =>
    apiClient<T>(endpoint, { ...options, method: 'DELETE' }),
};

export async function uploadFile<T = unknown>(
  endpoint: string,
  file: File,
  fieldName = 'file',
): Promise<T> {
  const token = getToken();
  const formData = new FormData();
  formData.append(fieldName, file);

  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const makeRequest = () =>
    fetch(`${API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers,
      credentials: 'include',
      body: formData,
    });

  let response = await makeRequest();

  if (response.status === 401 && token && !isRefreshing) {
    const newToken = await refreshToken();
    if (newToken) {
      headers['Authorization'] = `Bearer ${newToken}`;
      response = await makeRequest();
    } else {
      removeToken();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
      throw new ApiError(401, 'Sesión expirada. Redirigiendo al login.');
    }
  }

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(response.status, data?.message ?? data?.error ?? response.statusText, data);
  }

  return response.json() as Promise<T>;
}
