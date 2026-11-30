import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Guide } from '../models/Guide.js';
import { Project } from '../models/Project.js';
import { Component } from '../models/Component.js';
import { optionalAdmin } from '../middleware/auth.js';
import { escapeRegex, HttpError, isId, toIdList } from '../utils/helpers.js';
import { rankGuides } from '../utils/match.js';

const router = Router();

const CARD_FIELDS = 'title slug excerpt coverImage difficulty estimatedTime readingTime tags project components componentIds publishedAt featured views';
const populateCard = [
  { path: 'project', select: 'title slug' },
  { path: 'components.component', select: 'name slug category' },
];

async function resolveProjectId(value) {
  if (!value) return null;
  if (isId(value)) return value;
  const p = await Project.findOne({ slug: String(value) }).select('_id').lean();
  return p?._id || 'none';
}

/** Every word must match the title, excerpt, tags, a component name/alias or the project name. */
async function buildSearchFilter(q) {
  const terms = String(q).toLowerCase().split(/\s+/).filter((t) => t.length > 1).slice(0, 8);
  if (!terms.length) return {};
  const and = await Promise.all(
    terms.map(async (term) => {
      const rx = new RegExp(escapeRegex(term), 'i');
      const [components, projects] = await Promise.all([
        Component.find({ $or: [{ name: rx }, { aliases: rx }, { slug: rx }] }).select('_id').lean(),
        Project.find({ title: rx }).select('_id').lean(),
      ]);
      return {
        $or: [
          { title: rx },
          { excerpt: rx },
          { tags: rx },
          { componentIds: { $in: components.map((c) => c._id) } },
          { project: { $in: projects.map((p) => p._id) } },
        ],
      };
    }),
  );
  return { $and: and };
}

// GET /api/guides?q=&project=&components=id,id&difficulty=&tag=&sort=latest|popular&page=1&limit=12
router.get('/', async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(48, Math.max(1, Number(req.query.limit) || 12));
  const filter = { status: 'published' };

  const projectId = await resolveProjectId(req.query.project);
  if (projectId === 'none') return res.json({ guides: [], total: 0, page, pages: 0 });
  if (projectId) filter.project = projectId;

  const components = toIdList(req.query.components);
  if (components.length) filter.componentIds = { $all: components };
  if (req.query.difficulty) filter.difficulty = String(req.query.difficulty);
  if (req.query.tag) filter.tags = String(req.query.tag).toLowerCase();
  if (req.query.featured) filter.featured = true;
  if (req.query.q) Object.assign(filter, await buildSearchFilter(req.query.q));

  const sort = req.query.sort === 'popular' ? { views: -1 } : { publishedAt: -1 };
  const [guides, total] = await Promise.all([
    Guide.find(filter).select(CARD_FIELDS).populate(populateCard).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    Guide.countDocuments(filter),
  ]);
  res.json({ guides, total, page, pages: Math.ceil(total / limit) });
});

/**
 * GET /api/guides/match?project=soccer-robot&components=id1,id2
 * The heart of the configurator: exact builds for the chosen parts, plus the closest alternatives.
 */
router.get('/match', async (req, res) => {
  const projectId = await resolveProjectId(req.query.project);
  if (!projectId || projectId === 'none') throw new HttpError(400, 'A valid project is required.');
  const selected = toIdList(req.query.components);
  const guides = await Guide.find({ project: projectId, status: 'published' })
    .select(CARD_FIELDS)
    .populate(populateCard)
    .lean();
  const { exact, partial } = rankGuides(guides, selected);
  res.json({ exact, partial: partial.slice(0, 6), selected, total: guides.length });
});

router.get('/tags', async (_req, res) => {
  const tags = await Guide.aggregate([
    { $match: { status: 'published' } },
    { $unwind: '$tags' },
    { $group: { _id: '$tags', count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 30 },
  ]);
  res.json({ tags: tags.map((t) => ({ tag: t._id, count: t.count })) });
});

// GET /api/guides/:slug   (?preview=1 lets a logged-in admin view drafts)
router.get('/:slug', optionalAdmin, async (req, res) => {
  const query = { slug: req.params.slug };
  if (!(req.admin && req.query.preview)) query.status = 'published';
  const guide = await Guide.findOne(query)
    .populate('project', 'title slug slots')
    .populate('components.component', 'name slug category image description specs')
    .lean();
  if (!guide) throw new HttpError(404, 'Guide not found.');

  const [variants, related] = await Promise.all([
    // Other builds of the same robot, with different parts
    Guide.find({ project: guide.project._id, status: 'published', _id: { $ne: guide._id } })
      .select(CARD_FIELDS)
      .populate(populateCard)
      .sort({ publishedAt: -1 })
      .limit(12)
      .lean(),
    guide.tags?.length
      ? Guide.find({ status: 'published', project: { $ne: guide.project._id }, tags: { $in: guide.tags } })
          .select(CARD_FIELDS)
          .populate(populateCard)
          .limit(3)
          .lean()
      : [],
  ]);
  res.json({ guide, variants, related });
});

const counterLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

router.post('/:slug/view', counterLimiter, async (req, res) => {
  await Guide.updateOne({ slug: req.params.slug, status: 'published' }, { $inc: { views: 1 } });
  res.json({ ok: true });
});

router.post('/:slug/helpful', counterLimiter, async (req, res) => {
  const field = req.body?.value === 'no' ? 'helpful.no' : 'helpful.yes';
  await Guide.updateOne({ slug: req.params.slug, status: 'published' }, { $inc: { [field]: 1 } });
  res.json({ ok: true });
});

export default router;
