import type { Diagram, WireColor } from './types';

export const WIRE_HEX: Record<WireColor, string> = {
  red: '#dc2626',
  black: '#14161b',
  yellow: '#eab308',
  green: '#16a34a',
  blue: '#2563eb',
  orange: '#ff5b1f',
  white: '#f8fafc',
  purple: '#9333ea',
  brown: '#92400e',
  grey: '#6b7280',
};

/** { part: "Arduino UNO R3", pin: "D5~" } for one end of a wire */
export function describeEnd(d: Diagram, end: { node: string; pin: string }) {
  const node = d.nodes.find((n) => n.id === end.node);
  const pin = node?.pins.find((p) => p.id === end.pin);
  return { part: node?.label || '?', pin: pin?.name || '?' };
}
