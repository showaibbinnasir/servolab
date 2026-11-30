import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { ContentRequest } from '../models/ContentRequest.js';
import { Project } from '../models/Project.js';
import { Component } from '../models/Component.js';
import { requireAdmin } from '../middleware/auth.js';
import { cleanText } from '../utils/sanitize.js';
import { HttpError, isId } from '../utils/helpers.js';
import { requestSignature } from '../utils/match.js';

const router = Router();

const submitLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/requests  — public
 * body: { project?, projectIdea?, components: [ids], otherComponents?, name?, email?, message? }
 */
router.post('/', submitLimiter, async (req, res) => {
  const body = req.body || {};
  if (body.website) return res.status(201).json({ ok: true }); // honeypot field: bots fill it, humans never see it

  const project = isId(body.project) ? body.project : undefined;
  const projectIdea = cleanText(body.projectIdea).slice(0, 200);
  if (!project && !projectIdea) throw new HttpError(400, 'Choose a project or describe the robot you want to build.');
  if (project && !(await Project.exists({ _id: project }))) throw new HttpError(400, 'Unknown project.');

  const ids = Array.isArray(body.components) ? [...new Set(body.components.filter(isId).map(String))].slice(0, 20) : [];
  const components = (await Component.find({ _id: { $in: ids } }).select('_id').lean()).map((c) => c._id);
  const otherComponents = cleanText(body.otherComponents).slice(0, 500);
  if (!components.length && !otherComponents) throw new HttpError(400, 'Tell us which components you want to use.');

  const email = cleanText(body.email).toLowerCase();
  if (email && !EMAIL_RX.test(email)) throw new HttpError(400, 'That email address looks wrong.');
  const requester = { name: cleanText(body.name).slice(0, 80), email, message: cleanText(body.message).slice(0, 1000) };

  const signature = requestSignature({ project, projectIdea, components, otherComponents });
  const existing = await ContentRequest.findOne({ signature, status: { $in: ['open', 'planned', 'in-progress'] } });

  if (existing) {
    const already = email && existing.requesters.some((r) => r.email === email);
    if (!already) {
      existing.requesters.push(requester);
      existing.votes += 1;
      await existing.save();
    }
    return res.status(200).json({ ok: true, merged: true, votes: existing.votes, status: existing.status });
  }

  const created = await ContentRequest.create({ project, projectIdea, components, otherComponents, signature, requesters: [requester] });
  res.status(201).json({ ok: true, merged: false, votes: 1, id: created._id });
});

// Public: most-wanted open requests (shown on the request page so people can see what is coming)
router.get('/popular', async (_req, res) => {
  const requests = await ContentRequest.find({ status: { $in: ['open', 'planned', 'in-progress'] } })
    .select('project projectIdea components otherComponents votes status')
    .populate('project', 'title slug')
    .populate('components', 'name')
    .sort({ votes: -1, createdAt: -1 })
    .limit(8)
    .lean();
  res.json({ requests });
});

// ---------- admin ----------
router.get('/', requireAdmin, async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = String(req.query.status);
  const sort = req.query.sort === 'newest' ? { createdAt: -1 } : { votes: -1, createdAt: -1 };
  const requests = await ContentRequest.find(filter)
    .populate('project', 'title slug')
    .populate('components', 'name category')
    .populate('fulfilledBy', 'title slug')
    .sort(sort)
    .limit(200)
    .lean();
  res.json({ requests });
});

router.get('/:id', requireAdmin, async (req, res) => {
  const request = await ContentRequest.findById(req.params.id).populate('project', 'title slug').populate('components', 'name category').lean();
  if (!request) throw new HttpError(404, 'Request not found.');
  res.json({ request });
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const update = {};
  if (req.body.status) update.status = req.body.status;
  if (req.body.adminNote !== undefined) update.adminNote = cleanText(req.body.adminNote);
  if (req.body.fulfilledBy !== undefined) update.fulfilledBy = isId(req.body.fulfilledBy) ? req.body.fulfilledBy : null;
  const request = await ContentRequest.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after', runValidators: true });
  if (!request) throw new HttpError(404, 'Request not found.');
  res.json({ request });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  await ContentRequest.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;
