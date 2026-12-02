const BASE = "/api";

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

export async function apiFetch(path, { method = "GET", body, token, signal } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // một số response có thể rỗng (vd 204)
  }

  if (!res.ok) {
    throw new ApiError(res.status, data);
  }
  return data;
}
