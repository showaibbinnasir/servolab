'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { cx } from '@/lib/format';
import type { GuideCard as GuideCardT, Project } from '@/lib/types';
import { GuideCard, EmptyState } from '@/components/site/Cards';
import { RequestForm } from '@/components/site/RequestForm';
import { Icon } from '@/components/Icon';

type MatchResult = { exact: GuideCardT[]; partial: GuideCardT[]; total: number };

export function Configurator({ project, initialSelection, initialResult }: { project: Project; initialSelection: Record<string, string>; initialResult: MatchResult }) {
  const [selection, setSelection] = useState<Record<string, string>>(initialSelection);
  const [result, setResult] = useState<MatchResult>(initialResult);
  const [loading, setLoading] = useState(false);
  const first = useRef(true);

  const selectedIds = useMemo(() => Object.values(selection).filter(Boolean), [selection]);
  const nameOf = useMemo(() => {
    const m = new Map<string, string>();
    project.slots.forEach((s) => s.options?.forEach((o) => m.set(o._id, o.name)));
    return m;
  }, [project.slots]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    api<MatchResult>(`/guides/match?project=${project.slug}&components=${selectedIds.join(',')}`, { signal: ctrl.signal })
      .then(setResult)
      .catch(() => {})
      .finally(() => !ctrl.signal.aborted && setLoading(false));

    // Keep the URL shareable: /projects/soccer-robot?microcontroller=<id>&motor-driver=<id>
    const params = new URLSearchParams(Object.entries(selection).filter(([, v]) => v));
    window.history.replaceState(null, '', params.size ? `?${params}` : window.location.pathname);
    return () => ctrl.abort();
  }, [selection, selectedIds, project.slug]);

  const pick = (slot: string, id: string) => setSelection((s) => ({ ...s, [slot]: s[slot] === id ? '' : id }));
  const noExact = selectedIds.length > 0 && result.exact.length === 0;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[360px_minmax(0,1fr)]">
      <aside className="card p-5 lg:sticky lg:top-20" aria-label="Choose your components">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">Your parts</h2>
          {selectedIds.length > 0 && (
            <button className="btn-ghost btn-sm" onClick={() => setSelection({})}>
              Clear all
            </button>
          )}
        </div>
        <div className="flex flex-col gap-5">
          {project.slots.map((slot) => (
            <fieldset key={slot.key}>
              <legend className="mb-1 text-sm font-semibold">{slot.label}</legend>
              {slot.help && <p className="mb-2 text-xs text-muted">{slot.help}</p>}
              <div className="flex flex-wrap gap-2">
                {slot.options?.length ? (
                  slot.options.map((o) => {
                    const on = selection[slot.key] === o._id;
                    return (
                      <button
                        key={o._id}
                        type="button"
                        aria-pressed={on}
                        onClick={() => pick(slot.key, o._id)}
                        className={cx(
                          'flex min-h-10 items-center gap-2 rounded-md border-[1.5px] px-3 text-left text-sm transition',
                          on ? 'border-ink bg-ink text-paper' : 'border-line bg-white hover:border-ink',
                        )}
                      >
                        {on && <Icon name="check" size={14} />}
                        <span className="font-medium">{o.name}</span>
                        <span className={cx('font-mono text-[11px]', on ? 'text-soft' : o.guideCount ? 'text-ok' : 'text-muted')}>
                          {o.guideCount ? `${o.guideCount}` : '—'}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <p className="text-sm text-muted">No components in this category yet.</p>
                )}
              </div>
            </fieldset>
          ))}
        </div>
        <p className="mt-5 border-t border-dashed border-line pt-4 font-mono text-[11px] text-muted">
          Numbers show how many builds use each part. Leave a slot empty if you don&apos;t mind. Parts you pick count as ones you already own in the guide&apos;s parts list.
        </p>
      </aside>

      <section aria-live="polite" aria-busy={loading} className={cx('flex min-w-0 flex-col gap-10 transition-opacity', loading && 'opacity-60')}>
        <div>
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-bold">
              {selectedIds.length ? (noExact ? 'No exact build yet' : `${result.exact.length} build${result.exact.length === 1 ? '' : 's'} match your parts`) : `All builds (${result.exact.length})`}
            </h2>
            {selectedIds.length > 0 && (
              <span className="font-mono text-xs text-muted">{selectedIds.map((id) => nameOf.get(id)).join(' + ')}</span>
            )}
          </div>
          {result.exact.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2" data-reveal="stagger">
              {result.exact.map((g) => <GuideCard key={g._id} guide={g} selected={selectedIds} haveIds={selectedIds} />)}
            </div>
          ) : noExact ? (
            <div className="card border-accent bg-accent-soft/40 p-6">
              <h3 className="mb-1 text-lg font-bold">Nobody has documented this combination yet.</h3>
              <p className="mb-5 text-muted">Request it below — when enough people ask for the same parts, it goes to the top of our list.</p>
              <RequestForm
                key={selectedIds.join(',')}
                compact
                project={project}
                presetComponents={selectedIds.map((id) => ({ _id: id, name: nameOf.get(id) || 'Part' }))}
              />
            </div>
          ) : (
            <EmptyState title="No builds published for this project yet">
              <Link className="font-semibold text-accent-dark underline" href="/request">Request the first one</Link>
            </EmptyState>
          )}
        </div>

        {result.partial.length > 0 && (
          <div>
            <h2 className="mb-1 text-xl font-bold">Close alternatives</h2>
            <p className="mb-4 text-muted">These builds share some of your parts. Green tags are the ones you have.</p>
            <div className="grid gap-5 sm:grid-cols-2" data-reveal="stagger">
              {result.partial.map((g) => (
                <div key={g._id} className="flex flex-col gap-2">
                  <span className="font-mono text-xs text-muted">
                    Uses {g.match?.matched.length} of your {selectedIds.length} parts · differs on {g.match?.missing.map((id) => nameOf.get(id)).join(', ')}
                  </span>
                  <GuideCard guide={g} selected={selectedIds} haveIds={selectedIds} />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
