import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';

const router = Router();

router.get('/', (_req, res) => {
  const editions = quranCorpus.translationEditions.filter((e) => e.isActive);
  res.json({ editions });
});

router.get('/:editionId/surah/:surahNumber', (req, res) => {
  const { editionId } = req.params;
  const surahNumber = Number(req.params.surahNumber);
  const edition = quranCorpus.translationEditions.find((e) => e.id === editionId && e.isActive);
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
});

router.get('/:editionId/ayah/:ayahNumber', (req, res) => {
  const { editionId } = req.params;
  const ayahId = Number(req.params.ayahNumber);
  const edition = quranCorpus.translationEditions.find((e) => e.id === editionId && e.isActive);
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
});

export default router;
