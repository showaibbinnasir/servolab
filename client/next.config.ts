import type { NextConfig } from 'next';

const API_URL = process.env.API_URL || 'http://localhost:4000';

const nextConfig: NextConfig = {
  // Browser calls to /api/* are forwarded to the Express server, so cookies stay
  // same-origin and there is no CORS setup needed in the browser.
  // (Next's own route handlers in src/app/api, like /api/revalidate, take priority.)
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
  images: {
    remotePatterns: [{ protocol: 'https', hostname: 'res.cloudinary.com' }],
  },
};

export default nextConfig;
