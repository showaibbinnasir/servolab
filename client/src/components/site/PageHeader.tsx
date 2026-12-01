import Link from 'next/link';

export function PageHeader({
  eyebrow,
  title,
  text,
  crumbs,
  children,
}: {
  eyebrow?: string;
  title: string;
  text?: string;
  crumbs?: { href: string; label: string }[];
  children?: React.ReactNode;
}) {
  return (
    <section className="border-b border-ink/10">
      <div className="container-x flex flex-col gap-4 py-12" data-reveal="stagger">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="font-mono text-xs text-muted">
            {crumbs.map((c, i) => (
              <span key={c.href}>
                {i > 0 && ' / '}
                <Link href={c.href} className="hover:text-ink hover:underline">{c.label}</Link>
              </span>
            ))}
          </nav>
        )}
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1 className="max-w-4xl text-4xl leading-tight font-bold tracking-tight sm:text-5xl">{title}</h1>
        {text && <p className="max-w-2xl text-lg leading-relaxed text-muted">{text}</p>}
        {children}
      </div>
    </section>
  );
}
