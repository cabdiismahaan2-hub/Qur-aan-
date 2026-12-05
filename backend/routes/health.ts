import { Router } from 'express';
import { store } from '../db/store.ts';
import { quranCorpus } from '../db/quranCorpus.ts';

const router = Router();

router.get('/', async (_req, res) => {
  const dbHealthy = await store.checkDatabaseHealth();
  res.status(dbHealthy ? 200 : 503).json({
    status: dbHealthy ? 'ok' : 'degraded',
    version: 'v1',
    surahsLoaded: quranCorpus.surahs.length,
    ayahsLoaded: quranCorpus.ayahs.length,
    storageMode: store.getMode(),
    timestamp: new Date().toISOString(),
  });
});

export default router;
