import { cleanText } from './sanitize.js';

export const WIRE_COLORS = ['red', 'black', 'yellow', 'green', 'blue', 'orange', 'white', 'purple', 'brown', 'grey'];

const ID = /^[A-Za-z0-9_-]{1,40}$/;
const LIMITS = { diagrams: 6, nodes: 60, pins: 80, wires: 250 };
const clampNum = (n) => Math.max(-20000, Math.min(20000, Math.round(Number(n) || 0)));

/**
 * Validates wiring diagrams sent by the admin editor.
 * Shape: [{ title, nodes: [{ id, componentId?, label, x, y, pins: [{ id, name, side }] }],
 *           wires: [{ id, from: { node, pin }, to: { node, pin }, color, label }] }]
 * Wires that point at missing nodes or pins are dropped.
 */
export function cleanDiagrams(input) {
  if (!Array.isArray(input)) return [];
  return input.slice(0, LIMITS.diagrams).map((d, i) => {
    const nodes = [];
    const nodeIds = new Set();
    for (const n of Array.isArray(d?.nodes) ? d.nodes.slice(0, LIMITS.nodes) : []) {
      const id = String(n?.id || '');
      if (!ID.test(id) || nodeIds.has(id)) continue;
      const pinIds = new Set();
      const pins = [];
      for (const p of Array.isArray(n.pins) ? n.pins.slice(0, LIMITS.pins) : []) {
        const pid = String(p?.id || '');
        const name = cleanText(p?.name).slice(0, 24);
        if (!ID.test(pid) || !name || pinIds.has(pid)) continue;
        pinIds.add(pid);
        pins.push({ id: pid, name, side: p.side === 'right' ? 'right' : 'left' });
      }
      nodeIds.add(id);
      nodes.push({
        id,
        ...(n.componentId && ID.test(String(n.componentId)) ? { componentId: String(n.componentId) } : {}),
        label: cleanText(n.label).slice(0, 60) || 'Part',
        x: clampNum(n.x),
        y: clampNum(n.y),
        pins,
      });
    }
    const pinExists = (end) => {
      const node = nodes.find((n) => n.id === end?.node);
      return Boolean(node && node.pins.some((p) => p.id === end?.pin));
    };
    const wires = [];
    const wireIds = new Set();
    for (const w of Array.isArray(d?.wires) ? d.wires.slice(0, LIMITS.wires) : []) {
      const id = String(w?.id || '');
      if (!ID.test(id) || wireIds.has(id) || !pinExists(w.from) || !pinExists(w.to)) continue;
      if (w.from.node === w.to.node && w.from.pin === w.to.pin) continue; // a wire needs two ends
      wireIds.add(id);
      wires.push({
        id,
        from: { node: String(w.from.node), pin: String(w.from.pin) },
        to: { node: String(w.to.node), pin: String(w.to.pin) },
        color: WIRE_COLORS.includes(w.color) ? w.color : 'red',
        label: cleanText(w.label).slice(0, 40),
      });
    }
    return { title: cleanText(d?.title).slice(0, 80) || `Wiring diagram ${i + 1}`, nodes, wires };
  });
}
