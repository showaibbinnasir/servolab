import type { Metadata } from 'next';
import { serverGet } from '@/lib/server-api';
import type { Component, ContentRequest, Project } from '@/lib/types';
import { PageHeader } from '@/components/site/PageHeader';
import { RequestForm } from '@/components/site/RequestForm';

export const metadata: Metadata = { title: 'Request a guide', description: 'Ask for a build guide for the exact components you have.' };

const STATUS_LABEL: Record<string, string> = { open: 'Open', planned: 'Planned', 'in-progress': 'Being written' };

export default async function RequestPage() {
  const [projectsRes, componentsRes, popularRes] = await Promise.all([
    serverGet<{ projects: Project[] }>('/projects'),
    serverGet<{ components: Component[] }>('/components'),
    serverGet<{ requests: ContentRequest[] }>('/requests/popular', 120),
  ]);
  const popular = popularRes?.requests || [];

  return (
    <>
      <PageHeader
        eyebrow="// request a guide"
        title="Tell us what’s on your desk"
        text="If there’s no guide for your parts yet, ask for one. Identical requests are merged into votes — the most-wanted builds are written first."
      />
      <div className="container-x grid items-start gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_340px]">
        <RequestForm projects={projectsRes?.projects || []} components={componentsRes?.components || []} />
        <aside className="card p-5">
          <h2 className="mb-1 text-lg font-bold">Most wanted right now</h2>
          <p className="mb-4 text-sm text-muted">Asking for the same parts adds your vote.</p>
          {popular.length ? (
            <ol className="flex flex-col gap-3">
              {popular.map((r) => (
                <li key={r._id} className="border-t border-dashed border-line pt-3">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-sm">{r.project?.title || r.projectIdea}</b>
                    <span className="badge bg-ink text-paper">{r.votes} ▲</span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-muted">
                    {[...r.components.map((c) => c.name), r.otherComponents].filter(Boolean).join(' + ')}
                  </p>
                  <span className="mt-1 inline-block font-mono text-[11px] text-accent-dark">{STATUS_LABEL[r.status] || r.status}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted">No open requests — be the first.</p>
          )}
        </aside>
      </div>
    </>
  );
}
