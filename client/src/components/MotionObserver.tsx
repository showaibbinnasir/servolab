'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Scroll-reveal for content. Mark elements in markup:
 *   data-reveal           → the element fades up when it enters the screen
 *   data-reveal="stagger" → each direct child fades up, one after another
 *   data-reveal="each"    → each direct child reveals on its own as you reach it
 * Hiding only happens once <html> has the `motion-ready` class (set before paint
 * by a tiny inline script, skipped for reduced motion), and a CSS fallback shows
 * everything after a moment even if this script never runs.
 */
const STEP = 70; // ms between staggered children
const MAX_STAGGER = 8;

export function MotionObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    if (!root.classList.contains('motion-ready')) return;
    root.classList.add('motion-live'); // turns off the no-JS failsafe

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.setAttribute('data-in', '');
          io.unobserve(e.target);
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0 },
    );

    const prepare = (scope: ParentNode) => {
      scope.querySelectorAll<HTMLElement>('[data-reveal="stagger"]:not([data-reveal-done]), [data-reveal="each"]:not([data-reveal-done])').forEach((parent) => {
        parent.setAttribute('data-reveal-done', '');
        const stagger = parent.dataset.reveal === 'stagger';
        Array.from(parent.children).forEach((child, i) => {
          const el = child as HTMLElement;
          if (el.hasAttribute('data-reveal')) return;
          el.setAttribute('data-reveal', '');
          if (stagger) el.style.setProperty('--reveal-delay', `${Math.min(i, MAX_STAGGER) * STEP}ms`);
        });
        parent.setAttribute('data-in', ''); // the parent itself stays visible
      });
      scope.querySelectorAll<HTMLElement>('[data-reveal]:not([data-reveal="stagger"]):not([data-reveal="each"]):not([data-in])').forEach((el) => io.observe(el));
    };

    prepare(document);
    // Content that appears later (search results, client-rendered lists)
    const mo = new MutationObserver((list) => {
      for (const m of list) m.addedNodes.forEach((n) => n instanceof HTMLElement && prepare(n.parentElement || n));
    });
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);

  return null;
}

/** Runs before first paint, so nothing flashes before it hides. */
export const MOTION_BOOT = `try{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('motion-ready')}catch(e){}`;
