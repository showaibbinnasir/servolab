'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, ApiError, revalidateSite } from '@/lib/api';
import { cx, formatBDT, partsCost, slugify } from '@/lib/format';
import type { Component, ContentRequest, Diagram, Difficulty, Guide, Media, Project } from '@/lib/types';
import { DiagramEditorLazy } from '@/components/diagram/Lazy';
import { RichEditor } from '@/components/admin/RichEditor';
import { ComponentPicker, ImageField, Panel, StatusPill, TagInput, type ComponentRow } from '@/components/admin/Fields';
import { useAdmin } from '@/components/admin/AdminShell';
import { Icon } from '@/components/Icon';

type Item = { key: string; _id?: string };
type StepItem = Item & { title: string; content: string; open: boolean };
type FaqItem = Item & { question: string; answer: string; open: boolean };
type DiagramItem = Diagram & { key: string };

type Form = {
  title: string;
  slug: string;
  project: string;
  excerpt: string;
  coverImage?: Media;
  intro: string;
  components: ComponentRow[];
  tools: string[];
  steps: StepItem[];
  faqs: FaqItem[];
  diagrams: DiagramItem[];
  tags: string[];
  difficulty: Difficulty;
  estimatedTime: string;
  costEstimate: string;
  status: 'draft' | 'published';
  featured: boolean;
  seo: { metaTitle: string; metaDescription: string };
  authorName: string;
};

const newKey = () => Math.random().toString(36).slice(2, 10);
const emptyStep = (): StepItem => ({ key: newKey(), title: '', content: '', open: true });
const emptyFaq = (): FaqItem => ({ key: newKey(), question: '', answer: '', open: true });

const blank = (): Form => ({
  title: '',
  slug: '',
  project: '',
  excerpt: '',
  intro: '',
  components: [],
  tools: [],
  steps: [emptyStep()],
  faqs: [],
  diagrams: [],
  tags: [],
  difficulty: 'beginner',
  estimatedTime: '',
  costEstimate: '',
  status: 'draft',
  featured: false,
  seo: { metaTitle: '', metaDescription: '' },
  authorName: '',
});

function fromGuide(g: Guide): Form {
  return {
    title: g.title,
    slug: g.slug,
    project: typeof g.project === 'string' ? g.project : g.project?._id,
    excerpt: g.excerpt || '',
    coverImage: g.coverImage?.url ? g.coverImage : undefined,
    intro: g.intro || '',
    components: g.components.filter((c) => c.component).map((c) => ({ component: c.component, quantity: c.quantity, note: c.note })),
    tools: g.tools || [],
    steps: g.steps.map((s) => ({ key: s._id || newKey(), _id: s._id, title: s.title, content: s.content, open: false })),
    faqs: g.faqs.map((f) => ({ key: f._id || newKey(), _id: f._id, question: f.question, answer: f.answer, open: false })),
    diagrams: (g.diagrams || []).map((d) => ({ ...d, key: d._id || newKey() })),
    tags: g.tags || [],
    difficulty: g.difficulty,
    estimatedTime: g.estimatedTime || '',
    costEstimate: g.costEstimate || '',
    status: g.status,
    featured: Boolean(g.featured),
    seo: { metaTitle: g.seo?.metaTitle || '', metaDescription: g.seo?.metaDescription || '' },
    authorName: g.author?.name || '',
  };
}

function move<T>(list: T[], from: number, to: number) {
  if (to < 0 || to >= list.length) return list;
  const copy = [...list];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}

