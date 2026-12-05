import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.ts';
import { apiLimiter } from './middleware/rateLimiter.ts';
import { requestLogger } from './middleware/requestLogger.ts';
import { errorHandler } from './middleware/errorHandler.ts';

import authRoutes from './routes/auth.ts';
import usersRoutes from './routes/users.ts';
import surahsRoutes from './routes/surahs.ts';
import ayahsRoutes from './routes/ayahs.ts';
import translationsRoutes from './routes/translations.ts';
import tafsirRoutes from './routes/tafsir.ts';
import recitersRoutes from './routes/reciters.ts';
import audioRoutes from './routes/audio.ts';
import bookmarksRoutes from './routes/bookmarks.ts';
import readingHistoryRoutes from './routes/readingHistory.ts';
import readingGoalsRoutes from './routes/readingGoals.ts';
import prayerTimesRoutes from './routes/prayerTimes.ts';
import qiblaRoutes from './routes/qibla.ts';
import adminRoutes from './routes/admin.ts';
import healthRoutes from './routes/health.ts';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  const allowedOrigins = env.corsOrigin
    ? env.corsOrigin.split(',').map((o) => o.trim()).filter(Boolean)
    : [];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.length === 0) {
          // Same-origin or preview host when CORS_ORIGIN is not explicitly pinned
          return callback(null, origin);
        }
        if (allowedOrigins.includes(origin)) {
          return callback(null, origin);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    }),
  );

  app.use(express.json({ limit: '512kb' }));
  app.use(requestLogger);

  app.use('/api', (_req, res, next) => {
    res.setHeader('X-API-Version', 'v1');
    next();
  });

  app.use('/api', apiLimiter);

  const apiRouter = express.Router();
  apiRouter.use('/auth', authRoutes);
  apiRouter.use('/users', usersRoutes);
  apiRouter.use('/surahs', surahsRoutes);
  apiRouter.use('/ayahs', ayahsRoutes);
  apiRouter.use('/translations', translationsRoutes);
  apiRouter.use('/tafsir', tafsirRoutes);
  apiRouter.use('/reciters', recitersRoutes);
  apiRouter.use('/audio', audioRoutes);
  apiRouter.use('/bookmarks', bookmarksRoutes);
  apiRouter.use('/reading-history', readingHistoryRoutes);
  apiRouter.use('/reading-goals', readingGoalsRoutes);
  apiRouter.use('/prayer-times', prayerTimesRoutes);
  apiRouter.use('/qibla', qiblaRoutes);
  apiRouter.use('/admin', adminRoutes);
  apiRouter.use('/health', healthRoutes);

  app.use('/api', apiRouter);
  app.use('/api/v1', apiRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}
