'use client';

import { useEffect, useState } from 'react';
import hljs from 'highlight.js/lib/common';
import arduino from 'highlight.js/lib/languages/arduino';
import { toggleStep, useProgress } from '@/lib/progress';
import { cx } from '@/lib/format';
import { Icon } from '@/components/Icon';

if (!hljs.getLanguage('arduino')) hljs.registerLanguage('arduino', arduino);

/** Syntax-highlights code blocks in rendered guide HTML and adds a copy button + language label. */
export function CodeEnhancer() {
  useEffect(() => {
    document.querySelectorAll<HTMLPreElement>('.rich pre').forEach((pre) => {
      if (pre.dataset.enhanced) return;
      pre.dataset.enhanced = '1';
      const code = pre.querySelector('code');
      if (!code) return;
      const lang = (code.className.match(/language-(\S+)/) || [])[1];
      try {
        if (lang && hljs.getLanguage(lang)) hljs.highlightElement(code);
        else code.innerHTML = hljs.highlightAuto(code.textContent || '').value;
      } catch {
        /* leave unhighlighted */
      }
      const bar = document.createElement('div');
      bar.className = 'absolute inset-x-0 top-0 flex items-center justify-between px-4 py-1.5 font-mono text-[11px] text-soft border-b border-edge';
      const label = document.createElement('span');
      label.textContent = (lang || 'code').toUpperCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rounded px-2 py-0.5 hover:bg-edge hover:text-white';
      btn.textContent = 'Copy';
      btn.setAttribute('aria-label', 'Copy code');
      btn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(code.textContent || '');
          btn.textContent = 'Copied ✓';
        } catch {
          btn.textContent = 'Press Ctrl+C';
        }
        setTimeout(() => (btn.textContent = 'Copy'), 1800);
      };
      bar.append(label, btn);
      pre.prepend(bar);
    });
  }, []);
  return null;
}

export function StepDone({ slug, stepId }: { slug: string; stepId: string }) {
  const done = useProgress(slug).includes(stepId);
  return (
    <button
      type="button"
      aria-pressed={done}
      onClick={() => toggleStep(slug, stepId)}
      className={cx('btn btn-sm border-[1.5px]', done ? 'border-ok bg-ok-soft text-ok' : 'border-line bg-white hover:border-ink')}
    >
      <Icon name="check" size={14} /> {done ? 'Done' : 'Mark as done'}
    </button>
  );
}

type TocItem = { id: string; label: string; stepId?: string };

export function Toc({ slug, items, stepCount }: { slug: string; items: TocItem[]; stepCount: number }) {
  const done = useProgress(slug);
  const [active, setActive] = useState(items[0]?.id);
  const doneCount = items.filter((i) => i.stepId && done.includes(i.stepId)).length;
  const pct = stepCount ? Math.round((doneCount / stepCount) * 100) : 0;

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-80px 0px -65% 0px' },
    );
    items.forEach((i) => {
      const el = document.getElementById(i.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [items]);

  return (
    <nav aria-label="On this page" className="card p-4">
      <div className="mb-3">
        <div className="mb-1.5 flex justify-between font-mono text-[11px] text-muted">
          <span>YOUR PROGRESS</span>
          <span>{doneCount}/{stepCount} steps</span>
        </div>
        <div className="h-2 rounded-full bg-grid" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Steps completed">
          <div className="h-2 rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <ol className="flex max-h-[60vh] flex-col gap-0.5 overflow-y-auto text-sm">
        {items.map((i) => (
          <li key={i.id}>
            <a
              href={`#${i.id}`}
              className={cx(
                'flex items-center gap-2 rounded px-2 py-1.5 hover:bg-grid',
                active === i.id && 'bg-ink text-paper hover:bg-ink',
              )}
            >
              {i.stepId && (
                <span className={cx('flex h-4 w-4 items-center justify-center rounded-sm border', done.includes(i.stepId) ? 'border-ok bg-ok text-white' : 'border-line')}>
                  {done.includes(i.stepId) && <Icon name="check" size={10} strokeWidth={3} />}
                </span>
              )}
              <span className="line-clamp-2">{i.label}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Helpful({ slug }: { slug: string }) {
  const [sent, setSent] = useState<'yes' | 'no' | null>(null);
  async function vote(value: 'yes' | 'no') {
    setSent(value);
    fetch(`/api/guides/${slug}/helpful`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }) }).catch(() => {});
  }
  if (sent) {
    return (
      <p role="status" className="font-semibold">
        {sent === 'yes' ? 'Thanks! Glad your robot is moving.' : 'Thanks — tell us what went wrong with a request so we can improve this guide.'}
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-semibold">Did this guide work for you?</span>
      <button className="btn-outline btn-sm" onClick={() => vote('yes')}>Yes, it works</button>
      <button className="btn-outline btn-sm" onClick={() => vote('no')}>I got stuck</button>
    </div>
  );
}

export function ViewTracker({ slug }: { slug: string }) {
  useEffect(() => {
    const k = `servolab:viewed:${slug}`;
    try {
      if (sessionStorage.getItem(k)) return;
      sessionStorage.setItem(k, '1');
    } catch {
      /* ignore */
    }
    fetch(`/api/guides/${slug}/view`, { method: 'POST' }).catch(() => {});
  }, [slug]);
  return null;
}

export function ShareButton() {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-sm border border-edge text-[#e9e7e0] hover:bg-edge"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(window.location.href);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        } catch {
          /* ignore */
        }
      }}
    >
      <Icon name="link" size={14} /> {copied ? 'Link copied' : 'Copy link'}
    </button>
  );
}
