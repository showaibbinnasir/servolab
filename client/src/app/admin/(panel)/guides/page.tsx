'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { api, revalidateSite } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { Project } from '@/lib/types';
import { AdminPage, useAdmin } from '@/components/admin/AdminShell';
import { StatusPill } from '@/components/admin/Fields';
import { Icon } from '@/components/Icon';

type Row = {
  _id: string;
  title: string;
  slug: string;
  status: string;
  updatedAt: string;
  views: number;
  featured?: boolean;
  project?: { title: string };
  components: { component?: { name: string } }[];
};

function GuidesList() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useAdmin();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [projects, setProjects] = useState<Project[]>([]);
  const status = params.get('status') || '';
  const project = params.get('project') || '';
  const page = Number(params.get('page')) || 1;
  const [q, setQ] = useState(params.get('q') || '');

  const load = useCallback(() => {
    const qs = new URLSearchParams({ status, project, page: String(page), q: params.get('q') || '' });
    api<{ guides: Row[]; total: number; pages: number }>(`/admin/guides?${qs}`)
      .then((r) => {
        setRows(r.guides);
        setTotal(r.total);
        setPages(r.pages || 1);
      })
      .catch((e) => toast(e.message, 'error'));
  }, [status, project, page, params, toast]);

  useEffect(load, [load]);
  useEffect(() => {
    api<{ projects: Project[] }>('/projects?all=1').then((r) => setProjects(r.projects)).catch(() => {});
  }, []);

  const setParam = (k: string, v: string) => {
    const p = new URLSearchParams(params);
    if (v) p.set(k, v);
    else p.delete(k);
    if (k !== 'page') p.delete('page');
    router.replace(`/admin/guides?${p}`);
  };

  async function duplicate(id: string) {
    try {
      const { guide } = await api<{ guide: { _id: string } }>(`/admin/guides/${id}/duplicate`, { method: 'POST' });
      toast('Copied as a new draft — change the parts and steps');
      router.push(`/admin/guides/${guide._id}`);
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  async function remove(row: Row) {
    if (!window.confirm(`Delete “${row.title}”? This can’t be undone.`)) return;
    try {
      await api(`/admin/guides/${row._id}`, { method: 'DELETE' });
      await revalidateSite();
      toast('Guide deleted');
      load();
    } catch (e) {
      toast((e as Error).message, 'error');
    }
  }

  return (
    <AdminPage eyebrow="// content" title="Guides" actions={<Link href="/admin/guides/new" className="btn-primary"><Icon name="plus" size={16} /> New guide</Link>}>
      <div className="mb-4 flex flex-wrap gap-3">
        <form
          className="flex min-w-60 flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            setParam('q', q);
          }}
        >
          <label htmlFor="gq" className="sr-only">Search titles</label>
          <input id="gq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search titles…" className="input" />
        </form>
        <label htmlFor="gs" className="sr-only">Status</label>
        <select id="gs" value={status} onChange={(e) => setParam('status', e.target.value)} className="input w-auto">
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
        </select>
        <label htmlFor="gp" className="sr-only">Project</label>
        <select id="gp" value={project} onChange={(e) => setParam('project', e.target.value)} className="input w-auto">
          <option value="">All projects</option>
          {projects.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
        </select>
      </div>

      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-grid font-mono text-xs uppercase">
            <tr>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Project</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Views</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows === null ? (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-muted">Loading…</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-muted">No guides here yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r._id} className="border-t border-grid align-top hover:bg-paper">
                  <td className="px-4 py-3">
                    <Link href={`/admin/guides/${r._id}`} className="font-semibold hover:underline">{r.title}</Link>
                    {r.featured && <span className="badge ml-2 bg-accent text-ink">Featured</span>}
                    <span className="mt-0.5 block font-mono text-xs text-muted">{r.components.map((c) => c.component?.name).filter(Boolean).join(' · ')}</span>
                  </td>
                  <td className="px-4 py-3">{r.project?.title}</td>
                  <td className="px-4 py-3"><StatusPill status={r.status} /></td>
                  <td className="px-4 py-3 text-right font-mono">{r.views}</td>
                  <td className="px-4 py-3 font-mono text-xs whitespace-nowrap text-muted">{timeAgo(r.updatedAt)}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Link href={`/admin/guides/${r._id}`} className="rounded p-1.5 hover:bg-grid" aria-label={`Edit ${r.title}`} title="Edit"><Icon name="edit" size={16} /></Link>
                      <a href={`/guides/${r.slug}?preview=1`} target="_blank" rel="noreferrer" className="rounded p-1.5 hover:bg-grid" aria-label={`Preview ${r.title}`} title="Preview"><Icon name="eye" size={16} /></a>
                      <button onClick={() => duplicate(r._id)} className="rounded p-1.5 hover:bg-grid" aria-label={`Duplicate ${r.title} as a new variant`} title="Duplicate as variant"><Icon name="duplicate" size={16} /></button>
                      <button onClick={() => remove(r)} className="rounded p-1.5 text-muted hover:bg-grid hover:text-danger" aria-label={`Delete ${r.title}`} title="Delete"><Icon name="trash" size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between font-mono text-xs text-muted">
        <span>{total} guide{total === 1 ? '' : 's'}</span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <button className="btn-outline btn-sm" disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}>Prev</button>
            <span>{page} / {pages}</span>
            <button className="btn-outline btn-sm" disabled={page >= pages} onClick={() => setParam('page', String(page + 1))}>Next</button>
          </div>
        )}
      </div>
    </AdminPage>
  );
}

export default function GuidesAdminPage() {
  return (
    <Suspense>
      <GuidesList />
    </Suspense>
  );
}
