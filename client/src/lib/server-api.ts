import 'server-only';
import { cookies } from 'next/headers';

/** Server-side (React Server Components): talks to Express directly. */
export const API_URL = process.env.API_URL || 'http://localhost:4000';

export async function serverGet<T>(path: string, revalidate = 60): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}/api${path}`, { next: { revalidate, tags: ['content'] } });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`API ${res.status} on ${path}`);
    return (await res.json()) as T;
  } catch (err) {
    // Keep pages rendering (with empty states) if the API is down, e.g. during a build.
    console.error('[serverGet]', path, (err as Error).message);
    return null;
  }
}

/** Server-side fetch that forwards the admin's login cookie and skips the cache (draft previews). */
export async function serverGetAsAdmin<T>(path: string): Promise<T | null> {
  const cookieHeader = (await cookies()).toString();
  try {
    const res = await fetch(`${API_URL}/api${path}`, { cache: 'no-store', headers: { cookie: cookieHeader } });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

