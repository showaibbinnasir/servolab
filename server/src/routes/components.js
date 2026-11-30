import { Router } from 'express';
import { Component, COMPONENT_CATEGORIES } from '../models/Component.js';
import { Guide } from '../models/Guide.js';
import { requireAdmin } from '../middleware/auth.js';
import { cleanText } from '../utils/sanitize.js';
import { escapeRegex, HttpError, uniqueSlug } from '../utils/helpers.js';

const router = Router();

function pick(body) {
  const out = {};
  if (body.name !== undefined) out.name = cleanText(body.name);
  if (body.category !== undefined) out.category = body.category;
  if (body.description !== undefined) out.description = cleanText(body.description);
  if (body.image !== undefined) out.image = body.image ? { url: body.image.url, publicId: body.image.publicId } : undefined;
  if (Array.isArray(body.specs)) {
    out.specs = body.specs
      .filter((s) => s && s.label)
      .map((s) => ({ label: cleanText(s.label), value: cleanText(s.value) }));
  }
  if (body.aliases !== undefined) {
    const list = Array.isArray(body.aliases) ? body.aliases : String(body.aliases).split(',');
    out.aliases = list.map((a) => cleanText(a)).filter(Boolean);
  }
  return out;
}

router.get('/categories', (_req, res) => res.json({ categories: COMPONENT_CATEGORIES }));

// GET /api/components?category=motor-driver&q=l298
router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.category) filter.category = String(req.query.category);
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(String(req.query.q)), 'i');
    filter.$or = [{ name: rx }, { aliases: rx }];
  }
  const components = await Component.find(filter).sort({ category: 1, name: 1 }).lean();

  // How many published guides use each component (shown as a badge in the UI)
  const counts = await Guide.aggregate([
    { $match: { status: 'published' } },
    { $unwind: '$componentIds' },
    { $group: { _id: '$componentIds', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  res.json({ components: components.map((c) => ({ ...c, guideCount: countMap.get(String(c._id)) || 0 })) });
});

router.get('/:slug', async (req, res) => {
  const component = await Component.findOne({ slug: req.params.slug }).lean();
  if (!component) throw new HttpError(404, 'Component not found.');
  const guides = await Guide.find({ status: 'published', componentIds: component._id })
    .select('title slug excerpt coverImage difficulty estimatedTime project')
    .populate('project', 'title slug')
    .sort({ publishedAt: -1 })
    .lean();
  res.json({ component, guides });
});

router.post('/', requireAdmin, async (req, res) => {
  const data = pick(req.body || {});
  if (!data.name) throw new HttpError(400, 'Name is required.');
  data.slug = await uniqueSlug(Component, req.body.slug || data.name);
  const component = await Component.create(data);
  res.status(201).json({ component });
});

router.put('/:id', requireAdmin, async (req, res) => {
  const data = pick(req.body || {});
  if (req.body.slug) data.slug = await uniqueSlug(Component, req.body.slug, req.params.id);
  const component = await Component.findByIdAndUpdate(req.params.id, data, { returnDocument: 'after', runValidators: true });
  if (!component) throw new HttpError(404, 'Component not found.');
  res.json({ component });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const inUse = await Guide.countDocuments({ componentIds: req.params.id });
  if (inUse) throw new HttpError(409, `This component is used by ${inUse} guide(s). Remove it from those guides first.`);
  await Component.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;
