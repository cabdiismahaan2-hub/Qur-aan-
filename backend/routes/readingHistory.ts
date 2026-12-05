import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { readingHistorySchema } from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthenticatedRequest, res) => {
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 25)));
  const history = store.listReadingHistory(req.authUser!.id, limit);
  res.json({ history });
});

router.get('/last', (req: AuthenticatedRequest, res) => {
  const history = store.listReadingHistory(req.authUser!.id, 1);
  res.json({ lastRead: history[0] || null });
});

router.post('/', validateBody(readingHistorySchema), (req: AuthenticatedRequest, res) => {
  const entry = store.addReadingHistory({
    userId: req.authUser!.id,
    surahNumber: req.body.surahNumber,
    ayahNumber: req.body.ayahNumber,
    globalAyahId: req.body.globalAyahId,
    page: req.body.page,
    juz: req.body.juz,
  });
  res.status(201).json({ entry });
});

export default router;
