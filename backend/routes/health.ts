import { Router } from 'express';
import { env } from '../config/env.ts';
import { store } from '../db/store.ts';
import { quranCorpus } from '../db/quranCorpus.ts';

const router = Router();

router.get('/', async (_req, res) => {
  const health = await store.checkDatabaseHealth();
  const isProdNonPg = env.isProduction && health.mode !== 'postgresql';
  const healthy = health.healthy && !isProdNonPg;

  const databaseStatus = !health.healthy
    ? 'disconnected'
    : health.mode === 'postgresql'
      ? 'connected'
      : 'dev-fallback';

  res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'unhealthy',
    database: databaseStatus,
    version: 'v1',
    surahsLoaded: quranCorpus.surahs.length,
    ayahsLoaded: quranCorpus.ayahs.length,
    storageMode: health.mode,
    timestamp: new Date().toISOString(),
  });
});

export default router;
