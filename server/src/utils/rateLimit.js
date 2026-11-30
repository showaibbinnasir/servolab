import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { env } from '../config/env.js';

/**
 * On Vercel every browser request reaches the API through the Next.js site, so
 * req.ip would be the site's server for everyone. The site forwards the real
 * visitor IP in `x-client-ip`, signed with the shared PROXY_SECRET — trust it
 * only when the secret matches.
 */
export function clientKey(req) {
  const forwarded = req.get('x-client-ip');
  if (env.proxySecret && forwarded && req.get('x-proxy-secret') === env.proxySecret) {
    return ipKeyGenerator(forwarded.split(',')[0].trim());
  }
  return ipKeyGenerator(req.ip || 'unknown');
}

export const limiter = (windowMs, limit) =>
  rateLimit({ windowMs, limit, keyGenerator: clientKey, standardHeaders: true, legacyHeaders: false });
