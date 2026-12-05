import { Router } from 'express';
import { store } from '../db/store.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

router.get('/', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const [allReciters, favoriteIds] = await Promise.all([
      store.listReciters(),
      req.authUser ? store.getFavoriteReciterIds(req.authUser.id) : Promise.resolve([]),
    ]);
    const reciters = allReciters
      .filter((r) => r.isActive)
      .map((r) => ({
        ...r,
        isFavorite: favoriteIds.includes(r.id),
      }));
    res.json({ reciters });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const allReciters = await store.listReciters();
    const reciter = allReciters.find((r) => r.id === req.params.id && r.isActive);
    if (!reciter) {
      res.status(404).json({ error: 'Reciter not found.' });
      return;
    }
    const favoriteIds = req.authUser ? await store.getFavoriteReciterIds(req.authUser.id) : [];
    res.json({
      reciter: {
        ...reciter,
        isFavorite: favoriteIds.includes(reciter.id),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/favorite', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const allReciters = await store.listReciters();
    const reciter = allReciters.find((r) => r.id === req.params.id && r.isActive);
    if (!reciter) {
      res.status(404).json({ error: 'Reciter not found.' });
      return;
    }
    const isFavorite = await store.toggleFavoriteReciter(req.authUser!.id, reciter.id);
    res.json({ reciterId: reciter.id, isFavorite });
  } catch (err) {
    next(err);
  }
});

export default router;
