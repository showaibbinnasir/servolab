'use client';

import dynamic from 'next/dynamic';

const loading = () => (
  <div className="flex h-[420px] items-center justify-center rounded-xl border-[1.5px] border-dashed border-line bg-paper font-mono text-sm text-muted sm:h-[520px]">
    Loading wiring diagram…
  </div>
);

/** The diagram library only runs in the browser, and loads only on pages that show a diagram. */
export const DiagramViewerLazy = dynamic(() => import('./DiagramViewer'), { ssr: false, loading });
export const DiagramEditorLazy = dynamic(() => import('./DiagramEditor'), {
  ssr: false,
  loading: () => <div className="flex h-[560px] items-center justify-center rounded-lg border border-dashed border-line font-mono text-sm text-muted">Loading editor…</div>,
});
