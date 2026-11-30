'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { ContentRequest } from '@/lib/types';
import { AdminPage, useAdmin } from '@/components/admin/AdminShell';
import { StatusPill } from '@/components/admin/Fields';
import { Icon } from '@/components/Icon';

const STATUSES = ['open', 'planned', 'in-progress', 'done', 'declined'] as const;

export default function RequestsAdminPage() {
  const { toast } = useAdmin();
  const [items, setItems] = useState<ContentRequest[] | null>(null);
  const [status, setStatus] = useState('open');
  const [sort, setSort] = useState('votes');
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ requests: ContentRequest[] }>(`/requests?status=${status}&sort=${sort}`)
      .then((r) => setItems(r.requests))
      .catch((e) => toast(e.message, 'error'));
  }, [status, sort, toast]);
  useEffect(load, [load]);

  async function update(id: string, body: Partial<ContentRequest>) {
    try {
      await api(`/requests/${id}`, { method: 'PATCH', body });
      toast('Request updated');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this request?')) return;
    await api(`/requests/${id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'));
    load();
  }

  return (
    <AdminPage eyebrow="// community" title="Guide requests">
      <p className="mb-6 max-w-3xl text-muted">Learners ask for guides when no build matches their parts. Identical requests are merged — each extra person adds a vote. Click “Write guide” to start a draft with the project and parts filled in.</p>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {['', ...STATUSES].map((s) => (
          <button key={s || 'all'} role="tab" aria-selected={status === s} onClick={() => setStatus(s)} className={status === s ? 'btn-dark btn-sm' : 'btn-outline btn-sm'}>
            {s || 'All'}
          </button>
        ))}
        <label htmlFor="rs" className="sr-only">Sort</label>
        <select id="rs" value={sort} onChange={(e) => setSort(e.target.value)} className="input ml-auto w-auto py-1.5 text-sm">
          <option value="votes">Most votes</option>
          <option value="newest">Newest</option>
        </select>
      </div>

      <div className="flex flex-col gap-3">
        {items === null && <p className="font-mono text-sm text-muted">Loading…</p>}
        {items?.length === 0 && <div className="card p-10 text-center text-muted">No requests with this status.</div>}
        {items?.map((r) => (
          <article key={r._id} className="card p-4">
            <div className="flex flex-wrap items-start gap-4">
              <div className="flex w-14 flex-col items-center rounded-md bg-ink py-2 text-paper">
                <span className="font-mono text-xl font-bold">{r.votes}</span>
                <span className="font-mono text-[10px]">votes</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <b>{r.project?.title || <>New idea: {r.projectIdea}</>}</b>
                  <StatusPill status={r.status} />
                  <span className="font-mono text-xs text-muted">{timeAgo(r.createdAt)}</span>
                </div>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {r.components.map((c) => <li key={c._id} className="chip border-ink bg-white text-ink">{c.name}</li>)}
                  {r.otherComponents && <li className="chip border-dashed border-line text-muted">+ {r.otherComponents}</li>}
                </ul>
                {r.fulfilledBy && (
                  <p className="mt-2 text-sm">Answered by <Link className="font-semibold text-accent-dark underline" href={`/admin/guides/${r.fulfilledBy._id}`}>{r.fulfilledBy.title}</Link></p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor={`st-${r._id}`} className="sr-only">Status</label>
                <select id={`st-${r._id}`} value={r.status} onChange={(e) => update(r._id, { status: e.target.value as ContentRequest['status'] })} className="input w-auto py-1.5 text-sm">
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {r.project && <Link href={`/admin/guides/new?request=${r._id}`} className="btn-primary btn-sm"><Icon name="edit" size={14} /> Write guide</Link>}
                <button className="btn-ghost btn-sm" aria-expanded={expanded === r._id} onClick={() => setExpanded(expanded === r._id ? null : r._id)}>
                  {r.requesters?.length || 0} people <Icon name="chevron" size={14} />
                </button>
                <button onClick={() => remove(r._id)} className="rounded p-1.5 text-muted hover:bg-grid hover:text-danger" aria-label="Delete request"><Icon name="trash" size={16} /></button>
              </div>
            </div>
            {expanded === r._id && (
              <div className="mt-4 border-t border-dashed border-line pt-3">
                <ul className="flex flex-col gap-2 text-sm">
                  {r.requesters?.map((p, i) => (
                    <li key={i} className="rounded-md bg-paper p-2.5">
                      <b>{p.name || 'Anonymous'}</b>{' '}
                      {p.email && <a href={`mailto:${p.email}`} className="font-mono text-xs text-accent-dark underline">{p.email}</a>}
                      {p.message && <p className="mt-1 text-muted">{p.message}</p>}
                    </li>
                  ))}
                </ul>
                <label htmlFor={`note-${r._id}`} className="label mt-3">Private note</label>
                <textarea
                  id={`note-${r._id}`}
                  defaultValue={r.adminNote}
                  rows={2}
                  className="input text-sm"
                  onBlur={(e) => e.target.value !== (r.adminNote || '') && update(r._id, { adminNote: e.target.value })}
                  placeholder="Only admins see this. Saved when you click away."
                />
              </div>
            )}
          </article>
        ))}
      </div>
    </AdminPage>
  );
}
