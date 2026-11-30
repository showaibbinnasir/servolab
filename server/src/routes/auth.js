import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { Admin } from '../models/Admin.js';
import { COOKIE_NAME, cookieOptions, requireAdmin, signToken } from '../middleware/auth.js';

const router = Router();

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });

router.post('/login', loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required.' });
  const admin = await Admin.findOne({ email: String(email).toLowerCase() }).select('+passwordHash');
  if (!admin || !(await admin.checkPassword(String(password)))) {
    return res.status(401).json({ error: 'Wrong email or password.' });
  }
  res.cookie(COOKIE_NAME, signToken(admin), cookieOptions);
  res.json({ admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role } });
});

router.post('/logout', (_req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: undefined });
  res.json({ ok: true });
});

router.get('/me', requireAdmin, (req, res) => {
  const { _id, name, email, role } = req.admin;
  res.json({ admin: { id: _id, name, email, role } });
});

router.post('/password', requireAdmin, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 10) {
    return res.status(400).json({ error: 'New password must be at least 10 characters.' });
  }
  const admin = await Admin.findById(req.admin._id).select('+passwordHash');
  if (!(await admin.checkPassword(String(currentPassword || '')))) {
    return res.status(401).json({ error: 'Current password is wrong.' });
  }
  admin.passwordHash = await Admin.hashPassword(String(newPassword));
  await admin.save();
  res.json({ ok: true });
});

export default router;
