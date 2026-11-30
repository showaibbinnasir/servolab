export const CATEGORY_LABELS: Record<string, string> = {
  microcontroller: 'Microcontroller',
  'motor-driver': 'Motor driver',
  motor: 'Motor',
  wireless: 'Wireless',
  controller: 'Controller',
  sensor: 'Sensor',
  power: 'Power',
  chassis: 'Chassis',
  other: 'Other',
};

export const CATEGORIES = Object.keys(CATEGORY_LABELS);

export const DIFFICULTY_LABEL = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' } as const;

export function formatDate(value?: string) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function timeAgo(value?: string) {
  if (!value) return '';
  const s = (Date.now() - new Date(value).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return formatDate(value);
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

/** Cloudinary on-the-fly resizing: keeps pages fast on the free plan. */
export function cld(url: string | undefined, width: number) {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url;
  return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width},c_limit/`);
}

export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ');

/** ৳1,250 — Bangladeshi taka, grouped the way it's usually written online */
export function formatBDT(amount?: number | null) {
  if (amount === undefined || amount === null || Number.isNaN(amount)) return '—';
  return `৳${Math.round(amount).toLocaleString('en-IN')}`;
}

/** Total of priced parts (quantity × unit price) and how many parts have no price yet. */
export function partsCost(rows: { component?: { price?: number } | null; quantity: number }[]) {
  let total = 0;
  let unpriced = 0;
  for (const r of rows) {
    const p = r.component?.price;
    if (typeof p === 'number') total += p * r.quantity;
    else unpriced += 1;
  }
  return { total, unpriced };
}

/** Cloudinary video delivered at a sensible size and automatic quality (saves bandwidth on the free plan). */
export function cldVideo(url: string | undefined, width = 1280) {
  if (!url) return '';
  if (!url.includes('res.cloudinary.com') || !url.includes('/video/upload/')) return url;
  return url.replace('/video/upload/', `/video/upload/q_auto,w_${width},c_limit/`);
}

/** A still frame from a Cloudinary video, as a JPG poster image. */
export function cldPoster(url: string | undefined, width = 1280) {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/video/upload/')) return '';
  return url.replace('/video/upload/', `/video/upload/so_0,w_${width},c_limit,q_auto/`).replace(/\.[a-z0-9]+(\?.*)?$/i, '.jpg');
}
