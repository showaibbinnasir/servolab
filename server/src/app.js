import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { ensureReady } from './bootstrap.js';
import authRoutes from './routes/auth.js';
import componentRoutes from './routes/components.js';
import projectRoutes from './routes/projects.js';
import guideRoutes from './routes/guides.js';
import adminGuideRoutes from './routes/adminGuides.js';
import requestRoutes from './routes/requests.js';
import uploadRoutes from './routes/uploads.js';
import statsRoutes from './routes/stats.js';
import helpRoutes from './routes/help.js';
import settingsRoutes from './routes/settings.js';
import { errorHandler, notFound } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  if (!env.isProd) app.use(morgan('dev'));

  app.get('/', (_req, res) => res.json({ name: 'Servolab API', ok: true }));
  app.get('/api/health', (_req, res) => res.json({ ok: true }));

  // Connect to MongoDB on the first request (serverless-friendly; reused afterwards)
  app.use(async (_req, _res, next) => {
    await ensureReady();
    next();
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/components', componentRoutes);
  app.use('/api/projects', projectRoutes);
  app.use('/api/guides', guideRoutes);
  app.use('/api/requests', requestRoutes);
  app.use('/api/help', helpRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/admin/guides', adminGuideRoutes);
  app.use('/api/admin/stats', statsRoutes);
  app.use('/api/uploads', uploadRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

// Vercel runs this default export as a serverless function.
const app = createApp();
export default app;
