import { Router } from 'express';
import mongoose from 'mongoose';
import { Project } from '../models/Project.js';
import { Guide } from '../models/Guide.js';
import { Component, COMPONENT_CATEGORIES } from '../models/Component.js';
import { optionalAdmin, requireAdmin } from '../middleware/auth.js';
import { cleanHtml, cleanText } from '../utils/sanitize.js';
import { HttpError, slugify, uniqueSlug } from '../utils/helpers.js';

const router = Router();

function pick(body) {
  const out = {};
  for (const k of ['title', 'summary']) if (body[k] !== undefined) out[k] = cleanText(body[k]);
  if (body.description !== undefined) out.description = cleanHtml(body.description);
  if (body.difficulty !== undefined) out.difficulty = body.difficulty;
  if (body.featured !== undefined) out.featured = Boolean(body.featured);
  if (body.published !== undefined) out.published = Boolean(body.published);
  if (body.order !== undefined) out.order = Number(body.order) || 0;
  if (body.coverImage !== undefined) out.coverImage = body.coverImage ? { url: body.coverImage.url, publicId: body.coverImage.publicId } : undefined;
  if (Array.isArray(body.slots)) {
    out.slots = body.slots
      .filter((s) => s && s.label && COMPONENT_CATEGORIES.includes(s.category))
      .map((s) => ({ key: slugify(s.key || s.label), label: cleanText(s.label), category: s.category, help: cleanText(s.help) }));
  }
  return out;
}

async function guideCountsByProject() {
  const rows = await Guide.aggregate([{ $match: { status: 'published' } }, { $group: { _id: '$project', count: { $sum: 1 } } }]);
  return new Map(rows.map((r) => [String(r._id), r.count]));
}

// GET /api/projects  (admins can pass ?all=1 to include unpublished)
router.get('/', optionalAdmin, async (req, res) => {
  const filter = req.admin && req.query.all ? {} : { published: true };
  const [projects, counts] = await Promise.all([
    Project.find(filter).sort({ featured: -1, order: 1, createdAt: -1 }).lean(),
    guideCountsByProject(),
  ]);
  res.json({ projects: projects.map((p) => ({ ...p, guideCount: counts.get(String(p._id)) || 0 })) });
});

router.get('/id/:id', requireAdmin, async (req, res) => {
  const project = await Project.findById(req.params.id).lean();
  if (!project) throw new HttpError(404, 'Project not found.');
  res.json({ project });
});

/**
 * GET /api/projects/:slug
 * Returns the project and, for each slot, every component of that category with
 * how many published builds of THIS project use it — powers the configurator.
 */
router.get('/:slug', optionalAdmin, async (req, res) => {
  const project = await Project.findOne({ slug: req.params.slug }).lean();
  if (!project || (!project.published && !req.admin)) throw new HttpError(404, 'Project not found.');

  const usage = await Guide.aggregate([
    { $match: { project: new mongoose.Types.ObjectId(String(project._id)), status: 'published' } },
    { $unwind: '$componentIds' },
    { $group: { _id: '$componentIds', count: { $sum: 1 } } },
  ]);
  const usageMap = new Map(usage.map((u) => [String(u._id), u.count]));
  const categories = [...new Set(project.slots.map((s) => s.category))];
  const components = await Component.find({ category: { $in: categories } }).sort({ name: 1 }).lean();

  const slots = project.slots.map((slot) => ({
    ...slot,
    options: components
      .filter((c) => c.category === slot.category)
      .map((c) => ({ _id: c._id, name: c.name, slug: c.slug, image: c.image, guideCount: usageMap.get(String(c._id)) || 0 }))
      .sort((a, b) => b.guideCount - a.guideCount || a.name.localeCompare(b.name)),
  }));

  const guideCount = await Guide.countDocuments({ project: project._id, status: 'published' });
  res.json({ project: { ...project, slots, guideCount } });
});

router.post('/', requireAdmin, async (req, res) => {
  const data = pick(req.body || {});
  if (!data.title) throw new HttpError(400, 'Title is required.');
  data.slug = await uniqueSlug(Project, req.body.slug || data.title);
  res.status(201).json({ project: await Project.create(data) });
});

router.put('/:id', requireAdmin, async (req, res) => {
  const data = pick(req.body || {});
  if (req.body.slug) data.slug = await uniqueSlug(Project, req.body.slug, req.params.id);
  const project = await Project.findByIdAndUpdate(req.params.id, data, { returnDocument: 'after', runValidators: true });
  if (!project) throw new HttpError(404, 'Project not found.');
  res.json({ project });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  const guides = await Guide.countDocuments({ project: req.params.id });
  if (guides) throw new HttpError(409, `This project still has ${guides} guide(s). Move or delete them first.`);
  await Project.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;
