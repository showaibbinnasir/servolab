import { Router } from 'express';
import { SiteSettings, getSettings } from '../models/SiteSettings.js';
import { requireAdmin } from '../middleware/auth.js';
import { cloudinary, cloudinaryEnabled } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { cleanText } from '../utils/sanitize.js';
import { HttpError } from '../utils/helpers.js';

const router = Router();

const publicView = (s) => ({ heroVideo: s.heroVideo?.url ? s.heroVideo : null, heroLabel: s.heroLabel || '' });

/** Only accept media hosted in this site's own Cloudinary account (or any Cloudinary URL if not configured). */
function cloudinaryUrl(value, kind) {
  if (!value) return null;
  let u;
  try {
    u = new URL(String(value));
  } catch {
    throw new HttpError(400, `That ${kind} link is not a valid URL.`);
  }
  const ownCloud = env.cloudinary.cloudName ? u.pathname.startsWith(`/${env.cloudinary.cloudName}/`) : true;
  if (u.protocol !== 'https:' || u.hostname !== 'res.cloudinary.com' || !ownCloud || !u.pathname.includes(`/${kind}/upload/`)) {
    throw new HttpError(400, `The ${kind} must be uploaded to this site's Cloudinary account.`);
  }
  return u.toString();
}

const ownPublicId = (id) => (id && String(id).startsWith(env.cloudinary.folder) ? String(id).slice(0, 200) : undefined);

async function destroyQuietly(publicId, resourceType) {
  if (!cloudinaryEnabled || !publicId || !publicId.startsWith(env.cloudinary.folder)) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: resourceType, invalidate: true });
  } catch (err) {
    console.warn(`Could not delete old ${resourceType} ${publicId}:`, err.message);
  }
}

router.get('/', async (_req, res) => {
  res.json({ settings: publicView(await getSettings()) });
});

/**
 * PUT /api/settings  { heroVideo: { url, publicId, posterUrl?, posterPublicId? } | null, heroLabel }
 * Replacing or removing the video deletes the old files from Cloudinary.
 */
router.put('/', requireAdmin, async (req, res) => {
  const body = req.body || {};
  const before = await getSettings();
  const update = {};

  if (body.heroLabel !== undefined) update.heroLabel = cleanText(body.heroLabel).slice(0, 60);
  if (body.heroVideo !== undefined) {
    const v = body.heroVideo;
    update.heroVideo = v?.url
      ? {
          url: cloudinaryUrl(v.url, 'video'),
          publicId: ownPublicId(v.publicId),
          ...(v.posterUrl ? { posterUrl: cloudinaryUrl(v.posterUrl, 'image'), posterPublicId: ownPublicId(v.posterPublicId) } : {}),
        }
      : {};
  }

  const saved = await SiteSettings.findOneAndUpdate({ key: 'site' }, { $set: update }, { upsert: true, returnDocument: 'after', runValidators: true }).lean();

  // Tidy up Cloudinary (free plan storage) once the new settings are safely saved
  if (update.heroVideo) {
    const old = before.heroVideo || {};
    if (old.publicId && old.publicId !== saved.heroVideo?.publicId) await destroyQuietly(old.publicId, 'video');
    if (old.posterPublicId && old.posterPublicId !== saved.heroVideo?.posterPublicId) await destroyQuietly(old.posterPublicId, 'image');
  }
  res.json({ settings: publicView(saved) });
});

export default router;
