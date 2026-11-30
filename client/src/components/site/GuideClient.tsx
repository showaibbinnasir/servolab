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
                <span className={cx('flex h-4 w-4 items-center justify-center rounded-sm border', done.includes(i.stepId) ? 'border-ok bg-ok text-[#0a0e1c]' : 'border-line')}>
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

type StepRef = { id: string; title: string };

/**
 * "Did this guide work?" — on "I got stuck" it opens every question in the
 * troubleshooting section, scrolls there, and offers a short form to report
 * where they got stuck (sent to the admin's Stuck reports).
 */
export function Helpful({ slug, steps, hasFaq }: { slug: string; steps: StepRef[]; hasFaq: boolean }) {
  const [state, setState] = useState<'ask' | 'yes' | 'stuck' | 'sent'>('ask');
  const done = useProgress(slug);
  const firstUndone = steps.findIndex((s) => !done.includes(s.id));
  const [form, setForm] = useState({ step: '', message: '', name: '', email: '', website: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  function openFaq() {
    const faq = document.getElementById('faq');
    if (!faq) return;
    faq.querySelectorAll('details').forEach((d) => (d.open = true));
    faq.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const heading = document.getElementById('faq-h');
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }

  function vote(value: 'yes' | 'no') {
    fetch(`/api/guides/${slug}/helpful`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ value }) }).catch(() => {});
    if (value === 'yes') return setState('yes');
    // Guess the step they're on: the first one not yet marked done
    setForm((f) => ({ ...f, step: f.step || (firstUndone >= 0 ? String(firstUndone + 1) : '') }));
    setState('stuck');
    if (hasFaq) openFaq();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      const res = await fetch('/api/help', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guide: slug, ...form, step: form.step ? Number(form.step) : undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not send. Please try again.');
      setState('sent');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  if (state === 'yes') return <p role="status" className="font-semibold">Thanks! Glad your robot is moving.</p>;
  if (state === 'sent') {
    return (
      <p role="status" className="flex items-start gap-2 font-semibold text-ok">
        <Icon name="check" size={20} /> Thanks — we got it.{form.email ? ' We’ll email you when we have an answer.' : ''} Common fixes get added to this guide’s troubleshooting section.
      </p>
    );
  }
  if (state === 'ask') {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-semibold">Did this guide work for you?</span>
        <button className="btn-outline btn-sm" onClick={() => vote('yes')}>Yes, it works</button>
        <button className="btn-outline btn-sm" onClick={() => vote('no')}>I got stuck</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="relative flex flex-col gap-4" aria-labelledby="stuck-h">
      <div>
        <h2 id="stuck-h" className="text-lg font-bold">Still stuck? Tell us where</h2>
        <p className="text-sm text-muted">
          {hasFaq ? (
            <>
              We opened the <button type="button" onClick={openFaq} className="font-semibold text-accent-dark underline">common problems</button> above — check if yours is there first.{' '}
            </>
          ) : null}
          Otherwise describe what happened and we&apos;ll help.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div>
          <label htmlFor="stuck-step" className="label">Which step?</label>
          <select id="stuck-step" value={form.step} onChange={set('step')} className="input">
            <option value="">Not sure / whole build</option>
            {steps.map((s, i) => (
              <option key={s.id} value={i + 1}>{i + 1}. {s.title}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="stuck-msg" className="label">What went wrong?</label>
          <textarea
            id="stuck-msg"
            required
            minLength={5}
            maxLength={1500}
            rows={3}
            value={form.message}
            onChange={set('message')}
            className="input"
            placeholder="e.g. Upload works but the motors don't move when I press forward in the app"
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="stuck-name" className="label">Name <span className="font-normal text-muted">(optional)</span></label>
          <input id="stuck-name" autoComplete="name" value={form.name} onChange={set('name')} className="input" />
        </div>
        <div>
          <label htmlFor="stuck-email" className="label">Email <span className="font-normal text-muted">(to get an answer)</span></label>
          <input id="stuck-email" type="email" autoComplete="email" value={form.email} onChange={set('email')} className="input" />
        </div>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label htmlFor="stuck-web">Website</label>
        <input id="stuck-web" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
      </div>
      {error && <p role="alert" className="font-semibold text-danger">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" disabled={sending}><Icon name="send" size={16} /> {sending ? 'Sending…' : 'Send to the Servolab team'}</button>
        <button type="button" className="btn-ghost" onClick={() => setState('ask')}>Cancel</button>
      </div>
    </form>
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
