'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon, Logo } from '@/components/Icon';
import { cx } from '@/lib/format';

const NAV = [
  { href: '/projects', label: 'Projects' },
  { href: '/guides', label: 'All guides' },
  { href: '/request', label: 'Request a guide' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');

  function onSearch(e: React.FormEvent) {
    e.preventDefault();
    setOpen(false);
    router.push(q.trim() ? `/guides?q=${encodeURIComponent(q.trim())}` : '/guides');
  }

  return (
    <header className="sticky top-0 z-40 border-b border-ink/10 bg-paper/90 backdrop-blur">
      <div className="container-x flex h-16 items-center gap-6">
        <Link href="/" aria-label="Servolab home" onClick={() => setOpen(false)}>
          <Logo />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                'rounded-md px-3 py-2 text-[15px] font-medium hover:bg-grid',
                pathname.startsWith(n.href) && 'bg-ink text-paper hover:bg-ink',
              )}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <form onSubmit={onSearch} role="search" className="ml-auto hidden w-72 items-center lg:flex">
          <label htmlFor="site-search" className="sr-only">Search guides</label>
          <div className="relative w-full">
            <Icon name="search" size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
            <input
              id="site-search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Try “uno l298n soccer”"
              className="input py-2 pl-9 text-sm"
            />
          </div>
        </form>
        <button
          className="btn-ghost ml-auto px-2 md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name={open ? 'x' : 'menu'} size={22} />
        </button>
      </div>
      {open && (
        <div className="border-t border-ink/10 bg-paper md:hidden">
          <div className="container-x flex flex-col gap-1 py-3">
            <form onSubmit={onSearch} role="search" className="mb-2">
              <label htmlFor="m-search" className="sr-only">Search guides</label>
              <input id="m-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search guides or parts" className="input" />
            </form>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="rounded-md px-3 py-3 font-medium hover:bg-grid">
                {n.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
