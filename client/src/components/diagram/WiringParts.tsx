'use client';

import '@xyflow/react/dist/style.css';
import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getSmoothStepPath,
  Handle,
  Position,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import type { Diagram, DiagramPin, WireColor } from '@/lib/types';
import { cx } from '@/lib/format';
import { WIRE_HEX } from '@/lib/diagram';

export { WIRE_HEX };

export type PartData = { label: string; pins: DiagramPin[]; componentId?: string; readOnly?: boolean; connected?: string[] };
export type PartNodeT = Node<PartData, 'part'>;
export type WireData = { color: WireColor; label?: string };
export type WireEdgeT = Edge<WireData, 'wire'>;

const HEADER = 34;
const ROW = 22;

/** A component box: name on top, pins down the left and right edges. */
export const PartNode = memo(function PartNode({ data, selected }: NodeProps<PartNodeT>) {
  const left = data.pins.filter((p) => p.side === 'left');
  const right = data.pins.filter((p) => p.side === 'right');
  const rows = Math.max(left.length, right.length, 1);
  const connected = new Set(data.connected || []);
  const pinRow = (p: DiagramPin, i: number, side: 'left' | 'right') => (
    <div key={p.id}>
      <Handle
        type="source"
        id={p.id}
        position={side === 'left' ? Position.Left : Position.Right}
        isConnectable={!data.readOnly}
        style={{ top: HEADER + i * ROW + ROW / 2 }}
        className={cx('!h-3 !w-3 !rounded-sm !border-2 !border-[#14161b]', connected.has(p.id) ? '!bg-accent' : '!bg-[#ffffff]')}
        title={p.name}
      />
      <span
        className={cx('absolute font-mono text-[11px] leading-none whitespace-nowrap', connected.has(p.id) ? 'font-bold text-[#14161b]' : 'text-[#5b6170]')}
        style={{ top: HEADER + i * ROW + ROW / 2 - 5, [side]: 10 }}
      >
        {p.name}
      </span>
    </div>
  );
  return (
    <div
      className={cx(
        'relative w-[200px] rounded-lg border-[1.5px] bg-[#ffffff] text-[#14161b] shadow-sm',
        selected ? 'border-accent shadow-[3px_3px_0_var(--color-accent)]' : 'border-[#14161b]',
      )}
      style={{ height: HEADER + rows * ROW + 8 }}
    >
      <div className="flex h-[34px] items-center rounded-t-md bg-[#14161b] px-2.5 text-[12px] font-bold text-white">
        <span className="truncate" title={data.label}>{data.label}</span>
      </div>
      {left.map((p, i) => pinRow(p, i, 'left'))}
      {right.map((p, i) => pinRow(p, i, 'right'))}
      {data.pins.length === 0 && (
        <span className="absolute inset-x-2 text-center text-[11px] text-[#6b7280]" style={{ top: HEADER + 4 }}>
          No pins yet
        </span>
      )}
    </div>
  );
});

/** A coloured wire with a dark outline (so white/yellow wires stay visible) and an optional label. */
export function WireEdge({ id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected }: EdgeProps<WireEdgeT>) {
  const [path, labelX, labelY] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 10, offset: 18 });
  const color = WIRE_HEX[data?.color || 'red'];
  return (
    <>
      <BaseEdge id={`${id}-outline`} path={path} style={{ stroke: selected ? '#ff5b1f' : 'rgba(20,22,27,0.55)', strokeWidth: selected ? 8 : 5 }} />
      <BaseEdge id={id} path={path} style={{ stroke: color, strokeWidth: 3 }} interactionWidth={16} />
      {data?.label && (
        <EdgeLabelRenderer>
          <div
            className="nodrag nopan pointer-events-none absolute rounded border border-[#14161b] bg-[#ffffff] px-1.5 py-0.5 font-mono text-[10px] text-[#14161b]"
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const nodeTypes = { part: PartNode };
export const edgeTypes = { wire: WireEdge };

/** Saved diagram → React Flow nodes/edges */
export function toFlow(d: Diagram, readOnly = false): { nodes: PartNodeT[]; edges: WireEdgeT[] } {
  const connected = new Map<string, string[]>();
  for (const w of d.wires) {
    connected.set(w.from.node, [...(connected.get(w.from.node) || []), w.from.pin]);
    connected.set(w.to.node, [...(connected.get(w.to.node) || []), w.to.pin]);
  }
  return {
    nodes: d.nodes.map((n) => ({
      id: n.id,
      type: 'part',
      position: { x: n.x, y: n.y },
      data: { label: n.label, pins: n.pins, componentId: n.componentId, readOnly, connected: connected.get(n.id) || [] },
    })),
    edges: d.wires.map((w) => ({
      id: w.id,
      type: 'wire',
      source: w.from.node,
      sourceHandle: w.from.pin,
      target: w.to.node,
      targetHandle: w.to.pin,
      data: { color: w.color, label: w.label || '' },
    })),
  };
}

/** React Flow nodes/edges → saved diagram */
export function fromFlow(title: string, nodes: PartNodeT[], edges: WireEdgeT[]): Diagram {
  return {
    title,
    nodes: nodes.map((n) => ({
      id: n.id,
      ...(n.data.componentId ? { componentId: n.data.componentId } : {}),
      label: n.data.label,
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
      pins: n.data.pins,
    })),
    wires: edges
      .filter((e) => e.sourceHandle && e.targetHandle)
      .map((e) => ({
        id: e.id,
        from: { node: e.source, pin: e.sourceHandle! },
        to: { node: e.target, pin: e.targetHandle! },
        color: e.data?.color || 'red',
        label: e.data?.label || '',
      })),
  };
}

export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
