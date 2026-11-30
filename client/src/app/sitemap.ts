import type { MetadataRoute } from 'next';
import { serverGet } from '@/lib/server-api';
import type { GuideCard, Project } from '@/lib/types';

const site = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [projects, guides] = await Promise.all([
    serverGet<{ projects: Project[] }>('/projects', 3600),
    serverGet<{ guides: GuideCard[] }>('/guides?limit=48', 3600),
  ]);
  return [
    { url: site, changeFrequency: 'weekly', priority: 1 },
    { url: `${site}/projects`, changeFrequency: 'weekly' },
    { url: `${site}/guides`, changeFrequency: 'daily' },
    ...(projects?.projects || []).map((p) => ({ url: `${site}/projects/${p.slug}`, changeFrequency: 'weekly' as const })),
    ...(guides?.guides || []).map((g) => ({ url: `${site}/guides/${g.slug}`, lastModified: g.publishedAt, changeFrequency: 'monthly' as const })),
  ];
}
