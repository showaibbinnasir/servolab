'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { cx } from '@/lib/format';
import type { Admin } from '@/lib/types';
import { Icon, Logo } from '@/components/Icon';

type Toast = { id: number; text: string; tone: 'ok' | 'error' };
const AdminCtx = createContext<{ admin: Admin | null; toast: (text: string, tone?: Toast['tone']) => void }>({ admin: null, toast: () => {} });
export const useAdmin = () => useContext(AdminCtx);

const NAV = [
  { href: '/admin', label: 'Dashboard', icon: 'dashboard', exact: true },
  { href: '/admin/guides', label: 'Guides', icon: 'book' },
  { href: '/admin/projects', label: 'Projects', icon: 'layers' },
  { href: '/admin/components', label: 'Components', icon: 'chip' },
  { href: '/admin/requests', label: 'Requests', icon: 'inbox' },
  { href: '/admin/help', label: 'Stuck reports', icon: 'wrench' },
  { href: '/admin/settings', label: 'Homepage', icon: 'video' },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<Admin | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    api<{ admin: Admin }>('/auth/me')
      .then((r) => setAdmin(r.admin))
      .catch(() => router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => setMenuOpen(false), [pathname]);

  const toast = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
  }, []);

  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/admin/login');
  }

  if (!admin) {
    return <div className="flex min-h-screen items-center justify-center font-mono text-sm text-muted">Checking your session…</div>;
  }

  return (
    <AdminCtx.Provider value={{ admin, toast }}>
      <div className="min-h-screen bg-paper lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
        <aside className={cx('border-r border-edge bg-night/90 text-[#e9e7e0] backdrop-blur-sm lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col', menuOpen ? 'flex flex-col' : 'hidden')}>
          <div className="flex items-center justify-between px-5 py-5">
            <Link href="/admin"><Logo dark /></Link>
          </div>
          <nav aria-label="Admin" className="flex flex-col gap-1 px-3">
            {NAV.map((n) => {
              const active = n.exact ? pathname === n.href : pathname.startsWith(n.href);
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  aria-current={active ? 'page' : undefined}
                  className={cx('flex items-center gap-3 rounded-md px-3 py-2.5 text-[15px] font-medium', active ? 'bg-accent text-ink' : 'hover:bg-edge')}
                >
                  <Icon name={n.icon} size={18} /> {n.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-6 px-3">
            <Link href="/admin/guides/new" className="btn-primary w-full"><Icon name="plus" size={16} /> New guide</Link>
          </div>
          <div className="mt-auto flex flex-col gap-1 border-t border-edge p-3">
            <Link href="/" target="_blank" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-soft hover:bg-edge hover:text-white">
              <Icon name="external" size={16} /> View site
            </Link>
            <button onClick={logout} className="flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-soft hover:bg-edge hover:text-white">
              <Icon name="logout" size={16} /> Log out
            </button>
            <p className="truncate px-3 pt-2 font-mono text-[11px] text-soft">{admin.email}</p>
          </div>
        </aside>

        <div className="min-w-0">
          <div className="flex items-center justify-between border-b border-edge bg-night px-4 py-3 lg:hidden">
            <Logo dark />
            <button className="rounded p-2 text-white hover:bg-edge" aria-label="Toggle menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
              <Icon name={menuOpen ? 'x' : 'menu'} size={22} />
            </button>
          </div>
          {children}
        </div>
      </div>

      <div aria-live="polite" className="fixed right-4 bottom-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cx('card flex items-center gap-2 px-4 py-3 text-sm font-semibold shadow-[4px_4px_0_var(--color-ink)]', t.tone === 'error' ? 'border-danger text-danger' : 'text-ink')}
          >
            <Icon name={t.tone === 'error' ? 'x' : 'check'} size={16} /> {t.text}
          </div>
        ))}
      </div>
    </AdminCtx.Provider>
  );
}

export function AdminPage({ title, eyebrow, actions, children }: { title: string; eyebrow?: string; actions?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="px-4 py-8 sm:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && <span className="eyebrow">{eyebrow}</span>}
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{title}</h1>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}
