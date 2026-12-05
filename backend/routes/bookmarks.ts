import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { createBookmarkSchema } from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthenticatedRequest, res, next) => {
  try {
    const bookmarks = await store.listBookmarks(req.authUser!.id);
    res.json({ bookmarks });
  } catch (err) {
    next(err);
  }
});

router.post('/', validateBody(createBookmarkSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const bookmark = await store.upsertBookmark({
      userId: req.authUser!.id,
      surahNumber: req.body.surahNumber,
      ayahId: req.body.ayahId,
      note: req.body.note,
      colorTag: req.body.colorTag,
    });
    res.status(201).json({ bookmark });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Invalid Surah')) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

router.delete('/:id', async (req: AuthenticatedRequest, res, next) => {
  try {
    const deleted = await store.deleteBookmark(req.authUser!.id, String(req.params.id));
    if (!deleted) {
      res.status(404).json({ error: 'Bookmark not found.' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

export default router;
