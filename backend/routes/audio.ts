import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';
import { store } from '../db/store.ts';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { validateBody } from '../middleware/validate.ts';
import { recentAudioSchema } from '../../shared/validation.ts';

const router = Router();

router.get('/surah/:surahNumber', (req, res) => {
  const surahNumber = Number(req.params.surahNumber);
  const reciterId = String(req.query.reciterId || 'ar.alafasy').trim();
  const surah = quranCorpus.surahMap.get(surahNumber);
  const reciter = quranCorpus.reciters.find((r) => r.id === reciterId && r.isActive);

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
});

router.get('/ayah/:ayahNumber', (req, res) => {
  const ayahNumber = Number(req.params.ayahNumber);
  const reciterId = String(req.query.reciterId || 'ar.alafasy').trim();
  const ayah = quranCorpus.ayahById.get(ayahNumber);
  const reciter = quranCorpus.reciters.find((r) => r.id === reciterId && r.isActive);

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
});

router.get('/recent', requireAuth, (req: AuthenticatedRequest, res) => {
  const items = store.listRecentAudio(req.authUser!.id);
  res.json({ items });
});

router.post('/recent', requireAuth, validateBody(recentAudioSchema), (req: AuthenticatedRequest, res) => {
  const item = store.addRecentAudio({
    userId: req.authUser!.id,
    reciterId: req.body.reciterId,
    surahNumber: req.body.surahNumber,
    ayahNumber: req.body.ayahNumber,
  });
  res.status(201).json({ item });
});

export default router;
