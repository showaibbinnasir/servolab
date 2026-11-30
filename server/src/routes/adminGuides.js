import { Router } from 'express';
import { Guide } from '../models/Guide.js';
import { ContentRequest } from '../models/ContentRequest.js';
import { HelpRequest } from '../models/HelpRequest.js';
import { requireAdmin } from '../middleware/auth.js';
import { cleanHtml, cleanText } from '../utils/sanitize.js';
import { escapeRegex, HttpError, isId, uniqueSlug } from '../utils/helpers.js';
import { cleanDiagrams } from '../utils/diagram.js';

const router = Router();
router.use(requireAdmin);

function pick(body) {
  const out = {};
  for (const k of ['title', 'excerpt', 'estimatedTime', 'costEstimate']) if (body[k] !== undefined) out[k] = cleanText(body[k]);
  if (body.intro !== undefined) out.intro = cleanHtml(body.intro);
  if (body.project !== undefined) out.project = body.project;
  if (body.difficulty !== undefined) out.difficulty = body.difficulty;
  if (body.status !== undefined) out.status = body.status === 'published' ? 'published' : 'draft';
  if (body.featured !== undefined) out.featured = Boolean(body.featured);
  if (body.coverImage !== undefined) out.coverImage = body.coverImage?.url ? { url: body.coverImage.url, publicId: body.coverImage.publicId } : undefined;
  if (Array.isArray(body.tags)) out.tags = [...new Set(body.tags.map((t) => cleanText(t).toLowerCase()).filter(Boolean))];
  if (Array.isArray(body.tools)) out.tools = body.tools.map(cleanText).filter(Boolean);
  if (Array.isArray(body.components)) {
    out.components = body.components
      .filter((c) => c && isId(c.component?._id || c.component))
      .map((c) => ({ component: c.component?._id || c.component, quantity: Math.max(1, Number(c.quantity) || 1), note: cleanText(c.note) }));
  }
  if (Array.isArray(body.steps)) {
    out.steps = body.steps
      .filter((s) => s && (s.title || s.content))
      .map((s) => ({ ...(isId(s._id) ? { _id: s._id } : {}), title: cleanText(s.title) || 'Untitled step', content: cleanHtml(s.content) }));
  }
  if (Array.isArray(body.faqs)) {
    out.faqs = body.faqs
      .filter((f) => f && f.question)
      .map((f) => ({ ...(isId(f._id) ? { _id: f._id } : {}), question: cleanText(f.question), answer: cleanHtml(f.answer) }));
  }
  if (body.diagrams !== undefined) out.diagrams = cleanDiagrams(body.diagrams);
  if (body.seo) out.seo = { metaTitle: cleanText(body.seo.metaTitle), metaDescription: cleanText(body.seo.metaDescription) };
  if (body.authorName !== undefined) out['author.name'] = cleanText(body.authorName);
  return out;
}

async function linkRequest(requestId, guide) {
  if (!requestId || !isId(requestId) || guide.status !== 'published') return;
  await ContentRequest.updateOne({ _id: requestId }, { status: 'done', fulfilledBy: guide._id });
}

// GET /api/admin/guides?status=draft&q=&project=&page=
router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = 20;
  const filter = {};
  if (['draft', 'published'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.project && isId(req.query.project)) filter.project = req.query.project;
  if (req.query.q) filter.title = new RegExp(escapeRegex(String(req.query.q)), 'i');
  const [guides, total] = await Promise.all([
    Guide.find(filter)
      .select('title slug status project updatedAt publishedAt views featured components helpful')
      .populate('project', 'title slug')
      .populate('components.component', 'name')
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Guide.countDocuments(filter),
  ]);
  res.json({ guides, total, page, pages: Math.ceil(total / limit) });
});

router.get('/:id', async (req, res) => {
  const guide = await Guide.findById(req.params.id).populate('components.component', 'name slug category price pins').lean();
  if (!guide) throw new HttpError(404, 'Guide not found.');
  res.json({ guide });
});

router.post('/', async (req, res) => {
  const data = pick(req.body || {});
  if (!data.title) throw new HttpError(400, 'Title is required.');
  if (!data.project) throw new HttpError(400, 'Pick which project this guide belongs to.');
  data.slug = await uniqueSlug(Guide, req.body.slug || data.title);
  data.author = { name: data['author.name'] || req.admin.name, admin: req.admin._id };
  delete data['author.name'];
  const guide = await Guide.create(data);
  await linkRequest(req.body.fulfillsRequest, guide);
  res.status(201).json({ guide });
});

router.put('/:id', async (req, res) => {
  const guide = await Guide.findById(req.params.id);
  if (!guide) throw new HttpError(404, 'Guide not found.');
  const data = pick(req.body || {});
  if (req.body.slug && req.body.slug !== guide.slug) data.slug = await uniqueSlug(Guide, req.body.slug, guide._id);
  if (data['author.name'] !== undefined) {
    guide.set('author.name', data['author.name']);
    delete data['author.name'];
  }
  guide.set(data);
  await guide.save(); // save() (not findOneAndUpdate) so the pre-validate hook refreshes componentIds & reading time
  await linkRequest(req.body.fulfillsRequest, guide);
  res.json({ guide });
});

/** Copy a guide as a new draft — the quickest way to write a variant with different parts. */
router.post('/:id/duplicate', async (req, res) => {
  const source = await Guide.findById(req.params.id).lean();
  if (!source) throw new HttpError(404, 'Guide not found.');
  const { _id, slug, createdAt, updatedAt, publishedAt, views, helpful, __v, ...rest } = source;
  const title = `${source.title} (copy)`;
  const copy = await Guide.create({
    ...rest,
    title,
    slug: await uniqueSlug(Guide, title),
    status: 'draft',
    featured: false,
    steps: source.steps.map(({ _id: _s, ...s }) => s),
    faqs: source.faqs.map(({ _id: _f, ...f }) => f),
    diagrams: (source.diagrams || []).map(({ _id: _d, ...d }) => d),
  });
  res.status(201).json({ guide: copy });
});

router.delete('/:id', async (req, res) => {
  await Guide.findByIdAndDelete(req.params.id);
  await HelpRequest.deleteMany({ guide: req.params.id });
  await ContentRequest.updateMany({ fulfilledBy: req.params.id }, { $unset: { fulfilledBy: 1 }, status: 'open' });
  res.json({ ok: true });
});

export default router;