export function GuideEditor({ guideId, requestId }: { guideId?: string; requestId?: string }) {
  const router = useRouter();
  const { toast } = useAdmin();
  const [form, setForm] = useState<Form>(blank);
  const [projects, setProjects] = useState<Project[]>([]);
  const [catalog, setCatalog] = useState<Component[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slugTouched, setSlugTouched] = useState(Boolean(guideId));
  const [fromRequest, setFromRequest] = useState<ContentRequest | null>(null);
  const [savedSlug, setSavedSlug] = useState('');
  const [activeDiagram, setActiveDiagram] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const [p, c] = await Promise.all([api<{ projects: Project[] }>('/projects?all=1'), api<{ components: Component[] }>('/components')]);
        setProjects(p.projects);
        setCatalog(c.components);
        if (guideId) {
          const { guide } = await api<{ guide: Guide }>(`/admin/guides/${guideId}`);
          setForm(fromGuide(guide));
          setSavedSlug(guide.slug);
        } else if (requestId) {
          const { request } = await api<{ request: ContentRequest }>(`/requests/${requestId}`);
          setFromRequest(request);
          setForm((f) => ({
            ...f,
            project: request.project?._id || '',
            components: request.components.map((comp) => ({ component: comp, quantity: 1 })),
          }));
        }
      } catch (err) {
        toast((err as Error).message, 'error');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guideId, requestId]);

  const set = useCallback(<K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
  }, []);

  // Warn before leaving with unsaved changes
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const save = useCallback(
    async (status?: Form['status']) => {
      setSaving(true);
      setErrors({});
      const payload = {
        ...form,
        status: status || form.status,
        slug: form.slug || slugify(form.title),
        components: form.components.map((c) => ({ component: c.component._id, quantity: c.quantity, note: c.note })),
        steps: form.steps.map(({ _id, title, content }) => ({ _id, title, content })),
        faqs: form.faqs.map(({ _id, question, answer }) => ({ _id, question, answer })),
        diagrams: form.diagrams.map(({ title, nodes, wires }) => ({ title, nodes, wires })),
        fulfillsRequest: requestId,
      };
      try {
        const res = guideId
          ? await api<{ guide: Guide }>(`/admin/guides/${guideId}`, { method: 'PUT', body: payload })
          : await api<{ guide: Guide }>('/admin/guides', { method: 'POST', body: payload });
        setDirty(false);
        setForm((f) => ({ ...f, status: res.guide.status, slug: res.guide.slug }));
        setSavedSlug(res.guide.slug);
        await revalidateSite();
        toast(res.guide.status === 'published' ? 'Published — live on the site' : 'Draft saved');
        if (!guideId) router.replace(`/admin/guides/${res.guide._id}`);
      } catch (err) {
        if (err instanceof ApiError && err.details) setErrors(err.details);
        toast((err as Error).message, 'error');
      } finally {
        setSaving(false);
      }
    },
    [form, guideId, requestId, router, toast],
  );

  // Ctrl/Cmd + S saves
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const project = projects.find((p) => p._id === form.project);
  const slotCoverage = useMemo(() => {
    if (!project) return [];
    const cats = new Set(form.components.map((c) => c.component.category));
    return project.slots.map((s) => ({ ...s, covered: cats.has(s.category) }));
  }, [project, form.components]);

  // Parts offered in the diagram editor: this guide's components, with pins from the catalog
  const diagramParts = useMemo(
    () => form.components.map((c) => catalog.find((x) => x._id === c.component._id) || (c.component as Component)),
    [form.components, catalog],
  );
  const cost = partsCost(form.components.map((c) => ({ quantity: c.quantity, component: catalog.find((x) => x._id === c.component._id) })));
  const updateDiagram = useCallback((key: string, d: Diagram) => {
    setForm((f) => ({ ...f, diagrams: f.diagrams.map((x) => (x.key === key ? { ...x, ...d, title: x.title } : x)) }));
    setDirty(true);
  }, []);

  const updateStep = (i: number, patch: Partial<StepItem>) => set('steps', form.steps.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  const updateFaq = (i: number, patch: Partial<FaqItem>) => set('faqs', form.faqs.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  const toggleStep = (i: number) => setForm((f) => ({ ...f, steps: f.steps.map((s, idx) => (idx === i ? { ...s, open: !s.open } : s)) }));
  const toggleFaq = (i: number) => setForm((f) => ({ ...f, faqs: f.faqs.map((q, idx) => (idx === i ? { ...q, open: !q.open } : q)) }));

  if (loading) return <div className="p-8 font-mono text-sm text-muted">Loading editor…</div>;

  const metaTitle = form.seo.metaTitle || form.title;
  const metaDesc = form.seo.metaDescription || form.excerpt;

  return (
    <div className="px-4 py-6 sm:px-8" style={{ '--editor-sticky-top': '57px' } as React.CSSProperties}>
      {/* Top bar */}
      <div className="sticky top-0 z-30 -mx-4 mb-6 flex flex-wrap items-center gap-3 border-b border-ink/10 bg-paper/95 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
        <Link href="/admin/guides" className="btn-ghost btn-sm"><Icon name="back" size={16} /> Guides</Link>
        <StatusPill status={form.status} />
        <span className="font-mono text-xs text-muted">{saving ? 'Saving…' : dirty ? 'Unsaved changes' : guideId ? 'All changes saved' : 'New guide'}</span>
        <div className="ml-auto flex flex-wrap gap-2">
          {savedSlug && (
            <a href={`/guides/${savedSlug}?preview=1`} target="_blank" rel="noreferrer" className="btn-outline btn-sm"><Icon name="eye" size={15} /> Preview</a>
          )}
          {form.status === 'published' ? (
            <>
              <button className="btn-outline btn-sm" disabled={saving} onClick={() => save('draft')}>Unpublish</button>
              <button className="btn-primary btn-sm" disabled={saving} onClick={() => save('published')}>Update</button>
            </>
          ) : (
            <>
              <button className="btn-outline btn-sm" disabled={saving} onClick={() => save('draft')}>Save draft</button>
              <button className="btn-primary btn-sm" disabled={saving} onClick={() => save('published')}>Publish</button>
            </>
          )}
        </div>
      </div>

      {fromRequest && (
        <div className="card mb-6 flex items-start gap-3 border-accent bg-accent-soft/50 p-4 text-sm">
          <Icon name="inbox" size={18} className="mt-0.5 text-accent-dark" />
          <p>
            Writing for a learner request ({fromRequest.votes} vote{fromRequest.votes === 1 ? '' : 's'}). Project and parts are filled in.
            {fromRequest.otherComponents && <> They also mentioned: <b>{fromRequest.otherComponents}</b>.</>} Publishing marks the request as done.
          </p>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* -------- Main column -------- */}
        <div className="flex min-w-0 flex-col gap-6">
          <Panel>
            <label htmlFor="g-title" className="sr-only">Title</label>
            <input
              id="g-title"
              value={form.title}
              onChange={(e) => {
                set('title', e.target.value);
                if (!slugTouched) set('slug', slugify(e.target.value));
              }}
              placeholder="Guide title, e.g. Bluetooth Soccer Robot with Arduino UNO and L298N"
              className="w-full border-0 bg-transparent text-2xl font-bold outline-none placeholder:text-muted/60 sm:text-3xl"
            />
            {errors.title && <p className="text-sm text-danger">{errors.title}</p>}
            <div className="mt-2 flex items-center gap-1 font-mono text-xs text-muted">
              <span>/guides/</span>
              <label htmlFor="g-slug" className="sr-only">URL slug</label>
              <input
                id="g-slug"
                value={form.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set('slug', slugify(e.target.value));
                }}
                className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-1 py-0.5 hover:border-line focus:border-ink focus:bg-white focus:outline-none"
              />
            </div>
            <div className="mt-4">
              <label htmlFor="g-excerpt" className="label">Short summary</label>
              <textarea id="g-excerpt" rows={2} maxLength={300} value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} className="input" placeholder="One or two sentences shown on cards and in search results." />
              <p className="hint text-right">{form.excerpt.length}/300</p>
            </div>
          </Panel>

          <Panel title="Introduction">
            <RichEditor value={form.intro} onChange={(v) => set('intro', v)} placeholder="What will they build? What will they learn?" label="Introduction" />
          </Panel>

          <Panel title={`Steps (${form.steps.length})`}>
            <ol className="flex flex-col gap-3">
              {form.steps.map((step, i) => (
                <li key={step.key} className="rounded-lg border-[1.5px] border-line bg-paper">
                  <div className="flex items-center gap-2 p-2">
                    <span className="w-8 text-center font-mono text-sm font-bold text-accent-dark">{String(i + 1).padStart(2, '0')}</span>
                    <label htmlFor={`st-${step.key}`} className="sr-only">Step {i + 1} title</label>
                    <input
                      id={`st-${step.key}`}
                      value={step.title}
                      onChange={(e) => updateStep(i, { title: e.target.value })}
                      placeholder="Step title, e.g. Wire the L298N"
                      className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-2 py-1.5 font-semibold hover:border-line focus:border-ink focus:bg-white focus:outline-none"
                    />
                    <button type="button" className="rounded p-1.5 hover:bg-grid disabled:opacity-30" aria-label="Move step up" disabled={i === 0} onClick={() => set('steps', move(form.steps, i, i - 1))}><Icon name="up" size={16} /></button>
                    <button type="button" className="rounded p-1.5 hover:bg-grid disabled:opacity-30" aria-label="Move step down" disabled={i === form.steps.length - 1} onClick={() => set('steps', move(form.steps, i, i + 1))}><Icon name="chevron" size={16} /></button>
                    <button type="button" className="rounded p-1.5 hover:bg-grid" aria-label={step.open ? 'Collapse step' : 'Expand step'} aria-expanded={step.open} onClick={() => toggleStep(i)}>
                      <Icon name="edit" size={16} />
                    </button>
                    <button
                      type="button"
                      className="rounded p-1.5 text-muted hover:bg-grid hover:text-danger"
                      aria-label="Delete step"
                      onClick={() => (step.content && !window.confirm('Delete this step and its content?') ? null : set('steps', form.steps.filter((_, idx) => idx !== i)))}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                  {step.open && (
                    <div className="px-2 pb-2">
                      <RichEditor value={step.content} onChange={(v) => updateStep(i, { content: v })} placeholder="Explain the step. Add wiring tables, photos, videos and code blocks." label={`Step ${i + 1} content`} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
            <button type="button" className="btn-outline mt-3 w-full border-dashed" onClick={() => set('steps', [...form.steps.map((s) => ({ ...s, open: false })), emptyStep()])}>
              <Icon name="plus" size={16} /> Add step
            </button>
          </Panel>

          <Panel title={`FAQ — common problems (${form.faqs.length})`}>
            <p className="-mt-2 mb-3 text-sm text-muted">Add the problems people usually hit with these exact parts, and how to fix them.</p>
            <div className="flex flex-col gap-3">
              {form.faqs.map((faq, i) => (
                <div key={faq.key} className="rounded-lg border-[1.5px] border-line bg-paper p-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 text-center font-mono text-sm font-bold text-accent-dark">Q</span>
                    <label htmlFor={`fq-${faq.key}`} className="sr-only">Question {i + 1}</label>
                    <input
                      id={`fq-${faq.key}`}
                      value={faq.question}
                      onChange={(e) => updateFaq(i, { question: e.target.value })}
                      placeholder="e.g. The motors only spin one way"
                      className="min-w-0 flex-1 rounded border border-transparent bg-transparent px-2 py-1.5 font-semibold hover:border-line focus:border-ink focus:bg-white focus:outline-none"
                    />
                    <button type="button" className="rounded p-1.5 hover:bg-grid disabled:opacity-30" aria-label="Move up" disabled={i === 0} onClick={() => set('faqs', move(form.faqs, i, i - 1))}><Icon name="up" size={16} /></button>
                    <button type="button" className="rounded p-1.5 hover:bg-grid" aria-label={faq.open ? 'Collapse' : 'Expand'} aria-expanded={faq.open} onClick={() => toggleFaq(i)}><Icon name="edit" size={16} /></button>
                    <button type="button" className="rounded p-1.5 text-muted hover:bg-grid hover:text-danger" aria-label="Delete question" onClick={() => set('faqs', form.faqs.filter((_, idx) => idx !== i))}><Icon name="trash" size={16} /></button>
                  </div>
                  {faq.open && (
                    <div className="mt-2">
                      <RichEditor compact value={faq.answer} onChange={(v) => updateFaq(i, { answer: v })} placeholder="The answer / fix" label={`Answer ${i + 1}`} />
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button type="button" className="btn-outline mt-3 w-full border-dashed" onClick={() => set('faqs', [...form.faqs.map((f) => ({ ...f, open: false })), emptyFaq()])}>
              <Icon name="plus" size={16} /> Add question
            </button>
          </Panel>

          <Panel title={`Wiring diagrams (${form.diagrams.length})`}>
            <p className="-mt-2 mb-3 text-sm text-muted">Show how the parts connect. Learners see the diagram and an automatic connection list on the guide page.</p>
            {form.diagrams.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-2" role="tablist" aria-label="Diagrams">
                {form.diagrams.map((d, i) => (
                  <button
                    key={d.key}
                    type="button"
                    role="tab"
                    aria-selected={i === activeDiagram}
                    onClick={() => setActiveDiagram(i)}
                    className={i === activeDiagram ? 'btn-dark btn-sm' : 'btn-outline btn-sm'}
                  >
                    {d.title || `Diagram ${i + 1}`}
                  </button>
                ))}
              </div>
            )}
            {form.diagrams[activeDiagram] && (() => {
              const d = form.diagrams[activeDiagram];
              return (
                <div className="flex flex-col gap-3" key={d.key}>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-60 flex-1">
                      <label htmlFor="dg-title" className="label text-xs">Diagram title</label>
                      <input
                        id="dg-title"
                        value={d.title}
                        onChange={(e) => set('diagrams', form.diagrams.map((x) => (x.key === d.key ? { ...x, title: e.target.value } : x)))}
                        className="input py-2 text-sm"
                      />
                    </div>
                    <button
                      type="button"
                      className="btn-danger btn-sm"
                      onClick={() => {
                        if (d.nodes.length && !window.confirm(`Delete the diagram “${d.title}”?`)) return;
                        set('diagrams', form.diagrams.filter((x) => x.key !== d.key));
                        setActiveDiagram(0);
                      }}
                    >
                      <Icon name="trash" size={14} /> Delete diagram
                    </button>
                  </div>
                  {form.components.length === 0 && (
                    <p className="rounded-md bg-accent-soft/50 px-3 py-2 text-sm">Tip: add the guide&apos;s components in the sidebar first — they then appear in <b>+ Add part</b> with their pins.</p>
                  )}
                  <DiagramEditorLazy value={d} parts={diagramParts} onChange={(next: Diagram) => updateDiagram(d.key, next)} />
                </div>
              );
            })()}
            <button
              type="button"
              className="btn-outline mt-3 w-full border-dashed"
              onClick={() => {
                set('diagrams', [...form.diagrams, { key: newKey(), title: form.diagrams.length ? `Wiring diagram ${form.diagrams.length + 1}` : 'Full wiring', nodes: [], wires: [] }]);
                setActiveDiagram(form.diagrams.length);
              }}
            >
              <Icon name="wire" size={16} /> Add wiring diagram
            </button>
          </Panel>

          <Panel title="Search engine preview">
            <div className="mb-4 rounded-lg border border-grid bg-white p-4">
              <p className="truncate text-xs text-ok">servolab › guides › {form.slug || 'your-guide'}</p>
              <p className="truncate text-lg text-blue-800">{metaTitle || 'Guide title'}</p>
              <p className="line-clamp-2 text-sm text-muted">{metaDesc || 'Summary shown in Google results.'}</p>
            </div>
            <div className="grid gap-4">
              <div>
                <label htmlFor="seo-t" className="label">Meta title <span className="font-normal text-muted">(defaults to the title)</span></label>
                <input id="seo-t" maxLength={70} value={form.seo.metaTitle} onChange={(e) => set('seo', { ...form.seo, metaTitle: e.target.value })} className="input" />
                <p className={cx('hint text-right', metaTitle.length > 60 && 'text-accent-dark')}>{metaTitle.length}/60 recommended</p>
              </div>
              <div>
                <label htmlFor="seo-d" className="label">Meta description <span className="font-normal text-muted">(defaults to the summary)</span></label>
                <textarea id="seo-d" rows={2} maxLength={200} value={form.seo.metaDescription} onChange={(e) => set('seo', { ...form.seo, metaDescription: e.target.value })} className="input" />
                <p className={cx('hint text-right', metaDesc.length > 160 && 'text-accent-dark')}>{metaDesc.length}/160 recommended</p>
              </div>
            </div>
          </Panel>
        </div>

        {/* -------- Sidebar -------- */}
        <div className="flex flex-col gap-6 xl:sticky xl:top-20">
          <Panel title="Project & parts">
            <label htmlFor="g-project" className="label">Project</label>
            <select id="g-project" value={form.project} onChange={(e) => set('project', e.target.value)} className="input">
              <option value="">Choose a project…</option>
              {projects.map((p) => <option key={p._id} value={p._id}>{p.title}</option>)}
            </select>
            {errors.project && <p className="mt-1 text-sm text-danger">{errors.project}</p>}
            <div className="mt-4">
              <span className="label">Components used</span>
              <ComponentPicker all={catalog} value={form.components} onChange={(v) => set('components', v)} />
            </div>
            {form.components.length > 0 && (
              <p className="mt-3 flex justify-between rounded-md bg-paper px-3 py-2 font-mono text-sm">
                <span>Parts cost</span>
                <b>
                  {formatBDT(cost.total)}
                  {cost.unpriced > 0 && <span className="font-normal text-muted"> + {cost.unpriced} unpriced</span>}
                </b>
              </p>
            )}
            {slotCoverage.length > 0 && (
              <div className="mt-4 rounded-md bg-paper p-3">
                <p className="mb-2 font-mono text-[11px] text-muted uppercase">Configurator slots</p>
                <ul className="flex flex-col gap-1 text-sm">
                  {slotCoverage.map((s) => (
                    <li key={s.key} className={cx('flex items-center gap-2', s.covered ? 'text-ok' : 'text-muted')}>
                      <Icon name={s.covered ? 'check' : 'x'} size={14} /> {s.label}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-muted">Learners filter by these. Unset slots still match “any”.</p>
              </div>
            )}
          </Panel>

          <Panel title="Details">
            <div className="flex flex-col gap-4">
              <div>
                <label htmlFor="g-diff" className="label">Difficulty</label>
                <select id="g-diff" value={form.difficulty} onChange={(e) => set('difficulty', e.target.value as Difficulty)} className="input">
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="g-time" className="label">Build time</label>
                  <input id="g-time" value={form.estimatedTime} onChange={(e) => set('estimatedTime', e.target.value)} className="input" placeholder="3–4 hours" />
                </div>
                <div>
                  <label htmlFor="g-cost" className="label">Cost</label>
                  <input id="g-cost" value={form.costEstimate} onChange={(e) => set('costEstimate', e.target.value)} className="input" placeholder="Low" />
                </div>
              </div>
              <div>
                <label htmlFor="g-tools" className="label">Tools needed</label>
                <TagInput id="g-tools" value={form.tools} onChange={(v) => set('tools', v)} placeholder="Screwdriver, jumper wires…" />
              </div>
              <div>
                <label htmlFor="g-tags" className="label">Tags</label>
                <TagInput id="g-tags" value={form.tags} onChange={(v) => set('tags', v.map((t) => t.toLowerCase()))} placeholder="soccer, bluetooth…" />
              </div>
              <div>
                <label htmlFor="g-author" className="label">Author name</label>
                <input id="g-author" value={form.authorName} onChange={(e) => set('authorName', e.target.value)} className="input" placeholder="Shown on the guide" />
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
                Feature this guide (shown first)
              </label>
            </div>
          </Panel>

          <Panel>
            <ImageField value={form.coverImage} onChange={(m) => set('coverImage', m)} />
          </Panel>

          <p className="font-mono text-[11px] text-muted">Tip: Ctrl/⌘ + S saves. Paste or drag images straight into any editor.</p>
        </div>
      </div>
    </div>
  );
}

