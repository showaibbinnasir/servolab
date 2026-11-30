'use client';

import { useMemo, useState } from 'react';
import { api, ApiError } from '@/lib/api';
import { CATEGORY_LABELS, cx } from '@/lib/format';
import type { Component, Project } from '@/lib/types';
import { Icon } from '@/components/Icon';

type Props = {
  /** Fixed project + parts (inline form on a project page) */
  project?: Pick<Project, '_id' | 'title'>;
  presetComponents?: Pick<Component, '_id' | 'name'>[];
  /** Full form (request page): let the user choose */
  projects?: Pick<Project, '_id' | 'title'>[];
  components?: Component[];
  compact?: boolean;
};

export function RequestForm({ project, presetComponents = [], projects, components, compact }: Props) {
  const [projectId, setProjectId] = useState(project?._id || '');
  const [projectIdea, setProjectIdea] = useState('');
  const [picked, setPicked] = useState<string[]>(presetComponents.map((c) => c._id));
  const [form, setForm] = useState({ otherComponents: '', name: '', email: '', message: '', website: '' });
  const [state, setState] = useState<{ status: 'idle' | 'sending' | 'done' | 'error'; text?: string }>({ status: 'idle' });

  const grouped = useMemo(() => {
    const g: Record<string, Component[]> = {};
    for (const c of components || []) (g[c.category] ||= []).push(c);
    return g;
  }, [components]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ status: 'sending' });
    try {
      const res = await api<{ votes: number; merged: boolean }>('/requests', {
        body: { project: projectId === 'other' ? undefined : projectId, projectIdea: projectId === 'other' ? projectIdea : '', components: picked, ...form },
      });
      setState({
        status: 'done',
        text: res.merged
          ? `Added your vote — ${res.votes} people want this build. We’ll prioritise it.`
          : 'Request received! We’ll email you when the guide is published.',
      });
    } catch (err) {
      setState({ status: 'error', text: err instanceof ApiError ? err.message : 'Could not send. Please try again.' });
    }
  }

  if (state.status === 'done') {
    return (
      <div role="status" className="card flex items-start gap-3 border-ok bg-ok-soft p-5 text-ok">
        <Icon name="check" size={22} />
        <p className="font-semibold">{state.text}</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={cx('flex flex-col gap-5', !compact && 'card p-6 sm:p-8')}>
      {projects && (
        <div>
          <label htmlFor="rq-project" className="label">What do you want to build?</label>
          <select id="rq-project" className="input" value={projectId} onChange={(e) => setProjectId(e.target.value)} required>
            <option value="">Choose a project…</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>{p.title}</option>
            ))}
            <option value="other">Something else…</option>
          </select>
          {projectId === 'other' && (
            <input className="input mt-2" placeholder="Describe the robot, e.g. a sumo robot" value={projectIdea} onChange={(e) => setProjectIdea(e.target.value)} required />
          )}
        </div>
      )}

      {presetComponents.length > 0 && !components && (
        <div>
          <span className="label">Your parts</span>
          <ul className="flex flex-wrap gap-2">
            {presetComponents.map((c) => (
              <li key={c._id} className="chip border-ink bg-white text-ink">{c.name}</li>
            ))}
          </ul>
        </div>
      )}

      {components && (
        <fieldset>
          <legend className="label">Which parts do you have? <span className="font-normal text-muted">(pick all that apply)</span></legend>
          <div className="flex flex-col gap-3">
            {Object.entries(grouped).map(([cat, list]) => (
              <div key={cat}>
                <span className="mb-1.5 block font-mono text-xs text-muted uppercase">{CATEGORY_LABELS[cat] || cat}</span>
                <div className="flex flex-wrap gap-2">
                  {list.map((c) => {
                    const on = picked.includes(c._id);
                    return (
                      <button
                        type="button"
                        key={c._id}
                        aria-pressed={on}
                        onClick={() => toggle(c._id)}
                        className={cx('chip min-h-9 border-[1.5px] text-[13px]', on ? 'border-ink bg-ink text-paper' : 'border-line bg-white text-ink hover:border-ink')}
                      >
                        {on && <Icon name="check" size={12} />} {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor="rq-other" className="label">Other parts not in the list</label>
        <input id="rq-other" className="input" placeholder="e.g. SG90 servo, MPU6050, 12 V battery" value={form.otherComponents} onChange={set('otherComponents')} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="rq-name" className="label">Name <span className="font-normal text-muted">(optional)</span></label>
          <input id="rq-name" className="input" autoComplete="name" value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label htmlFor="rq-email" className="label">Email <span className="font-normal text-muted">(to get notified)</span></label>
          <input id="rq-email" type="email" className="input" autoComplete="email" value={form.email} onChange={set('email')} />
        </div>
      </div>
      <div>
        <label htmlFor="rq-msg" className="label">Anything we should know?</label>
        <textarea id="rq-msg" rows={3} className="input" placeholder="Competition rules, what you’ve tried, where you got stuck…" value={form.message} onChange={set('message')} />
      </div>
      {/* Honeypot: hidden from people, bots fill it in */}
      <div aria-hidden="true" className="absolute -left-[9999px]">
        <label htmlFor="rq-web">Website</label>
        <input id="rq-web" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
      </div>

      {state.status === 'error' && <p role="alert" className="font-semibold text-danger">{state.text}</p>}
      <button className="btn-primary self-start px-6" disabled={state.status === 'sending'}>
        <Icon name="send" size={16} /> {state.status === 'sending' ? 'Sending…' : 'Request this guide'}
      </button>
    </form>
  );
}
