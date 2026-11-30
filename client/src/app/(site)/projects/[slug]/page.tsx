import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { serverGet } from '@/lib/server-api';
import type { GuideCard, Project } from '@/lib/types';
import { PageHeader } from '@/components/site/PageHeader';
import { Configurator } from '@/components/site/Configurator';
import { DifficultyBadge } from '@/components/site/Cards';

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const res = await serverGet<{ project: Project }>(`/projects/${slug}`);
  if (!res) return { title: 'Project not found' };
  return { title: `${res.project.title} — choose your parts`, description: res.project.summary };
}

export default async function ProjectPage({ params, searchParams }: Params) {
  const { slug } = await params;
  const sp = await searchParams;
  const res = await serverGet<{ project: Project }>(`/projects/${slug}`);
  if (!res) notFound();
  const { project } = res;

  // Restore a shared selection from the URL (?microcontroller=<id>&motor-driver=<id>)
  const initialSelection: Record<string, string> = {};
  for (const slot of project.slots) {
    const v = sp[slot.key];
    if (typeof v === 'string' && slot.options?.some((o) => o._id === v)) initialSelection[slot.key] = v;
  }
  const ids = Object.values(initialSelection).join(',');
  const match = await serverGet<{ exact: GuideCard[]; partial: GuideCard[]; total: number }>(
    `/guides/match?project=${project.slug}&components=${ids}`,
    30,
  );

  return (
    <>
      <PageHeader
        crumbs={[{ href: '/projects', label: 'Projects' }, { href: `/projects/${project.slug}`, label: project.title }]}
        title={project.title}
        text={project.summary}
      >
        <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
          <DifficultyBadge level={project.difficulty} />
          <span>{project.guideCount || 0} documented builds</span>
          <span>· pick your parts to find yours</span>
        </div>
      </PageHeader>
      {project.description && (
        <div className="container-x pt-10">
          <div className="rich max-w-3xl" dangerouslySetInnerHTML={{ __html: project.description }} />
        </div>
      )}
      <div className="container-x py-10">
        <Configurator project={project} initialSelection={initialSelection} initialResult={match || { exact: [], partial: [], total: 0 }} />
      </div>
    </>
  );
}
