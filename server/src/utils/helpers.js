import slugifyLib from 'slugify';
import mongoose from 'mongoose';

export const slugify = (text = '') =>
  slugifyLib(String(text), { lower: true, strict: true, trim: true }).slice(0, 120);

/** Make a slug unique within a model by appending -2, -3 ... */
export async function uniqueSlug(Model, base, excludeId) {
  const root = slugify(base) || 'untitled';
  let candidate = root;
  let n = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await Model.exists({ slug: candidate, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    candidate = `${root}-${n++}`;
  }
  return candidate;
}

export const stripHtml = (html = '') => String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** ~200 words per minute; code reads slower so it is weighted x1.5 */
export function readingTime(htmlParts = []) {
  const all = htmlParts.join(' ');
  const codeWords = (all.match(/<pre[\s\S]*?<\/pre>/g) || []).map(stripHtml).join(' ').split(' ').filter(Boolean).length;
  const words = stripHtml(all).split(' ').filter(Boolean).length;
  return Math.max(1, Math.round((words + codeWords * 0.5) / 200));
}

export const isId = (v) => mongoose.isValidObjectId(v);

export const toIdList = (value) =>
  String(value || '')
    .split(',')
    .map((s) => s.trim())
    .filter(isId);

export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
