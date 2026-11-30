import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Admin } from '../models/Admin.js';

export const COOKIE_NAME = 'sl_token';

export function signToken(admin) {
  return jwt.sign({ sub: String(admin._id), role: admin.role }, env.jwtSecret, { expiresIn: '7d' });
}

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.isProd,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
};

function readToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice(7);
  return req.cookies?.[COOKIE_NAME];
}

/** Attaches req.admin when a valid token is present; never blocks. */
export async function optionalAdmin(req, _res, next) {
  const token = readToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, env.jwtSecret);
      req.admin = await Admin.findById(payload.sub).lean();
    } catch {
      /* invalid token = treat as anonymous */
    }
  }
  next();
}

export async function requireAdmin(req, res, next) {
  await optionalAdmin(req, res, () => {});
  if (!req.admin) return res.status(401).json({ error: 'Please log in as an admin.' });
  next();
}
