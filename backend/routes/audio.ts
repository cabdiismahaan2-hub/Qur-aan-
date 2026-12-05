import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { recentAudioSchema } from '../../shared/validation.ts';

const router = Router();

router.get('/surah/:surahNumber', async (req, res, next) => {
  try {
    const surahNumber = Number(req.params.surahNumber);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      res.status(400).json({ error: 'Surah number must be between 1 and 114.' });
      return;
    }
    const reciterId = String(req.query.reciterId || 'ar.alafasy').trim();
    const surah = quranCorpus.surahMap.get(surahNumber);
    const reciters = await store.listReciters();
    const reciter = reciters.find((r) => r.id === reciterId && r.isActive);

    if (!surah || !reciter) {
      res.status(404).json({ error: 'Surah or reciter not found.' });
      return;
    }

    const ayahs = quranCorpus.ayahsBySurah.get(surahNumber) || [];
    const ayahTracks = ayahs.map((a) => ({
      ayahId: a.id,
      numberInSurah: a.numberInSurah,
      audioUrl: `${reciter.audioBaseUrl}/${a.id}.mp3`,
    }));

    res.json({
      surah,
      reciter,
      surahDownloadUrl:
        reciter.surahAudioSupported && reciter.surahAudioBaseUrl
          ? `${reciter.surahAudioBaseUrl}/${surah.number}.mp3`
          : null,
      ayahTracks,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/ayah/:ayahNumber', async (req, res, next) => {
  try {
    const ayahNumber = Number(req.params.ayahNumber);
    if (!Number.isInteger(ayahNumber) || ayahNumber < 1 || ayahNumber > 6236) {
      res.status(400).json({ error: 'Ayah number must be between 1 and 6236.' });
      return;
    }
    const reciterId = String(req.query.reciterId || 'ar.alafasy').trim();
    const ayah = quranCorpus.ayahById.get(ayahNumber);
    const reciters = await store.listReciters();
    const reciter = reciters.find((r) => r.id === reciterId && r.isActive);

    if (!ayah || !reciter) {
      res.status(404).json({ error: 'Ayah or reciter not found.' });
      return;
    }

    res.json({
      ayahId: ayah.id,
      surahNumber: ayah.surahNumber,
      numberInSurah: ayah.numberInSurah,
      reciter,
      audioUrl: `${reciter.audioBaseUrl}/${ayah.id}.mp3`,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/recent', requireAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    const items = await store.listRecentAudio(req.authUser!.id);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/recent', requireAuth, validateBody(recentAudioSchema), async (req: AuthenticatedRequest, res, next) => {
  try {
    const item = await store.addRecentAudio({
      userId: req.authUser!.id,
      reciterId: req.body.reciterId,
      surahNumber: req.body.surahNumber,
      ayahNumber: req.body.ayahNumber,
    });
    res.status(201).json({ item });
  } catch (err) {
    if (err instanceof Error && err.message.includes('Invalid reciter')) {
      res.status(400).json({ error: err.message });
      return;
    }
    next(err);
  }
});

export default router;
