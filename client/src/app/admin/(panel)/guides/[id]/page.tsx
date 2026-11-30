'use client';

import { use } from 'react';
import { GuideEditor } from '@/components/admin/GuideEditor';

export default function EditGuidePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <GuideEditor key={id} guideId={id} />;
}
