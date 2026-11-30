import { Router } from 'express';
import { HelpRequest } from '../models/HelpRequest.js';
import { Guide } from '../models/Guide.js';
import { requireAdmin } from '../middleware/auth.js';
import { limiter } from '../utils/rateLimit.js';
import { cleanHtml, cleanText } from '../utils/sanitize.js';
import { HttpError, isId } from '../utils/helpers.js';

const router = Router();
const EMAIL_RX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/help — public. body: { guide: slug, step?, message, name?, email? }
 */
router.post('/', limiter(60 * 60 * 1000, 10), async (req, res) => {
  const body = req.body || {};
  if (body.website) return res.status(201).json({ ok: true }); // honeypot

  const guide = await Guide.findOne({ slug: String(body.guide || ''), status: 'published' }).select('_id steps.title').lean();
  if (!guide) throw new HttpError(404, 'Guide not found.');

  const message = cleanText(body.message).slice(0, 1500);
  if (message.length < 5) throw new HttpError(400, 'Please describe where you got stuck.');
  const email = cleanText(body.email).toLowerCase().slice(0, 120);
  if (email && !EMAIL_RX.test(email)) throw new HttpError(400, 'That email address looks wrong.');

  const step = Number(body.step);
  const validStep = Number.isInteger(step) && step >= 1 && step <= guide.steps.length;

  await HelpRequest.create({
    guide: guide._id,
    ...(validStep ? { step, stepTitle: guide.steps[step - 1].title } : {}),
    message,
    name: cleanText(body.name).slice(0, 80),
    email,
  });
  res.status(201).json({ ok: true });
});

// ---------- admin ----------
router.get('/', requireAdmin, async (req, res) => {
  const filter = {};
  if (['open', 'answered', 'closed'].includes(req.query.status)) filter.status = req.query.status;
  if (req.query.guide && isId(req.query.guide)) filter.guide = req.query.guide;
  const requests = await HelpRequest.find(filter).populate('guide', 'title slug').sort({ createdAt: -1 }).limit(300).lean();
  res.json({ requests });
});

router.patch('/:id', requireAdmin, async (req, res) => {
  const update = {};
  if (['open', 'answered', 'closed'].includes(req.body?.status)) update.status = req.body.status;
  if (req.body?.adminNote !== undefined) update.adminNote = cleanText(req.body.adminNote).slice(0, 1000);
  const request = await HelpRequest.findByIdAndUpdate(req.params.id, update, { returnDocument: 'after' });
  if (!request) throw new HttpError(404, 'Report not found.');
  res.json({ request });
});

/**
 * POST /api/help/:id/faq  { question, answer } — adds the answer to the guide's
 * "Common problems & fixes" so the next learner finds it, and marks the report answered.
 */
router.post('/:id/faq', requireAdmin, async (req, res) => {
  const request = await HelpRequest.findById(req.params.id);
  if (!request) throw new HttpError(404, 'Report not found.');
  const question = cleanText(req.body?.question).slice(0, 200);
  const answerText = String(req.body?.answer || '').trim();
  if (!question || !answerText) throw new HttpError(400, 'Write both the question and the answer.');
  // Plain text from the admin form → paragraphs; sanitized like editor content
  const answer = cleanHtml(answerText.split(/\n{2,}/).map((p) => `<p>${cleanText(p).replace(/\n/g, '<br>')}</p>`).join(''));

  const guide = await Guide.findById(request.guide);
  if (!guide) throw new HttpError(404, 'The guide for this report no longer exists.');
  guide.faqs.push({ question, answer });
  await guide.save();

  request.status = 'answered';
  request.faqAdded = true;
  await request.save();
  res.json({ ok: true, guideSlug: guide.slug, faqCount: guide.faqs.length });
});

router.delete('/:id', requireAdmin, async (req, res) => {
  await HelpRequest.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
});

export default router;
