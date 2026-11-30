import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';
import { cloudinary, cloudinaryEnabled } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { HttpError } from '../utils/helpers.js';

const router = Router();
router.use(requireAdmin);

/**
 * POST /api/uploads/signature  { resourceType: 'image' | 'video' }
 * The browser uploads straight to Cloudinary with this signature, so large
 * videos never pass through our server (important on free hosting tiers).
 */
router.post('/signature', (req, res) => {
  if (!cloudinaryEnabled) throw new HttpError(503, 'Cloudinary is not configured. Add CLOUDINARY_* values to server/.env.');
  const resourceType = req.body?.resourceType === 'video' ? 'video' : 'image';
  const timestamp = Math.round(Date.now() / 1000);
  const folder = `${env.cloudinary.folder}/${resourceType}s`;
  const paramsToSign = { timestamp, folder };
  const signature = cloudinary.utils.api_sign_request(paramsToSign, env.cloudinary.apiSecret);
  res.json({
    signature,
    timestamp,
    folder,
    apiKey: env.cloudinary.apiKey,
    cloudName: env.cloudinary.cloudName,
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.cloudinary.cloudName}/${resourceType}/upload`,
  });
});

// DELETE /api/uploads  { publicId, resourceType }
router.delete('/', async (req, res) => {
  if (!cloudinaryEnabled) throw new HttpError(503, 'Cloudinary is not configured.');
  const { publicId, resourceType } = req.body || {};
  if (!publicId || !String(publicId).startsWith(env.cloudinary.folder)) throw new HttpError(400, 'Invalid publicId.');
  await cloudinary.uploader.destroy(publicId, { resource_type: resourceType === 'video' ? 'video' : 'image' });
  res.json({ ok: true });
});

export default router;
