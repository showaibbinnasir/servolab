import Link from 'next/link';
import { Icon } from '@/components/Icon';
import { cld, cx, DIFFICULTY_LABEL, formatBDT, partsCost } from '@/lib/format';
import type { Difficulty, GuideCard as GuideCardT, Project } from '@/lib/types';

export function DifficultyBadge({ level }: { level: Difficulty }) {
  const style = {
    beginner: 'bg-ok-soft text-ok',
    intermediate: 'bg-accent-soft text-accent-dark',
    advanced: 'bg-ink text-paper',
  }[level];
  return <span className={cx('badge', style)}>{DIFFICULTY_LABEL[level]}</span>;
}

/** Blueprint placeholder when there is no cover image yet. */
function Thumb({ url, alt, label }: { url?: string; alt: string; label: string }) {
  return (
    <div className="bg-blueprint-dark relative aspect-[16/9] overflow-hidden bg-graphite">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cld(url, 640)} alt={alt} loading="lazy" className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-[#3a404c]">
          <Icon name="chip" size={56} strokeWidth={1.2} />
        </div>
      )}
      <span className="badge absolute bottom-3 left-3 bg-accent text-ink">{label}</span>
    </div>
  );
}

/**
 * `selected` highlights matching parts in green.
 * `haveIds` (from the part picker) are parts the learner already owns: the link
 * passes them on so the guide's BOM ticks them, and the cost shown excludes them.
 */
export function GuideCard({ guide, selected, haveIds }: { guide: GuideCardT; selected?: string[]; haveIds?: string[] }) {
  const sel = new Set(selected || []);
  const have = new Set(haveIds || []);
  const toBuy = guide.components.filter((c) => c.component && !have.has(c.component._id));
  const cost = partsCost(toBuy);
  const href = haveIds?.length ? `/guides/${guide.slug}?have=${haveIds.join(',')}` : `/guides/${guide.slug}`;
  return (
    <article className="card card-hover group relative flex flex-col overflow-hidden">
      <Thumb url={guide.coverImage?.url} alt="" label={guide.project?.title || 'Guide'} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="text-lg leading-snug font-bold">
          <Link href={href} className="after:absolute after:inset-0 focus:outline-none">
            <span className="relative">{guide.title}</span>
          </Link>
        </h3>
        <ul aria-label="Components" className="flex flex-wrap gap-1.5">
          {guide.components.slice(0, 5).map(({ component }) =>
            component ? (
              <li
                key={component._id}
                className={cx(
                  'chip',
                  sel.has(component._id) ? 'border-ok bg-ok-soft text-ok' : 'border-line text-muted',
                )}
              >
                {sel.has(component._id) && <Icon name="check" size={12} />}
                {component.name}
              </li>
            ) : null,
          )}
        </ul>
        <div className="mt-auto flex items-center gap-3 border-t border-dashed border-line pt-3 font-mono text-xs text-muted">
          <DifficultyBadge level={guide.difficulty} />
          {guide.estimatedTime && (
            <span className="flex items-center gap-1">
              <Icon name="clock" size={13} /> {guide.estimatedTime}
            </span>
          )}
          <span className="ml-auto text-right">
            {cost.total > 0 ? (
              <span title={cost.unpriced ? `${cost.unpriced} part(s) not priced yet` : 'Estimated parts cost (Bangladesh)'} className="font-bold text-ink">
                {have.size ? 'To buy ' : ''}≈ {formatBDT(cost.total)}{cost.unpriced ? '+' : ''}
              </span>
            ) : (
              `${guide.readingTime || 1} min read`
            )}
          </span>
        </div>
      </div>
    </article>
  );
}

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="card card-hover relative flex flex-col overflow-hidden">
      <Thumb url={project.coverImage?.url} alt="" label={`${project.guideCount || 0} builds`} />
      <div className="flex flex-1 flex-col gap-2 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xl font-bold">
            <Link href={`/projects/${project.slug}`} className="after:absolute after:inset-0">
              {project.title}
            </Link>
          </h3>
          <DifficultyBadge level={project.difficulty} />
        </div>
        <p className="leading-relaxed text-muted">{project.summary}</p>
        <span className="mt-auto flex items-center gap-1.5 pt-2 text-sm font-semibold text-accent-dark">
          Choose your parts <Icon name="arrow" size={16} />
        </span>
      </div>
    </article>
  );
}

export function EmptyState({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 border-dashed px-6 py-12 text-center">
      <Icon name="wrench" size={32} className="text-accent-dark" />
      <h3 className="text-lg font-bold">{title}</h3>
      {children && <div className="max-w-md text-muted">{children}</div>}
    </div>
  );
}
