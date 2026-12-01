import type { Metadata } from 'next';
import Link from 'next/link';
import { serverGet } from '@/lib/server-api';
import type { GuideCard as GuideCardT, Project } from '@/lib/types';
import { PageHeader } from '@/components/site/PageHeader';
import { EmptyState, GuideCard } from '@/components/site/Cards';
import { Icon } from '@/components/Icon';

export const metadata: Metadata = { title: 'All guides', description: 'Search every robot build by project, board, motor driver or keyword.' };

type SP = Promise<Record<string, string | undefined>>;

export default async function GuidesPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const q = sp.q || '';
  const page = Math.max(1, Number(sp.page) || 1);
  const qs = new URLSearchParams();
  for (const k of ['q', 'project', 'difficulty', 'sort', 'tag'] as const) if (sp[k]) qs.set(k, sp[k]!);
  qs.set('page', String(page));
  qs.set('limit', '12');

  const [res, projectsRes] = await Promise.all([
    serverGet<{ guides: GuideCardT[]; total: number; pages: number }>(`/guides?${qs}`, 30),
    serverGet<{ projects: Project[] }>('/projects'),
  ]);
  const guides = res?.guides || [];
  const projects = projectsRes?.projects || [];

  const pageHref = (n: number) => {
    const p = new URLSearchParams(qs);
    p.set('page', String(n));
    p.delete('limit');
    return `/guides?${p}`;
  };

  return (
    <>
      <PageHeader eyebrow="// guides" title={q ? `Results for “${q}”` : 'All guides'} text="Search by robot, board, motor driver or any part name. Every word you type must match.">
        <form action="/guides" role="search" className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_auto]">
          <div>
            <label htmlFor="g-q" className="sr-only">Search</label>
            <input id="g-q" name="q" defaultValue={q} className="input" placeholder="e.g. esp32 tb6612" />
          </div>
          <div>
            <label htmlFor="g-project" className="sr-only">Project</label>
            <select id="g-project" name="project" defaultValue={sp.project || ''} className="input">
              <option value="">All projects</option>
              {projects.map((p) => <option key={p._id} value={p.slug}>{p.title}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="g-diff" className="sr-only">Difficulty</label>
            <select id="g-diff" name="difficulty" defaultValue={sp.difficulty || ''} className="input">
              <option value="">Any level</option>
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label htmlFor="g-sort" className="sr-only">Sort</label>
            <select id="g-sort" name="sort" defaultValue={sp.sort || ''} className="input">
              <option value="">Newest</option>
              <option value="popular">Most viewed</option>
            </select>
          </div>
          <button className="btn-dark"><Icon name="search" size={16} /> Search</button>
        </form>
      </PageHeader>

      <div className="container-x py-10">
        <p className="mb-5 font-mono text-xs text-muted">{res?.total || 0} guide{res?.total === 1 ? '' : 's'} found</p>
        {guides.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-reveal="stagger">
            {guides.map((g) => <GuideCard key={g._id} guide={g} />)}
          </div>
        ) : (
          <EmptyState title="No guide matches that yet">
            Try fewer words, or{' '}
            <Link href="/request" className="font-semibold text-accent-dark underline">request a guide for your parts</Link>.
          </EmptyState>
        )}
        {(res?.pages || 0) > 1 && (
          <nav aria-label="Pagination" className="mt-10 flex items-center justify-center gap-2">
            {page > 1 && <Link className="btn-outline" href={pageHref(page - 1)}>Previous</Link>}
            <span className="px-3 font-mono text-sm">Page {page} of {res?.pages}</span>
            {page < (res?.pages || 0) && <Link className="btn-outline" href={pageHref(page + 1)}>Next</Link>}
          </nav>
        )}
      </div>
    </>
  );
}
