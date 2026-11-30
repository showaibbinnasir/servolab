'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addEdge,
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
} from '@xyflow/react';
import { cx } from '@/lib/format';
import { WIRE_COLORS, type Component, type Diagram, type DiagramPin, type WireColor } from '@/lib/types';
import { Icon } from '@/components/Icon';
import { edgeTypes, fromFlow, newId, nodeTypes, toFlow, WIRE_HEX, type PartNodeT, type WireEdgeT } from './WiringParts';

type Part = Pick<Component, '_id' | 'name' | 'pins'>;
type Props = { value: Diagram; onChange: (d: Diagram) => void; parts: Part[] };

const splitPins = (text: string) => text.split(/[,\n]/).map((s) => s.trim()).filter(Boolean);

/** Rebuild a node's pins from two comma lists, keeping ids of unchanged pins so wires stay attached. */
function rebuildPins(old: DiagramPin[], leftText: string, rightText: string): DiagramPin[] {
  let next = old.reduce((m, p) => Math.max(m, Number(p.id.replace(/\D/g, '')) || 0), -1) + 1;
  const take = (names: string[], side: 'left' | 'right') =>
    [...new Set(names)].map((name) => old.find((p) => p.side === side && p.name === name) || { id: `p${next++}`, name, side });
  return [...take(splitPins(leftText), 'left'), ...take(splitPins(rightText), 'right')];
}

