import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { serverGet, serverGetAsAdmin } from '@/lib/server-api';
import type { Guide, GuideCard as GuideCardT } from '@/lib/types';
import { CATEGORY_LABELS, cld, formatDate } from '@/lib/format';
import { DifficultyBadge, GuideCard } from '@/components/site/Cards';
import { CodeEnhancer, Helpful, ShareButton, StepDone, Toc, ViewTracker } from '@/components/site/GuideClient';
import { Icon } from '@/components/Icon';

type Params = { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> };
type GuideRes = { guide: Guide; variants: GuideCardT[]; related: GuideCardT[] };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const res = await serverGet<GuideRes>(`/guides/${slug}`);
  if (!res) return { title: 'Guide not found' };
  const g = res.guide;
  const description = g.seo?.metaDescription || g.excerpt;
  return {
    title: g.seo?.metaTitle || g.title,
    description,
    alternates: { canonical: `/guides/${g.slug}` },
    openGraph: { type: 'article', title: g.title, description, images: g.coverImage?.url ? [cld(g.coverImage.url, 1200)] : undefined },
  };
}

export default async function GuidePage({ params, searchParams }: Params) {
  const { slug } = await params;
  const { preview } = await searchParams;
  // ?preview=1 lets a logged-in admin see a draft exactly as it will look
  const res = preview ? await serverGetAsAdmin<GuideRes>(`/guides/${slug}?preview=1`) : await serverGet<GuideRes>(`/guides/${slug}`);
  if (!res) notFound();
  const { guide, variants, related } = res;
  const stepId = (i: number) => guide.steps[i]._id || String(i);
  const myParts = new Set(guide.components.map((c) => c.component?._id));

  const toc = [
    { id: 'overview', label: 'Overview' },
    { id: 'parts', label: 'What you need' },
    ...guide.steps.map((s, i) => ({ id: `step-${i + 1}`, label: `${i + 1}. ${s.title}`, stepId: stepId(i) })),
    ...(guide.faqs.length ? [{ id: 'faq', label: 'Common problems' }] : []),
    ...(variants.length ? [{ id: 'variants', label: 'Other part combos' }] : []),
  ];

  // Structured data: HowTo + FAQPage help this rank in search results
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'HowTo',
      name: guide.title,
      description: guide.excerpt,
      supply: guide.components.map((c) => ({ '@type': 'HowToSupply', name: c.component?.name })),
      tool: guide.tools.map((t) => ({ '@type': 'HowToTool', name: t })),
      step: guide.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, url: `/guides/${guide.slug}#step-${i + 1}` })),
    },
    ...(guide.faqs.length
      ? [{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: guide.faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer.replace(/<[^>]+>/g, ' ') } })),
        }]
      : []),
  ];

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      <ViewTracker slug={guide.slug} />
      <CodeEnhancer />

      {guide.status === 'draft' && (
        <div className="bg-accent py-2 text-center font-mono text-xs font-bold">DRAFT PREVIEW — not visible to the public</div>
      )}

      <header className="border-b-[6px] border-accent bg-ink text-[#e9e7e0]">
        <div className="container-x grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-center">
          <div className="flex flex-col gap-5">
            <nav aria-label="Breadcrumb" className="font-mono text-xs text-soft">
              <Link href="/projects" className="hover:text-white">Projects</Link> /{' '}
              <Link href={`/projects/${guide.project.slug}`} className="hover:text-white">{guide.project.title}</Link>
            </nav>
            <div className="flex flex-wrap gap-2">
              <span className="badge bg-accent text-ink">{guide.project.title}</span>
              <DifficultyBadge level={guide.difficulty} />
            </div>
            <h1 className="text-4xl leading-[1.08] font-bold tracking-tight text-white sm:text-5xl">{guide.title}</h1>
            {guide.excerpt && <p className="max-w-2xl text-lg leading-relaxed text-soft">{guide.excerpt}</p>}
            <dl className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-sm">
              {guide.estimatedTime && <div className="flex gap-2"><dt className="text-soft">Build time</dt><dd>{guide.estimatedTime}</dd></div>}
              <div className="flex gap-2"><dt className="text-soft">Steps</dt><dd>{guide.steps.length}</dd></div>
              <div className="flex gap-2"><dt className="text-soft">Read</dt><dd>{guide.readingTime} min</dd></div>
              {guide.costEstimate && <div className="flex gap-2"><dt className="text-soft">Cost</dt><dd>{guide.costEstimate}</dd></div>}
              <div className="flex gap-2"><dt className="text-soft">Updated</dt><dd>{formatDate(guide.updatedAt || guide.publishedAt)}</dd></div>
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <a href="#step-1" className="btn-primary px-5">Start building <Icon name="arrow" size={16} /></a>
              <ShareButton />
              {guide.author?.name && <span className="font-mono text-xs text-soft">by {guide.author.name}</span>}
            </div>
          </div>
          <div className="bg-blueprint-dark overflow-hidden rounded-xl border border-edge bg-graphite">
            {guide.coverImage?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={cld(guide.coverImage.url, 900)} alt="" className="aspect-[4/3] w-full object-cover" />
            ) : (
              <ul className="flex aspect-[4/3] flex-col justify-center gap-2 p-6 font-mono text-sm">
                {guide.components.map((c) => (
                  <li key={c.component?._id} className="flex justify-between gap-3 border-b border-dashed border-edge pb-2">
                    <span>{c.component?.name}</span>
                    <span className="text-accent">×{c.quantity}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </header>

      <div className="container-x grid gap-10 py-12 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="hidden lg:block">
          <div className="sticky top-20">
            <Toc slug={guide.slug} items={toc} stepCount={guide.steps.length} />
          </div>
        </aside>

        <div className="flex max-w-3xl min-w-0 flex-col gap-14">
          <section id="overview" className="scroll-mt-24">
            {guide.intro ? <div className="rich" dangerouslySetInnerHTML={{ __html: guide.intro }} /> : <p className="rich">{guide.excerpt}</p>}
          </section>

          <section id="parts" className="scroll-mt-24" aria-labelledby="parts-h">
            <h2 id="parts-h" className="mb-4 text-2xl font-bold">What you need</h2>
            <div className="card overflow-x-auto">
              <table className="w-full text-left text-[15px]">
                <thead className="bg-grid font-mono text-xs uppercase">
                  <tr><th className="px-4 py-3">Component</th><th className="px-4 py-3">Type</th><th className="px-4 py-3 text-right">Qty</th></tr>
                </thead>
                <tbody>
                  {guide.components.map((c) => (
                    <tr key={c.component?._id} className="border-t border-grid align-top">
                      <td className="px-4 py-3">
                        <b>{c.component?.name}</b>
                        {c.note && <span className="block text-sm text-muted">{c.note}</span>}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">{CATEGORY_LABELS[c.component?.category] || c.component?.category}</td>
                      <td className="px-4 py-3 text-right font-mono">{c.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {guide.tools.length > 0 && (
              <div className="mt-5">
                <h3 className="mb-2 font-bold">Tools</h3>
                <ul className="flex flex-wrap gap-2">
                  {guide.tools.map((t) => <li key={t} className="chip border-line bg-white text-ink">{t}</li>)}
                </ul>
              </div>
            )}
            <p className="mt-5 text-sm text-muted">
              Different parts?{' '}
              <Link href={`/projects/${guide.project.slug}`} className="font-semibold text-accent-dark underline">Find the build for your components</Link>
            </p>
          </section>

          <div className="flex flex-col gap-12">
            {guide.steps.map((s, i) => (
              <section key={stepId(i)} id={`step-${i + 1}`} className="scroll-mt-24" aria-labelledby={`step-${i + 1}-h`}>
                <div className="mb-4 flex items-start gap-4 border-t-[3px] border-ink pt-4">
                  <span className="font-mono text-3xl leading-none font-bold text-accent-dark">{String(i + 1).padStart(2, '0')}</span>
                  <h2 id={`step-${i + 1}-h`} className="flex-1 text-2xl leading-tight font-bold">{s.title}</h2>
                </div>
                <div className="rich" dangerouslySetInnerHTML={{ __html: s.content }} />
                <div className="mt-5 flex items-center justify-between gap-3">
                  <StepDone slug={guide.slug} stepId={stepId(i)} />
                  {i < guide.steps.length - 1 ? (
                    <a href={`#step-${i + 2}`} className="flex items-center gap-1 text-sm font-semibold text-accent-dark">
                      Next step <Icon name="arrow" size={14} />
                    </a>
                  ) : guide.faqs.length ? (
                    <a href="#faq" className="flex items-center gap-1 text-sm font-semibold text-accent-dark">Troubleshooting <Icon name="arrow" size={14} /></a>
                  ) : null}
                </div>
              </section>
            ))}
          </div>

          {guide.faqs.length > 0 && (
            <section id="faq" className="scroll-mt-24" aria-labelledby="faq-h">
              <span className="eyebrow">{'// troubleshooting'}</span>
              <h2 id="faq-h" className="mt-1 mb-4 text-2xl font-bold">Common problems &amp; fixes</h2>
              <div className="flex flex-col gap-3">
                {guide.faqs.map((f, i) => (
                  <details key={f._id || i} className="card group px-5 open:shadow-[4px_4px_0_var(--color-accent)]">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                      {f.question}
                      <Icon name="chevron" size={18} className="transition group-open:rotate-180" />
                    </summary>
                    <div className="rich rich-sm border-t border-dashed border-line py-4" dangerouslySetInnerHTML={{ __html: f.answer }} />
                  </details>
                ))}
              </div>
              <p className="mt-4 text-sm text-muted">
                Problem not listed? <Link href="/request" className="font-semibold text-accent-dark underline">Tell us</Link> and we&apos;ll add it.
              </p>
            </section>
          )}

          <div className="card bg-paper p-5"><Helpful slug={guide.slug} /></div>

          {variants.length > 0 && (
            <section id="variants" className="scroll-mt-24" aria-labelledby="var-h">
              <h2 id="var-h" className="mb-1 text-2xl font-bold">Same robot, different parts</h2>
              <p className="mb-5 text-muted">Green tags are parts this guide also uses.</p>
              <div className="grid gap-5 sm:grid-cols-2">
                {variants.slice(0, 4).map((v) => <GuideCard key={v._id} guide={v} selected={[...myParts]} />)}
              </div>
            </section>
          )}

          {related.length > 0 && (
            <section aria-labelledby="rel-h">
              <h2 id="rel-h" className="mb-5 text-2xl font-bold">You might also like</h2>
              <div className="grid gap-5 sm:grid-cols-2">
                {related.map((v) => <GuideCard key={v._id} guide={v} />)}
              </div>
            </section>
          )}

          {guide.tags.length > 0 && (
            <ul aria-label="Tags" className="flex flex-wrap gap-2">
              {guide.tags.map((t) => (
                <li key={t}><Link href={`/guides?tag=${encodeURIComponent(t)}`} className="chip border-line bg-white text-muted hover:border-ink">#{t}</Link></li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </article>
  );
}
