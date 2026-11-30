'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { timeAgo } from '@/lib/format';
import type { ContentRequest } from '@/lib/types';
import { AdminPage, useAdmin } from '@/components/admin/AdminShell';
import { Panel, StatusPill } from '@/components/admin/Fields';
import { Icon } from '@/components/Icon';

type Stats = {
  counts: { published: number; drafts: number; projects: number; components: number; openRequests: number; openHelp?: number };
  topRequests: ContentRequest[];
  recentGuides: { _id: string; title: string; status: string; updatedAt: string; project?: { title: string } }[];
  popularGuides: { _id: string; title: string; slug: string; views: number; helpful?: { yes: number; no: number } }[];
};

export default function DashboardPage() {
  const { admin } = useAdmin();
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    api<Stats>('/admin/stats').then(setStats).catch(() => {});
  }, []);

  const tiles = stats
    ? [
        { label: 'Published guides', value: stats.counts.published, href: '/admin/guides?status=published' },
        { label: 'Drafts', value: stats.counts.drafts, href: '/admin/guides?status=draft' },
        { label: 'Open requests', value: stats.counts.openRequests, href: '/admin/requests', hot: stats.counts.openRequests > 0 },
        { label: 'Stuck reports', value: stats.counts.openHelp || 0, href: '/admin/help', hot: (stats.counts.openHelp || 0) > 0 },
        { label: 'Projects', value: stats.counts.projects, href: '/admin/projects' },
        { label: 'Components', value: stats.counts.components, href: '/admin/components' },
      ]
    : [];

  return (
    <AdminPage eyebrow="// mission control" title={`Hi ${admin?.name?.split(' ')[0] || 'there'}`} actions={<Link href="/admin/guides/new" className="btn-primary"><Icon name="plus" size={16} /> New guide</Link>}>
      {!stats ? (
        <p className="font-mono text-sm text-muted">Loading…</p>
      ) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {tiles.map((t) => (
              <Link key={t.label} href={t.href} className={`card card-hover p-4 ${t.hot ? 'bg-accent' : ''}`}>
                <span className="block font-mono text-3xl font-bold">{t.value}</span>
                <span className="text-sm">{t.label}</span>
              </Link>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Most-wanted requests">
              {stats.topRequests.length ? (
                <ul className="flex flex-col divide-y divide-grid">
                  {stats.topRequests.map((r) => (
                    <li key={r._id} className="flex items-center gap-3 py-3">
                      <span className="badge bg-ink text-paper">{r.votes} ▲</span>
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-sm">{r.project?.title || r.projectIdea}</b>
                        <span className="block truncate font-mono text-xs text-muted">{[...r.components.map((c) => c.name), r.otherComponents].filter(Boolean).join(' + ')}</span>
                      </div>
                      <Link href={`/admin/guides/new?request=${r._id}`} className="btn-outline btn-sm">Write it</Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted">No open requests. 🎉</p>
              )}
            </Panel>

            <Panel title="Recently edited">
              <ul className="flex flex-col divide-y divide-grid">
                {stats.recentGuides.map((g) => (
                  <li key={g._id} className="flex items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/admin/guides/${g._id}`} className="block truncate text-sm font-semibold hover:underline">{g.title}</Link>
                      <span className="font-mono text-xs text-muted">{g.project?.title} · {timeAgo(g.updatedAt)}</span>
                    </div>
                    <StatusPill status={g.status} />
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel title="Most viewed" className="lg:col-span-2">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="font-mono text-xs text-muted uppercase">
                    <tr><th className="py-2">Guide</th><th className="py-2 text-right">Views</th><th className="py-2 text-right">Worked / stuck</th></tr>
                  </thead>
                  <tbody>
                    {stats.popularGuides.map((g) => (
                      <tr key={g._id} className="border-t border-grid">
                        <td className="py-2.5"><Link href={`/admin/guides/${g._id}`} className="font-semibold hover:underline">{g.title}</Link></td>
                        <td className="py-2.5 text-right font-mono">{g.views}</td>
                        <td className="py-2.5 text-right font-mono">{g.helpful?.yes || 0} / {g.helpful?.no || 0}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </div>
        </div>
      )}
    </AdminPage>
  );
}