function Editor({ value, onChange, parts }: Props) {
  const initial = useMemo(() => toFlow(value), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [nodes, setNodes, onNodesChange] = useNodesState<PartNodeT>(initial.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<WireEdgeT>(initial.edges);
  const [color, setColor] = useState<WireColor>('red');
  const [adding, setAdding] = useState('');
  const [custom, setCustom] = useState<{ name: string; left: string; right: string } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const rf = useReactFlow<PartNodeT, WireEdgeT>();
  const last = useRef(JSON.stringify(fromFlow(value.title, initial.nodes, initial.edges)));

  // Report changes to the guide form — but not on every frame while a part is being dragged.
  useEffect(() => {
    if (nodes.some((n) => n.dragging)) return;
    const d = fromFlow(value.title, nodes, edges);
    const s = JSON.stringify(d);
    if (s !== last.current) {
      last.current = s;
      onChange(d);
    }
  }, [nodes, edges, value.title, onChange]);

  // Keep the "connected pin" highlight in sync while editing
  useEffect(() => {
    const used = new Map<string, Set<string>>();
    for (const e of edges) {
      if (!used.has(e.source)) used.set(e.source, new Set());
      if (!used.has(e.target)) used.set(e.target, new Set());
      used.get(e.source)!.add(e.sourceHandle || '');
      used.get(e.target)!.add(e.targetHandle || '');
    }
    setNodes((ns) => {
      let changed = false;
      const out = ns.map((n) => {
        const list = [...(used.get(n.id) || [])].sort();
        if (JSON.stringify(list) === JSON.stringify([...(n.data.connected || [])].sort())) return n;
        changed = true;
        return { ...n, data: { ...n.data, connected: list } };
      });
      return changed ? out : ns;
    });
  }, [edges, setNodes]);

  const onConnect = useCallback(
    (c: Connection) => {
      if (c.source === c.target && c.sourceHandle === c.targetHandle) return;
      setEdges((es) => addEdge({ ...c, id: newId('w'), type: 'wire', data: { color, label: '' } }, es));
    },
    [color, setEdges],
  );

  function centre() {
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return { x: 0, y: 0 };
    const p = rf.screenToFlowPosition({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
    return { x: p.x - 100 + (nodes.length % 5) * 24, y: p.y - 60 + (nodes.length % 5) * 24 };
  }

  function addPart(partId: string) {
    setAdding('');
    if (partId === '__custom') {
      setCustom({ name: '', left: '', right: '' });
      return;
    }
    const part = parts.find((p) => p._id === partId);
    if (!part) return;
    const pins = (part.pins || []).map((p, i) => ({ id: `p${i}`, name: p.name, side: p.side }));
    const node: PartNodeT = { id: newId('n'), type: 'part', position: centre(), data: { label: part.name, pins, componentId: part._id }, selected: true };
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), node]);
  }

  function addCustom() {
    if (!custom?.name.trim()) return;
    const pins = rebuildPins([], custom.left, custom.right);
    setNodes((ns) => [...ns.map((n) => ({ ...n, selected: false })), { id: newId('n'), type: 'part', position: centre(), data: { label: custom.name.trim(), pins }, selected: true }]);
    setCustom(null);
  }

  const selNodes = nodes.filter((n) => n.selected);
  const selEdges = edges.filter((e) => e.selected);
  const selNode = selNodes.length === 1 && selEdges.length === 0 ? selNodes[0] : null;
  const selEdge = selEdges.length === 1 && selNodes.length === 0 ? selEdges[0] : null;

  const updateNode = (id: string, patch: Partial<PartNodeT['data']>) =>
    setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...patch } } : n)));
  const updateEdge = (id: string, patch: Partial<NonNullable<WireEdgeT['data']>>) =>
    setEdges((es) => es.map((e) => (e.id === id ? { ...e, data: { color: e.data?.color || 'red', ...e.data, ...patch } } : e)));

  function setPins(nodeId: string, leftText: string, rightText: string) {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return;
    const pins = rebuildPins(node.data.pins, leftText, rightText);
    const ids = new Set(pins.map((p) => p.id));
    updateNode(nodeId, { pins });
    // Drop wires that were attached to pins that no longer exist
    setEdges((es) => es.filter((e) => !((e.source === nodeId && !ids.has(e.sourceHandle || '')) || (e.target === nodeId && !ids.has(e.targetHandle || '')))));
  }

  function deleteSelected() {
    const nodeIds = new Set(selNodes.map((n) => n.id));
    setNodes((ns) => ns.filter((n) => !n.selected));
    setEdges((es) => es.filter((e) => !e.selected && !nodeIds.has(e.source) && !nodeIds.has(e.target)));
  }

  const pinText = (side: 'left' | 'right') => selNode?.data.pins.filter((p) => p.side === side).map((p) => p.name).join(', ') || '';
  const partsWithPins = parts.filter((p) => p._id);

  return (
    <div className="flex flex-col gap-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="dg-add" className="sr-only">Add a part to the diagram</label>
        <select id="dg-add" value={adding} onChange={(e) => addPart(e.target.value)} className="input w-auto py-2 text-sm">
          <option value="">+ Add part…</option>
          {partsWithPins.length > 0 && (
            <optgroup label="This guide's components">
              {partsWithPins.map((p) => (
                <option key={p._id} value={p._id}>{p.name}{p.pins?.length ? '' : ' (no pins yet)'}</option>
              ))}
            </optgroup>
          )}
          <option value="__custom">Custom part (resistor, switch, sensor…)</option>
        </select>
        <fieldset className="flex items-center gap-1 rounded-md border border-line bg-white px-2 py-1">
          <legend className="sr-only">Colour for new wires</legend>
          <span className="mr-1 font-mono text-[11px] text-muted">WIRE</span>
          {WIRE_COLORS.map((c) => (
            <label key={c} title={c} className="cursor-pointer">
              <input type="radio" name="wire-color" value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" aria-label={`${c} wire`} />
              <span
                className="block h-6 w-6 rounded-full border-2 border-ink/30 peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-1 peer-focus-visible:ring-2 peer-focus-visible:ring-accent"
                style={{ background: WIRE_HEX[c] }}
              />
            </label>
          ))}
        </fieldset>
        <button type="button" className="btn-outline btn-sm" onClick={() => rf.fitView({ padding: 0.15, duration: 300 })}>Fit to view</button>
        <button type="button" className="btn-danger btn-sm" disabled={!selNodes.length && !selEdges.length} onClick={deleteSelected}>
          <Icon name="trash" size={14} /> Delete selected
        </button>
      </div>

      {custom && (
        <div className="grid gap-2 rounded-lg border-[1.5px] border-accent bg-accent-soft/40 p-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <div>
            <label htmlFor="cp-name" className="label text-xs">Part name</label>
            <input id="cp-name" autoFocus value={custom.name} onChange={(e) => setCustom({ ...custom, name: e.target.value })} className="input py-1.5 text-sm" placeholder="1 kΩ resistor" />
          </div>
          <div>
            <label htmlFor="cp-left" className="label text-xs">Left pins (comma separated)</label>
            <input id="cp-left" value={custom.left} onChange={(e) => setCustom({ ...custom, left: e.target.value })} className="input py-1.5 text-sm" placeholder="1" />
          </div>
          <div>
            <label htmlFor="cp-right" className="label text-xs">Right pins</label>
            <input id="cp-right" value={custom.right} onChange={(e) => setCustom({ ...custom, right: e.target.value })} className="input py-1.5 text-sm" placeholder="2" />
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-primary btn-sm" onClick={addCustom} disabled={!custom.name.trim()}>Add</button>
            <button type="button" className="btn-ghost btn-sm" onClick={() => setCustom(null)}>Cancel</button>
          </div>
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_240px]">
        <div ref={wrapRef} className="diagram-canvas h-[560px] overflow-hidden rounded-lg border-[1.5px] border-line">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            connectionMode={ConnectionMode.Loose}
            connectionLineStyle={{ stroke: WIRE_HEX[color], strokeWidth: 3 }}
            deleteKeyCode={['Backspace', 'Delete']}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.2}
            snapToGrid
            snapGrid={[10, 10]}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Lines} gap={20} color="#e4e2da" />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>

        {/* Inspector */}
        <aside className="rounded-lg border-[1.5px] border-line bg-white p-3 text-sm" aria-label="Selected item">
          {selNode ? (
            <div className="flex flex-col gap-3" key={selNode.id}>
              <span className="font-mono text-[11px] text-muted uppercase">Part</span>
              <div>
                <label htmlFor="in-label" className="label text-xs">Label</label>
                <input id="in-label" defaultValue={selNode.data.label} onBlur={(e) => updateNode(selNode.id, { label: e.target.value.trim() || 'Part' })} className="input py-1.5 text-sm" />
              </div>
              <div>
                <label htmlFor="in-left" className="label text-xs">Left pins</label>
                <textarea id="in-left" rows={3} defaultValue={pinText('left')} onBlur={(e) => setPins(selNode.id, e.target.value, (document.getElementById('in-right') as HTMLTextAreaElement).value)} className="input py-1.5 font-mono text-xs" />
              </div>
              <div>
                <label htmlFor="in-right" className="label text-xs">Right pins</label>
                <textarea id="in-right" rows={3} defaultValue={pinText('right')} onBlur={(e) => setPins(selNode.id, (document.getElementById('in-left') as HTMLTextAreaElement).value, e.target.value)} className="input py-1.5 font-mono text-xs" />
                <p className="hint">Comma separated. Changes apply when you click away. Only this diagram changes; edit the component to change its default pins.</p>
              </div>
            </div>
          ) : selEdge ? (
            <div className="flex flex-col gap-3" key={selEdge.id}>
              <span className="font-mono text-[11px] text-muted uppercase">Wire</span>
              <fieldset>
                <legend className="label text-xs">Colour</legend>
                <div className="flex flex-wrap gap-1.5">
                  {WIRE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      aria-label={`${c} wire`}
                      aria-pressed={selEdge.data?.color === c}
                      onClick={() => updateEdge(selEdge.id, { color: c })}
                      className={cx('h-7 w-7 rounded-full border-2 border-ink/30', selEdge.data?.color === c && 'ring-2 ring-ink ring-offset-1')}
                      style={{ background: WIRE_HEX[c] }}
                    />
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="in-wlabel" className="label text-xs">Label (optional)</label>
                <input id="in-wlabel" defaultValue={selEdge.data?.label} maxLength={40} onBlur={(e) => updateEdge(selEdge.id, { label: e.target.value })} className="input py-1.5 text-sm" placeholder="e.g. via 1k resistor" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2 text-muted">
              <b className="text-ink">How to draw</b>
              <ol className="list-decimal space-y-1.5 pl-4">
                <li>Add parts with <b>+ Add part</b>.</li>
                <li>Pick a wire colour.</li>
                <li>Drag from one pin&apos;s square to another pin to connect them.</li>
                <li>Click a wire or part to edit it. <kbd className="rounded border px-1">Delete</kbd> removes it.</li>
              </ol>
              <p className="mt-1">Drag the background to pan; scroll or use the buttons to zoom.</p>
            </div>
          )}
          <p className="mt-4 border-t border-dashed border-line pt-2 font-mono text-[11px] text-muted">
            {nodes.length} parts · {edges.length} wires
          </p>
        </aside>
      </div>
    </div>
  );
}

export default function DiagramEditor(props: Props) {
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  );
}
