export const AUTH_STORAGE_KEY = 'gradstudio_auth';

export function readStoredAuth() {
  try {
    const auth = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY));
    const user = auth?.user;
    if (typeof auth?.token === 'string' && auth.token &&
        typeof user?.id === 'string' && typeof user.name === 'string' &&
        typeof user.role === 'string') {
      return auth;
    }
  } catch {
    // A missing or unreadable session is treated as signed out.
  }
  return null;
}

export class ApiError extends Error {
  constructor(status, body) {
    const error = body?.error;
    super(error?.message ?? "Request failed");
    this.name = "ApiError";
    this.status = status;
    this.code = error?.code;
    this.details = error?.details ?? [];
    this.body = body;
  }
}

export async function apiFetch(path, options = {}) {
  const url = path.startsWith('/api/') ? path : `/api${path}`;
  const pathname = url.split('?')[0];
  const { auth = pathname !== '/api/auth/login', body, token, ...init } = options;
  const headers = new Headers(init.headers);
  const requestToken = auth ? token ?? readStoredAuth()?.token : undefined;
  if (requestToken) headers.set('Authorization', `Bearer ${requestToken}`);
  if (!auth) headers.delete('Authorization');

  const isJsonBody = body != null && (
    Array.isArray(body) || Object.getPrototypeOf(body) === Object.prototype
  );
  if (isJsonBody && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

  const res = await fetch(url, {
    ...init,
    headers,
    body: isJsonBody ? JSON.stringify(body) : body,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // một số response có thể rỗng (vd 204)
  }

  if (!res.ok) {
    const error = new ApiError(res.status, data);
    // Sign-out already cleared its session. A late response must not clear a new login.
    if (res.status === 401 && pathname !== '/api/auth/logout') {
      apiFetch.onUnauthorized?.(error, requestToken);
    }
    throw error;
  }
  return data;
}
