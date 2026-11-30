import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';
import { API_URL } from '@/lib/server-api';

/**
 * POST /api/revalidate — called by the admin panel after saving content so the
 * cached public pages update immediately. Only works for a logged-in admin.
 */
export async function POST(req: NextRequest) {
  const me = await fetch(`${API_URL}/api/auth/me`, { headers: { cookie: req.headers.get('cookie') || '' }, cache: 'no-store' });
  if (!me.ok) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  revalidatePath('/', 'layout');
  return NextResponse.json({ revalidated: true });
}
