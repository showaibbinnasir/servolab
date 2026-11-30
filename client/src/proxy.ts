import { NextResponse, type NextRequest } from 'next/server';

/**
 * Quick gate for /admin pages: no login cookie → go to the login screen.
 * (The Express API still verifies the token on every admin request; this only
 * avoids flashing admin screens to logged-out visitors.)
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === '/admin/login') return NextResponse.next();
  if (!request.cookies.get('sl_token')) {
    const url = new URL('/admin/login', request.url);
    url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
