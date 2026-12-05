import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';
import { store } from '../db/store.ts';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const allEditions = await store.listTranslationEditions();
    const editions = allEditions.filter((e) => e.isActive);
    res.json({ editions });
  } catch (err) {
    next(err);
  }
});

router.get('/:editionId/surah/:surahNumber', async (req, res, next) => {
  try {
    const { editionId } = req.params;
    const surahNumber = Number(req.params.surahNumber);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      res.status(400).json({ error: 'Surah number must be between 1 and 114.' });
      return;
    }
    const allEditions = await store.listTranslationEditions();
    const edition = allEditions.find((e) => e.id === editionId && e.isActive);
    if (!edition) {
      res.status(404).json({ error: 'Translation edition not found.' });
      return;
    }
    const ayahs = quranCorpus.ayahsBySurah.get(surahNumber);
    if (!ayahs) {
      res.status(404).json({ error: 'Surah not found.' });
      return;
    }
    res.json({
      edition,
      surahNumber,
      verses: ayahs.map((a) => ({
        ayahId: a.id,
        numberInSurah: a.numberInSurah,
        text: quranCorpus.getTranslationText(edition.id, a.id) || '',
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:editionId/ayah/:ayahNumber', async (req, res, next) => {
  try {
    const { editionId } = req.params;
    const ayahId = Number(req.params.ayahNumber);
    if (!Number.isInteger(ayahId) || ayahId < 1 || ayahId > 6236) {
      res.status(400).json({ error: 'Ayah number must be between 1 and 6236.' });
      return;
    }
    const allEditions = await store.listTranslationEditions();
    const edition = allEditions.find((e) => e.id === editionId && e.isActive);
    const ayah = quranCorpus.ayahById.get(ayahId);
    if (!edition || !ayah) {
      res.status(404).json({ error: 'Translation edition or Ayah not found.' });
      return;
    }
    res.json({
      edition,
      ayahId,
      text: quranCorpus.getTranslationText(edition.id, ayah.id) || '',
    });
  } catch (err) {
    next(err);
  }
});

export default router;
