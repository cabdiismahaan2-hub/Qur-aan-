import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.ts';
import { apiLimiter } from './middleware/rateLimiter.ts';
import { requestLogger } from './middleware/requestLogger.ts';
import { errorHandler, HttpError } from './middleware/errorHandler.ts';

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

function normalizeOrigin(value: string): string {
  try {
    return new URL(value).origin;
  } catch {
    return value.replace(/\/+$/, '');
  }
}

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: false,
      frameguard: env.isProduction ? { action: 'sameorigin' } : false,
      crossOriginEmbedderPolicy: false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    next();
  });

  const explicitOrigins = env.corsOrigin
    ? env.corsOrigin.split(',').map((o) => normalizeOrigin(o.trim())).filter(Boolean)
    : [];

  const configuredHostOrigins = new Set<string>(explicitOrigins);
  if (env.appBaseUrl) configuredHostOrigins.add(normalizeOrigin(env.appBaseUrl));
  if (env.appUrl) configuredHostOrigins.add(normalizeOrigin(env.appUrl));
  if (process.env.RAILWAY_PUBLIC_DOMAIN) {
    configuredHostOrigins.add(`https://${process.env.RAILWAY_PUBLIC_DOMAIN.trim()}`);
  }

  app.use((req, res, next) => {
    const reqHost = req.get('host');
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = normalizeOrigin(origin);

        if (explicitOrigins.length > 0) {
          if (explicitOrigins.includes(normalized)) {
            return callback(null, origin);
          }
          return callback(new HttpError(403, 'Origin not allowed by CORS policy.'));
        }

        if (env.isProduction) {
          let isSameHost = false;
          try {
            isSameHost = Boolean(reqHost && new URL(origin).host === reqHost);
          } catch {
            isSameHost = false;
          }
          if (isSameHost || configuredHostOrigins.has(normalized)) {
            return callback(null, origin);
          }
          return callback(new HttpError(403, 'Origin not allowed by CORS policy.'));
        }

        // Development / local preview fallback
        return callback(null, origin);
      },
      credentials: true,
    })(req, res, next);
  });

  app.use(express.json({ limit: '256kb' }));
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
