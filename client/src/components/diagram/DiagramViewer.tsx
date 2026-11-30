'use client';

import { useMemo } from 'react';
import { Background, BackgroundVariant, ConnectionMode, Controls, ReactFlow, ReactFlowProvider } from '@xyflow/react';
import type { Diagram } from '@/lib/types';
import { edgeTypes, nodeTypes, toFlow } from './WiringParts';

/** Read-only wiring diagram: pan and zoom only. Page scroll is never captured. */
export default function DiagramViewer({ diagram }: { diagram: Diagram }) {
  const { nodes, edges } = useMemo(() => toFlow(diagram, true), [diagram]);
  return (
    <ReactFlowProvider>
      <div className="diagram-canvas h-[420px] overflow-hidden rounded-xl border-[1.5px] border-frame sm:h-[520px]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          connectionMode={ConnectionMode.Loose} // every pin is a 'source' handle, so wires must be allowed to end on one
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          zoomOnScroll={false}
          preventScrolling={false}
          panOnDrag
          fitView
          fitViewOptions={{ padding: 0.12 }}
          minZoom={0.2}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Lines} gap={20} color="#e4e2da" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </ReactFlowProvider>
  );
}
