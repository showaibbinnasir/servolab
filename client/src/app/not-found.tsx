import Link from 'next/link';
import { Logo } from '@/components/Icon';

export default function NotFound() {
  return (
    <main className="bg-blueprint flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <Logo />
      <p className="font-mono text-sm text-accent-dark">ERROR 404 — PART NOT FOUND</p>
      <h1 className="text-4xl font-bold">This page fell off the robot.</h1>
      <div className="flex gap-3">
        <Link href="/" className="btn-dark">Back home</Link>
        <Link href="/guides" className="btn-outline">Search guides</Link>
      </div>
    </main>
  );
}
