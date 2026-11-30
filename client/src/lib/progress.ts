'use client';

import { useSyncExternalStore } from 'react';

/** Per-guide "steps done" progress, saved in the learner's browser. */
const EVENT = 'servolab:progress';
const key = (slug: string) => `servolab:progress:${slug}`;
const EMPTY: string[] = [];
const cache = new Map<string, { raw: string | null; value: string[] }>();

function read(slug: string): string[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key(slug));
  } catch {
    return EMPTY;
  }
  const hit = cache.get(slug);
  if (hit && hit.raw === raw) return hit.value; // stable reference for useSyncExternalStore
  let value: string[] = EMPTY;
  try {
    value = raw ? JSON.parse(raw) : EMPTY;
  } catch {
    value = EMPTY;
  }
  cache.set(slug, { raw, value });
  return value;
}

export function toggleStep(slug: string, stepId: string) {
  const current = read(slug);
  const next = current.includes(stepId) ? current.filter((s) => s !== stepId) : [...current, stepId];
  try {
    window.localStorage.setItem(key(slug), JSON.stringify(next));
  } catch {
    /* storage unavailable (private mode) — progress just won't persist */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function useProgress(slug: string): string[] {
  return useSyncExternalStore(
    (cb) => {
      window.addEventListener(EVENT, cb);
      window.addEventListener('storage', cb);
      return () => {
        window.removeEventListener(EVENT, cb);
        window.removeEventListener('storage', cb);
      };
    },
    () => read(slug),
    () => EMPTY,
  );
}
