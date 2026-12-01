import { cleanText } from './sanitize.js';

/** Pins: [{ name, side }] — max 80, names ≤ 24 chars, unique per side. */
export function cleanPins(input) {
  if (!Array.isArray(input)) return [];
  const seen = new Set();
  const out = [];
  for (const p of input.slice(0, 80)) {
    const name = cleanText(p?.name).slice(0, 24);
    const side = p?.side === 'right' ? 'right' : 'left';
    if (!name || seen.has(`${side}:${name}`)) continue;
    seen.add(`${side}:${name}`);
    out.push({ name, side });
  }
  return out;
}

/** Buy links: https only, max 5. */
export function cleanLinks(input) {
  if (!Array.isArray(input)) return [];
  return input
    .slice(0, 5)
    .map((l) => ({ label: cleanText(l?.label).slice(0, 60), url: String(l?.url || '').trim() }))
    .filter((l) => {
      try {
        return new URL(l.url).protocol === 'https:';
      } catch {
        return false;
      }
    })
    .map((l) => ({ ...l, label: l.label || new URL(l.url).hostname }));
}

/** A single http(s) link, or '' when empty/invalid. */
export function cleanUrl(value) {
  const url = String(value || '').trim().slice(0, 1000);
  if (!url) return '';
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}

/** Price in BDT: a non-negative number, or null to clear. */
export function cleanPrice(value) {
  if (value === null || value === '' || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}
