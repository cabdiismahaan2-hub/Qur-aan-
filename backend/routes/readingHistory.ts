import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { readingHistorySchema } from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const parsedLimit = Number(req.query.limit ?? 25);
    if (!Number.isFinite(parsedLimit) || parsedLimit < 1) {
      res.status(400).json({ error: 'Invalid limit parameter.' });
      return;
    }
    const limit = Math.min(50, Math.floor(parsedLimit));
    const history = await store.listReadingHistory(req.authUser!.id, limit);
    res.json({ history });
  } catch (err) {
    next(err);
  }
});

router.get('/last', async (req: AuthenticatedRequest, res, next) => {
  try {
    const history = await store.listReadingHistory(req.authUser!.id, 1);
    res.json({ lastRead: history[0] || null });
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(readingHistorySchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const entry = await store.addReadingHistory({
      userId: req.authUser!.id,
      surahNumber: req.body.surahNumber,
      ayahNumber: req.body.ayahNumber,
      globalAyahId: req.body.globalAyahId,
      page: req.body.page,
      juz: req.body.juz,
    });
    res.status(201).json({ entry });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Invalid Surah')) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

export default router;
