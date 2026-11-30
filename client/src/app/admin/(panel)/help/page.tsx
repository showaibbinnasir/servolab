'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, revalidateSite } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import { AdminPage, useAdmin } from '@/components/admin/AdminShell';
import { StatusPill } from '@/components/admin/Fields';
import { Icon } from '@/components/Icon';

type Report = {
  _id: string;
  guide?: { _id: string; title: string; slug: string };
  step?: number;
  stepTitle?: string;
  message: string;
  name?: string;
  email?: string;
  status: 'open' | 'answered' | 'closed';
  adminNote?: string;
  faqAdded?: boolean;
  createdAt: string;
};

const STATUSES = ['open', 'answered', 'closed'] as const;

function FaqForm({ report, onDone }: { report: Report; onDone: () => void }) {
  const { toast } = useAdmin();
  const [question, setQuestion] = useState(report.message.length <= 160 ? report.message : '');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/help/${report._id}/faq`, { body: { question, answer } });
      await revalidateSite();
      toast('Added to the guide’s common problems');
      onDone();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-3 flex flex-col gap-3 rounded-lg border-[1.5px] border-accent bg-accent-soft/30 p-3">
      <div>
        <label htmlFor={`q-${report._id}`} className="label text-sm">Question, as learners would ask it</label>
        <input id={`q-${report._id}`} required maxLength={200} value={question} onChange={(e) => setQuestion(e.target.value)} className="input" placeholder="e.g. The motors don't move but the app says connected" />
      </div>
      <div>
        <label htmlFor={`a-${report._id}`} className="label text-sm">Answer / fix</label>
        <textarea id={`a-${report._id}`} required rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} className="input" placeholder="Leave a blank line between paragraphs." />
        <p className="hint">Added to the end of the guide&apos;s FAQ. You can format or reorder it later in the guide editor.</p>
      </div>
      <button className="btn-primary self-start" disabled={busy}>{busy ? 'Adding…' : 'Add to guide FAQ & mark answered'}</button>
    </form>
  );
}

export default function HelpReportsPage() {
  const { toast } = useAdmin();
  const [items, setItems] = useState<Report[] | null>(null);
  const [status, setStatus] = useState('open');
  const [answering, setAnswering] = useState<string | null>(null);

  const load = useCallback(() => {
    api<{ requests: Report[] }>(`/help?status=${status}`)
      .then((r) => setItems(r.requests))
      .catch((e) => toast(e.message, 'error'));
  }, [status, toast]);
  useEffect(load, [load]);

  async function update(id: string, body: Partial<Report>) {
    try {
      await api(`/help/${id}`, { method: 'PATCH', body });
      toast('Report updated');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function remove(id: string) {
    if (!window.confirm('Delete this report?')) return;
    await api(`/help/${id}`, { method: 'DELETE' }).catch((e) => toast(e.message, 'error'));
    load();
  }

  return (
    <AdminPage eyebrow="// community" title="Stuck reports">
      <p className="mb-6 max-w-3xl text-muted">
        Sent when a learner clicks <b>I got stuck</b> at the end of a guide. Reply by email, or turn your answer into a FAQ entry so the next person finds it themselves.
      </p>
      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter by status">
        {['', ...STATUSES].map((s) => (
          <button key={s || 'all'} role="tab" aria-selected={status === s} onClick={() => setStatus(s)} className={status === s ? 'btn-dark btn-sm' : 'btn-outline btn-sm'}>
            {s || 'All'}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        {items === null && <p className="font-mono text-sm text-muted">Loading…</p>}
        {items?.length === 0 && <div className="card p-10 text-center text-muted">No {status || ''} reports. 🎉</div>}
        {items?.map((r) => (
          <article key={r._id} className="card p-4">
            <div className="flex flex-wrap items-start gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {r.guide ? (
                    <Link href={`/guides/${r.guide.slug}`} target="_blank" className="font-bold hover:underline">{r.guide.title}</Link>
                  ) : (
                    <b className="text-muted">Deleted guide</b>
                  )}
                  <StatusPill status={r.status} />
                  {r.faqAdded && <span className="badge bg-ok-soft text-ok">FAQ added</span>}
                  <span className="font-mono text-xs text-muted">{timeAgo(r.createdAt)}</span>
                </div>
                <p className="mt-1 font-mono text-xs text-accent-dark">{r.step ? `Step ${r.step}: ${r.stepTitle}` : 'Step: not sure / whole build'}</p>
                <blockquote className="mt-2 border-l-4 border-accent bg-paper px-3 py-2 whitespace-pre-line">{r.message}</blockquote>
                <p className="mt-2 text-sm text-muted">
                  {r.name || 'Anonymous'}
                  {r.email && (
                    <>
                      {' · '}
                      <a className="font-semibold text-accent-dark underline" href={`mailto:${r.email}?subject=${encodeURIComponent(`Re: ${r.guide?.title || 'your Servolab build'}`)}`}>{r.email}</a>
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor={`st-${r._id}`} className="sr-only">Status</label>
                <select id={`st-${r._id}`} value={r.status} onChange={(e) => update(r._id, { status: e.target.value as Report['status'] })} className="input w-auto py-1.5 text-sm">
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                {r.guide && (
                  <button className="btn-primary btn-sm" aria-expanded={answering === r._id} onClick={() => setAnswering(answering === r._id ? null : r._id)}>
                    <Icon name="plus" size={14} /> Answer as FAQ
                  </button>
                )}
                {r.guide && <Link href={`/admin/guides/${r.guide._id}`} className="btn-outline btn-sm"><Icon name="edit" size={14} /> Edit guide</Link>}
                <button onClick={() => remove(r._id)} className="rounded p-1.5 text-muted hover:bg-grid hover:text-danger" aria-label="Delete report"><Icon name="trash" size={16} /></button>
              </div>
            </div>
            {answering === r._id && (
              <FaqForm
                report={r}
                onDone={() => {
                  setAnswering(null);
                  load();
                }}
              />
            )}
            <label htmlFor={`note-${r._id}`} className="sr-only">Private note</label>
            <textarea
              id={`note-${r._id}`}
              defaultValue={r.adminNote}
              rows={1}
              className="input mt-3 text-sm"
              onBlur={(e) => e.target.value !== (r.adminNote || '') && update(r._id, { adminNote: e.target.value })}
              placeholder="Private note (saved when you click away)"
            />
          </article>
        ))}
      </div>
    </AdminPage>
  );
}
