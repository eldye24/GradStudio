export const AUTH_STORAGE_KEY = 'gradstudio_auth';

export function readStoredAuth() {
  try {
    const auth = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY));
    const user = auth?.user;
    if (
      typeof auth?.token === 'string' &&
      auth.token &&
      typeof user?.id === 'string' &&
      typeof user.name === 'string' &&
      typeof user.role === 'string'
    ) {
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
    super(error?.message ?? 'Request failed');
    this.name = 'ApiError';
    this.status = status;
    this.code = error?.code;
    this.details = error?.details ?? [];
    this.body = body;
  }
}

export const previewImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const previewPath =
  /^\/api\/bookings\/((?:[\w.~!'()*-]|%[\da-fA-F]{2})+)\/previews\/((?:[\w.~!'()*-]|%[\da-fA-F]{2})+)$/;

function isPreviewPath(path) {
  const match = previewPath.exec(path);
  if (!match || match[0] !== path) return false;
  return match.slice(1).every((segment) => {
    const id = decodeURIComponent(segment);
    return (
      id.trim() &&
      id !== '.' &&
      id !== '..' &&
      !/[/\\]/.test(id) &&
      !id.includes('\0')
    );
  });
}

export async function apiFetch(path, options = {}) {
  const preview = options.responseType === 'preview';
  const archive = options.responseType === 'archive';
  if (archive) {
    const parts = path.split('/');
    if (
      parts.length !== 6 ||
      parts[4] !== 'final-delivery' ||
      parts[5] !== 'archive' ||
      !isPreviewPath(parts.slice(0, 4).join('/') + '/previews/archive')
    )
      throw new TypeError('Invalid private archive URL');
  }
  if (preview && !isPreviewPath(path))
    throw new TypeError('Invalid private preview URL');
  const url = path.startsWith('/api/') ? path : `/api${path}`;
  const pathname = url.split('?')[0];
  const {
    auth = pathname !== '/api/auth/login',
    body,
    token,
    responseType,
    ...init
  } = options;
  const headers = new Headers(init.headers);
  const requestToken = auth ? (token ?? readStoredAuth()?.token) : undefined;
  if (requestToken) headers.set('Authorization', `Bearer ${requestToken}`);
  if (!auth) headers.delete('Authorization');

  const isJsonBody =
    body != null &&
    (Array.isArray(body) || Object.getPrototypeOf(body) === Object.prototype);
  if (isJsonBody && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');

  const res = await fetch(url, {
    ...init,
    ...((preview || archive) && { method: 'GET', redirect: 'error' }),
    headers,
    body: isJsonBody ? JSON.stringify(body) : body,
  });

  if (res.ok && (responseType === 'preview' || responseType === 'archive')) {
    const type = res.headers
      .get('Content-Type')
      ?.split(';')[0]
      .trim()
      .toLowerCase();
    if (
      !(archive ? type === 'application/zip' : previewImageTypes.includes(type))
    )
      throw new TypeError('Invalid private file type');
    return res.blob();
  }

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
