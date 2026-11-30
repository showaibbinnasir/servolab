'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, revalidateSite } from '@/lib/api';
import { CATEGORIES, CATEGORY_LABELS } from '@/lib/format';
import type { Component, Media } from '@/lib/types';
import { AdminPage, useAdmin } from '@/components/admin/AdminShell';
import { ImageField, Panel, TagInput } from '@/components/admin/Fields';
import { Icon } from '@/components/Icon';

type Draft = { _id?: string; name: string; category: string; description: string; aliases: string[]; image?: Media; specs: { label: string; value: string }[] };
const EMPTY: Draft = { name: '', category: 'microcontroller', description: '', aliases: [], specs: [] };

export default function ComponentsAdminPage() {
  const { toast } = useAdmin();
  const [items, setItems] = useState<Component[] | null>(null);
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api<{ components: Component[] }>('/components').then((r) => setItems(r.components)).catch((e) => toast(e.message, 'error'));
  }, [toast]);
  useEffect(load, [load]);

  const shown = useMemo(
    () => (items || []).filter((c) => (!filter || c.category === filter) && (!q || c.name.toLowerCase().includes(q.toLowerCase()))),
    [items, filter, q],
  );

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      if (draft._id) await api(`/components/${draft._id}`, { method: 'PUT', body: draft });
      else await api('/components', { body: draft });
      await revalidateSite();
      toast('Component saved');
      setDraft(null);
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  async function remove(c: Component) {
    if (!window.confirm(`Delete “${c.name}”?`)) return;
    try {
      await api(`/components/${c._id}`, { method: 'DELETE' });
      toast('Component deleted');
      load();
    } catch (err) {
      toast((err as Error).message, 'error');
    }
  }

  return (
    <AdminPage eyebrow="// catalog" title="Components" actions={<button className="btn-primary" onClick={() => setDraft({ ...EMPTY, specs: [] })}><Icon name="plus" size={16} /> New component</button>}>
      <div className="mb-4 flex flex-wrap gap-3">
        <label htmlFor="cq" className="sr-only">Search components</label>
        <input id="cq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search…" className="input max-w-xs" />
        <label htmlFor="cf" className="sr-only">Category</label>
        <select id="cf" value={filter} onChange={(e) => setFilter(e.target.value)} className="input w-auto">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </select>
      </div>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-grid font-mono text-xs uppercase">
              <tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Category</th><th className="px-4 py-3 text-right">Used in</th><th className="px-4 py-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c._id} className="border-t border-grid hover:bg-paper">
                  <td className="px-4 py-2.5">
                    <button
                      className="text-left font-semibold hover:underline"
                      onClick={() => setDraft({ _id: c._id, name: c.name, category: c.category, description: c.description || '', aliases: c.aliases || [], image: c.image?.url ? c.image : undefined, specs: c.specs || [] })}
                    >
                      {c.name}
                    </button>
                    {!!c.aliases?.length && <span className="block font-mono text-[11px] text-muted">aka {c.aliases.join(', ')}</span>}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-xs">{CATEGORY_LABELS[c.category]}</td>
                  <td className="px-4 py-2.5 text-right font-mono">{c.guideCount} guide{c.guideCount === 1 ? '' : 's'}</td>
                  <td className="px-4 py-2.5 text-right">
                    <button onClick={() => remove(c)} className="rounded p-1.5 text-muted hover:bg-grid hover:text-danger" aria-label={`Delete ${c.name}`}><Icon name="trash" size={16} /></button>
                  </td>
                </tr>
              ))}
              {items && shown.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-muted">Nothing found.</td></tr>}
            </tbody>
          </table>
        </div>

        {draft && (
          <form onSubmit={save} className="xl:sticky xl:top-6">
            <Panel title={draft._id ? 'Edit component' : 'New component'}>
              <div className="flex flex-col gap-4">
                <div>
                  <label htmlFor="c-name" className="label">Name</label>
                  <input id="c-name" required value={draft.name} onChange={(e) => set('name', e.target.value)} className="input" placeholder="Arduino UNO R3" />
                </div>
                <div>
                  <label htmlFor="c-cat" className="label">Category</label>
                  <select id="c-cat" value={draft.category} onChange={(e) => set('category', e.target.value)} className="input">
                    {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
                  </select>
                  <p className="hint">Projects show components by category in their configurator slots.</p>
                </div>
                <div>
                  <label htmlFor="c-alias" className="label">Other names (for search)</label>
                  <TagInput id="c-alias" value={draft.aliases} onChange={(v) => set('aliases', v)} placeholder="uno, uno r3" />
                </div>
                <div>
                  <label htmlFor="c-desc" className="label">Short description</label>
                  <textarea id="c-desc" rows={2} value={draft.description} onChange={(e) => set('description', e.target.value)} className="input" />
                </div>
                <fieldset>
                  <legend className="label">Specs</legend>
                  {draft.specs.map((s, i) => (
                    <div key={i} className="mb-2 flex gap-2">
                      <label className="sr-only" htmlFor={`sp-l-${i}`}>Spec name</label>
                      <input id={`sp-l-${i}`} value={s.label} onChange={(e) => set('specs', draft.specs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} placeholder="Logic voltage" className="input py-1.5 text-sm" />
                      <label className="sr-only" htmlFor={`sp-v-${i}`}>Spec value</label>
                      <input id={`sp-v-${i}`} value={s.value} onChange={(e) => set('specs', draft.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} placeholder="5 V" className="input py-1.5 text-sm" />
                      <button type="button" aria-label="Remove spec" onClick={() => set('specs', draft.specs.filter((_, j) => j !== i))} className="rounded px-2 text-muted hover:bg-grid hover:text-danger"><Icon name="x" size={16} /></button>
                    </div>
                  ))}
                  <button type="button" className="btn-outline btn-sm border-dashed" onClick={() => set('specs', [...draft.specs, { label: '', value: '' }])}><Icon name="plus" size={14} /> Add spec</button>
                </fieldset>
                <ImageField label="Photo" value={draft.image} onChange={(m) => set('image', m)} />
                <div className="flex gap-2">
                  <button className="btn-primary flex-1" disabled={saving}>{saving ? 'Saving…' : 'Save component'}</button>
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
