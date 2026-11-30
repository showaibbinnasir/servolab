'use client';

import { useMemo, useState } from 'react';
import { pickFile, uploadToCloudinary } from '@/lib/upload';
import { CATEGORY_LABELS, cld, cx, formatBDT } from '@/lib/format';
import type { Component, Media } from '@/lib/types';
import { Icon } from '@/components/Icon';

/** Single image (cover, component photo) with upload, replace and remove. */
export function ImageField({ value, onChange, label = 'Cover image' }: { value?: Media; onChange: (m?: Media) => void; label?: string }) {
  const [pct, setPct] = useState<number | null>(null);
  const [error, setError] = useState('');

  async function choose() {
    const file = await pickFile('image/*');
    if (!file) return;
    setError('');
    setPct(0);
    try {
      const res = await uploadToCloudinary(file, 'image', setPct);
      onChange({ url: res.url, publicId: res.publicId });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setPct(null);
    }
  }

  return (
    <div>
      <span className="label">{label}</span>
      {value?.url ? (
        <div className="group relative overflow-hidden rounded-lg border-[1.5px] border-line">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cld(value.url, 600)} alt="" className="aspect-video w-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 flex gap-2 bg-night/85 p-2">
            <button type="button" className="btn btn-sm bg-white text-ink" onClick={choose}>Replace</button>
            <button type="button" className="btn btn-sm bg-white text-danger" onClick={() => onChange(undefined)}>Remove</button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={choose}
          disabled={pct !== null}
          className="flex aspect-video w-full flex-col items-center justify-center gap-2 rounded-lg border-[1.5px] border-dashed border-line bg-paper text-sm text-muted hover:border-ink hover:text-ink"
        >
          <Icon name="image" size={28} />
          {pct !== null ? `Uploading… ${pct}%` : 'Upload image'}
        </button>
      )}
      {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
    </div>
  );
}

/** Free-text tags with Enter / comma to add. */
export function TagInput({ value, onChange, id, placeholder }: { value: string[]; onChange: (v: string[]) => void; id: string; placeholder?: string }) {
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const t = raw.trim().replace(/,$/, '');
    if (t && !value.includes(t)) onChange([...value, t]);
    setText('');
  };
  return (
    <div className="flex flex-wrap gap-1.5 rounded-md border-[1.5px] border-line bg-white p-2 focus-within:border-ink">
      {value.map((t) => (
        <span key={t} className="chip border-line bg-paper text-ink">
          {t}
          <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="hover:text-danger">
            <Icon name="x" size={12} />
          </button>
        </span>
      ))}
      <input
        id={id}
        value={text}
        placeholder={value.length ? '' : placeholder}
        onChange={(e) => (e.target.value.endsWith(',') ? add(e.target.value) : setText(e.target.value))}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add(text);
          } else if (e.key === 'Backspace' && !text && value.length) onChange(value.slice(0, -1));
        }}
        onBlur={() => text && add(text)}
        className="min-w-24 flex-1 px-1 text-sm outline-none"
      />
    </div>
  );
}

export type ComponentRow = { component: Pick<Component, '_id' | 'name' | 'category'>; quantity: number; note?: string };

/** Search the catalog and build the guide's bill of materials. */
export function ComponentPicker({ all, value, onChange }: { all: Component[]; value: ComponentRow[]; onChange: (v: ComponentRow[]) => void }) {
  const [q, setQ] = useState('');
  const chosen = new Set(value.map((v) => v.component._id));
  const results = useMemo(() => {
    const s = q.toLowerCase().trim();
    return all
      .filter((c) => !chosen.has(c._id))
      .filter((c) => !s || c.name.toLowerCase().includes(s) || c.category.includes(s) || c.aliases?.some((a) => a.toLowerCase().includes(s)))
      .slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, all, value]);

  const update = (i: number, patch: Partial<ComponentRow>) => onChange(value.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <ul className="flex flex-col gap-2">
          {value.map((row, i) => (
            <li key={row.component._id} className="rounded-md border border-line bg-paper p-2.5">
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-sm">{row.component.name}</b>
                  <span className="font-mono text-[11px] text-muted">
                    {CATEGORY_LABELS[row.component.category]}
                    {(() => {
                      const price = all.find((c) => c._id === row.component._id)?.price;
                      return price != null ? ` · ${formatBDT(price)} each` : ' · no price';
                    })()}
                  </span>
                </div>
                <label className="sr-only" htmlFor={`qty-${row.component._id}`}>Quantity</label>
                <input
                  id={`qty-${row.component._id}`}
                  type="number"
                  min={1}
                  value={row.quantity}
                  onChange={(e) => update(i, { quantity: Math.max(1, Number(e.target.value) || 1) })}
                  className="w-14 rounded border border-line bg-white px-2 py-1 text-sm"
                />
                <button type="button" aria-label={`Remove ${row.component.name}`} onClick={() => onChange(value.filter((_, idx) => idx !== i))} className="rounded p-1 text-muted hover:bg-grid hover:text-danger">
                  <Icon name="x" size={16} />
                </button>
              </div>
              <label className="sr-only" htmlFor={`note-${row.component._id}`}>Note</label>
              <input
                id={`note-${row.component._id}`}
                value={row.note || ''}
                onChange={(e) => update(i, { note: e.target.value })}
                placeholder="Note (optional), e.g. comes with chassis"
                className="mt-1.5 w-full rounded border border-transparent bg-transparent px-1 py-0.5 text-xs hover:border-line focus:border-line focus:bg-white focus:outline-none"
              />
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <label className="sr-only" htmlFor="comp-search">Add a component</label>
        <input id="comp-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search parts to add…" className="input text-sm" autoComplete="off" />
        {q && (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-md border-[1.5px] border-ink bg-white shadow-lg">
            {results.length ? (
              results.map((c) => (
                <li key={c._id}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange([...value, { component: c, quantity: 1 }]);
                      setQ('');
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-paper"
                  >
                    <span>{c.name}</span>
                    <span className="font-mono text-[11px] text-muted">{CATEGORY_LABELS[c.category]}</span>
                  </button>
                </li>
              ))
            ) : (
              <li className="px-3 py-2 text-sm text-muted">No match. Add it under Components first.</li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    published: 'bg-ok-soft text-ok',
    draft: 'bg-grid text-muted',
    open: 'bg-accent-soft text-accent-dark',
    planned: 'bg-sky-900/60 text-sky-200',
    'in-progress': 'bg-amber-900/50 text-amber-200',
    done: 'bg-ok-soft text-ok',
    declined: 'bg-grid text-muted',
  };
  return <span className={cx('badge', styles[status] || 'bg-grid')}>{status}</span>;
}

export function Panel({ title, children, className }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cx('card p-5', className)}>
      {title && <h2 className="mb-4 font-mono text-xs font-bold tracking-wider text-muted uppercase">{title}</h2>}
      {children}
    </section>
  );
}
