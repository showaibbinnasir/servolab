import Link from 'next/link';
import { Logo } from '@/components/Icon';

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-edge bg-night/80 text-soft backdrop-blur-sm">
      <div className="container-x grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3 lg:col-span-2">
          <Logo dark />
          <p className="max-w-sm leading-relaxed">
            Step-by-step robot builds for the exact parts on your desk. Can&apos;t find your combination? Ask, and we&apos;ll write it.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <b className="text-white">Learn</b>
          <Link href="/projects" className="hover:text-white">Projects</Link>
          <Link href="/guides" className="hover:text-white">All guides</Link>
          <Link href="/guides?sort=popular" className="hover:text-white">Most popular</Link>
        </div>
        <div className="flex flex-col gap-2.5">
          <b className="text-white">Community</b>
          <Link href="/request" className="hover:text-white">Request a guide</Link>
          <Link href="/admin" className="hover:text-white">Admin</Link>
        </div>
      </div>
      <div className="border-t border-edge">
        <p className="container-x py-5 font-mono text-xs">© {new Date().getFullYear()} Servolab</p>
      </div>
    </footer>
  );
}
