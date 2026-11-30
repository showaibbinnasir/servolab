/** Browser-side: relative /api/* calls go through the Next.js rewrite to Express. */
export class ApiError extends Error {
  status: number;
  details?: Record<string, string>;
  constructor(message: string, status: number, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export async function api<T = unknown>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: options.method || (options.body ? 'POST' : 'GET'),
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
    credentials: 'include',
    signal: options.signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error || `Request failed (${res.status})`, res.status, data.details);
  return data as T;
}

/** Ask Next.js to refresh cached public pages after the admin changes content. */
export async function revalidateSite() {
  try {
    await fetch('/api/revalidate', { method: 'POST', credentials: 'include' });
  } catch {
    /* pages still refresh on their own within 60s */
  }
}
