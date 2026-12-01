import type { Metadata } from 'next';
import { serverGet } from '@/lib/server-api';
import type { Project } from '@/lib/types';
import { EmptyState, ProjectCard } from '@/components/site/Cards';
import { PageHeader } from '@/components/site/PageHeader';

export const metadata: Metadata = { title: 'Robot projects', description: 'Choose a robot to build, then pick the components you have.' };

export default async function ProjectsPage() {
  const res = await serverGet<{ projects: Project[] }>('/projects');
  const projects = res?.projects || [];
  return (
    <>
      <PageHeader eyebrow="// projects" title="Pick a robot to build" text="Each project has several builds — one for every combination of parts. Choose a project, then tell us what's on your desk." />
      <div className="container-x py-12">
        {projects.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" data-reveal="stagger">
            {projects.map((p) => <ProjectCard key={p._id} project={p} />)}
          </div>
        ) : (
          <EmptyState title="No projects yet" />
        )}
      </div>
    </>
  );
}
