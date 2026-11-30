'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { GuideEditor } from '@/components/admin/GuideEditor';

function NewGuide() {
  const params = useSearchParams();
  return <GuideEditor requestId={params.get('request') || undefined} />;
}

export default function NewGuidePage() {
  return (
    <Suspense>
      <NewGuide />
    </Suspense>
  );
}
