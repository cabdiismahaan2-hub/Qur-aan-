import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';
import { store } from '../db/store.ts';
import { optionalAuth, requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';

const router = Router();

router.get('/', optionalAuth, (req: AuthenticatedRequest, res) => {
  const favoriteIds = req.authUser ? store.getFavoriteReciterIds(req.authUser.id) : [];
  const reciters = quranCorpus.reciters
    .filter((r) => r.isActive)
    .map((r) => ({
      ...r,
      isFavorite: favoriteIds.includes(r.id),
    }));
  res.json({ reciters });
});

router.get('/:id', optionalAuth, (req: AuthenticatedRequest, res) => {
  const reciter = quranCorpus.reciters.find((r) => r.id === req.params.id && r.isActive);
  if (!reciter) {
    res.status(404).json({ error: 'Reciter not found.' });
    return;
  }
  const favoriteIds = req.authUser ? store.getFavoriteReciterIds(req.authUser.id) : [];
  res.json({
    reciter: {
      ...reciter,
      isFavorite: favoriteIds.includes(reciter.id),
    },
  });
});

router.post('/:id/favorite', requireAuth, (req: AuthenticatedRequest, res) => {
  const reciter = quranCorpus.reciters.find((r) => r.id === req.params.id && r.isActive);
  if (!reciter) {
    res.status(404).json({ error: 'Reciter not found.' });
    return;
  }
  const isFavorite = store.toggleFavoriteReciter(req.authUser!.id, reciter.id);
  res.json({ reciterId: reciter.id, isFavorite });
});

export default router;
