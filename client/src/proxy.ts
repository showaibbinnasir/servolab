import { NextResponse, type NextRequest } from 'next/server';

/**
 * 1. /api/* calls are forwarded to Express (see next.config.ts rewrites). Here we
 *    attach the visitor's real IP plus the shared PROXY_SECRET, so the API's rate
 *    limits apply per visitor instead of to the whole site at once.
 * 2. /admin pages: no login cookie → go to the login screen. (The API still checks
 *    the token on every admin request; this only avoids flashing admin screens.)
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname.startsWith('/api/')) {
    const headers = new Headers(request.headers);
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || '';
    if (ip) headers.set('x-client-ip', ip);
    if (process.env.PROXY_SECRET) headers.set('x-proxy-secret', process.env.PROXY_SECRET);
    return NextResponse.next({ request: { headers } });
  }

  if (pathname === '/admin/login') return NextResponse.next();
  if (!request.cookies.get('sl_token')) {
    const url = new URL('/admin/login', request.url);
    url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*', '/api/:path*'] };
