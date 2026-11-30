'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api, revalidateSite } from '@/lib/api';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/format';
import type { Difficulty, Media, Project, Slot } from '@/lib/types';
import { AdminPage, useAdmin } from '@/components/admin/AdminShell';
import { ImageField, Panel, StatusPill } from '@/components/admin/Fields';
import { Icon } from '@/components/Icon';

type Draft = {
  _id?: string;
  title: string;
  summary: string;
  difficulty: Difficulty;
  coverImage?: Media;
  slots: Slot[];
  featured: boolean;
  published: boolean;
  order: number;
};

const EMPTY: Draft = {
  title: '',
  summary: '',
  difficulty: 'beginner',
  slots: [
    { key: 'microcontroller', label: 'Microcontroller', category: 'microcontroller' },
    { key: 'motor-driver', label: 'Motor driver', category: 'motor-driver' },
    { key: 'motors', label: 'Motors', category: 'motor' },
  ],
  featured: false,
  published: true,
  order: 0,
};

export default function ProjectsAdminPage() {
  const { toast } = useAdmin();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api<{ projects: Project[] }>('/projects?all=1').then((r) => setProjects(r.projects)).catch((e) => toast(e.message, 'error'));
  }, [toast]);
  useEffect(load, [load]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const setSlot = (i: number, patch: Partial<Slot>) => draft && set('slots', draft.slots.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      if (draft._id) await api(`/projects/${draft._id}`, { method: 'PUT', body: draft });
      else await api('/projects', { body: draft });
      await revalidateSite();
      toast('Project saved');
      setDraft(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function remove(p: Project) {
    if (!window.confirm(`Delete project “${p.title}”?`)) return;
    try {
      await api(`/projects/${p._id}`, { method: 'DELETE' });
      await revalidateSite();
      toast('Project deleted');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  return (
    <AdminPage
      eyebrow="// catalog"
      title="Projects"
      actions={<button className="btn-primary" onClick={() => setDraft({ ...EMPTY, slots: EMPTY.slots.map((s) => ({ ...s })) })}><Icon name="plus" size={16} /> New project</button>}
    >
      <p className="mb-6 max-w-3xl text-muted">
        A project is a type of robot (e.g. Soccer Robot). Each guide is one build of a project. <b>Slots</b> are the choices learners make in the configurator — each slot shows every component in its category.
      </p>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="bg-grid font-mono text-xs uppercase">
              <tr><th className="px-4 py-3">Project</th><th className="px-4 py-3">Slots</th><th className="px-4 py-3 text-right">Builds</th><th className="px-4 py-3">Status</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {(projects || []).map((p) => (
                <tr key={p._id} className="border-t border-grid align-top hover:bg-paper">
                  <td className="px-4 py-3">
                    <button className="text-left font-semibold hover:underline" onClick={() => setDraft({ ...EMPTY, ...p, slots: p.slots.map((s) => ({ ...s })), featured: !!p.featured, published: p.published !== false, order: p.order || 0 })}>
                      {p.title}
                    </button>
                    <span className="block text-xs text-muted">/projects/{p.slug}</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-muted">{p.slots.map((s) => s.label).join(' · ')}</td>
                  <td className="px-4 py-3 text-right font-mono">{p.guideCount}</td>
                  <td className="px-4 py-3"><StatusPill status={p.published === false ? 'draft' : 'published'} /></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Link href={`/projects/${p.slug}`} target="_blank" className="rounded p-1.5 hover:bg-grid" aria-label={`View ${p.title}`}><Icon name="eye" size={16} /></Link>
                      <button onClick={() => remove(p)} className="rounded p-1.5 text-muted hover:bg-grid hover:text-danger" aria-label={`Delete ${p.title}`}><Icon name="trash" size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {projects?.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-muted">No projects yet.</td></tr>}
            </tbody>
          </table>
        </div>

        {draft && (
          <form onSubmit={save} className="xl:sticky xl:top-6">
            <Panel title={draft._id ? 'Edit project' : 'New project'}>
              <div className="flex flex-col gap-4">
                <div>
                  <label htmlFor="p-title" className="label">Title</label>
                  <input id="p-title" required value={draft.title} onChange={(e) => set('title', e.target.value)} className="input" placeholder="Soccer Robot" />
                </div>
                <div>
                  <label htmlFor="p-sum" className="label">Summary</label>
                  <textarea id="p-sum" rows={2} value={draft.summary} onChange={(e) => set('summary', e.target.value)} className="input" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="p-diff" className="label">Difficulty</label>
                    <select id="p-diff" value={draft.difficulty} onChange={(e) => set('difficulty', e.target.value as Difficulty)} className="input">
                      <option value="beginner">Beginner</option>
                      <option value="intermediate">Intermediate</option>
                      <option value="advanced">Advanced</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="p-order" className="label">Sort order</label>
                    <input id="p-order" type="number" value={draft.order} onChange={(e) => set('order', Number(e.target.value))} className="input" />
                  </div>
                </div>

                <fieldset>
                  <legend className="label">Configurator slots</legend>
                  <div className="flex flex-col gap-2">
                    {draft.slots.map((s, i) => (
                      <div key={i} className="rounded-md border border-line bg-paper p-2">
                        <div className="flex gap-2">
                          <label className="sr-only" htmlFor={`sl-${i}`}>Slot label</label>
                          <input id={`sl-${i}`} value={s.label} onChange={(e) => setSlot(i, { label: e.target.value, key: e.target.value })} className="input py-1.5 text-sm" placeholder="Label" />
                          <label className="sr-only" htmlFor={`sc-${i}`}>Component category</label>
                          <select id={`sc-${i}`} value={s.category} onChange={(e) => setSlot(i, { category: e.target.value })} className="input w-40 py-1.5 text-sm">
                            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                          </select>
                          <button type="button" aria-label="Remove slot" onClick={() => set('slots', draft.slots.filter((_, idx) => idx !== i))} className="rounded px-2 text-muted hover:bg-grid hover:text-danger"><Icon name="x" size={16} /></button>
                        </div>
                        <label className="sr-only" htmlFor={`sh-${i}`}>Help text</label>
                        <input id={`sh-${i}`} value={s.help || ''} onChange={(e) => setSlot(i, { help: e.target.value })} placeholder="Help text (optional)" className="mt-1.5 w-full bg-transparent px-1 text-xs outline-none" />
                      </div>
                    ))}
                  </div>
                  <button type="button" className="btn-outline btn-sm mt-2 border-dashed" onClick={() => set('slots', [...draft.slots, { key: '', label: '', category: 'sensor' }])}>
                    <Icon name="plus" size={14} /> Add slot
                  </button>
                </fieldset>

                <ImageField value={draft.coverImage} onChange={(m) => set('coverImage', m)} />
                <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.published} onChange={(e) => set('published', e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" /> Visible on the site</label>
                <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={draft.featured} onChange={(e) => set('featured', e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" /> Featured on the home page</label>
                <div className="flex gap-2">
                  <button className="btn-primary flex-1" disabled={saving}>{saving ? 'Saving…' : 'Save project'}</button>
                  <button type="button" className="btn-outline" onClick={() => setDraft(null)}>Cancel</button>
                </div>
              </div>
            </Panel>
          </form>
        )}
      </div>
    </AdminPage>
  );
}
