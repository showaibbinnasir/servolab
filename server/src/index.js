// Local / traditional hosting entry point: `npm run dev` or `npm start`.
// (On Vercel, src/app.js's default export is used instead.)
import { env } from './config/env.js';
import { ensureReady } from './bootstrap.js';
import app from './app.js';

ensureReady()
  .then(() => app.listen(env.port, () => console.log(`API ready on http://localhost:${env.port}`)))
  .catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
