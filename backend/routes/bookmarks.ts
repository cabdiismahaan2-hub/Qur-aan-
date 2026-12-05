import { Router } from 'express';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { createBookmarkSchema } from '../../shared/validation.ts';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthenticatedRequest, res) => {
  const bookmarks = store.listBookmarks(req.authUser!.id);
  res.json({ bookmarks });
});

router.post('/', validateBody(createBookmarkSchema), (req: AuthenticatedRequest, res) => {
  try {
    const bookmark = store.upsertBookmark({
      userId: req.authUser!.id,
      surahNumber: req.body.surahNumber,
      ayahId: req.body.ayahId,
      note: req.body.note,
      colorTag: req.body.colorTag,
    });
    res.status(201).json({ bookmark });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to save bookmark' });
  }
});

router.delete('/:id', (req: AuthenticatedRequest, res) => {
  const deleted = store.deleteBookmark(req.authUser!.id, String(req.params.id));
  if (!deleted) {
    res.status(404).json({ error: 'Bookmark not found.' });
    return;
  }
  res.json({ deleted: true });
});

export default router;
