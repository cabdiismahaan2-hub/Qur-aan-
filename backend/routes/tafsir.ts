import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';

const router = Router();

router.get('/', (_req, res) => {
  const editions = quranCorpus.tafsirEditions.filter((e) => e.isActive);
  res.json({ editions });
});

router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  const editionId = String(req.query.editionId || 'ar.muyassar').trim();
  if (q.length < 2) {
    res.status(400).json({ error: 'Search query must be at least 2 characters.' });
    return;
  }
  const edition = quranCorpus.tafsirEditions.find((e) => e.id === editionId && e.isActive);
  if (!edition) {
    res.status(404).json({ error: 'Tafsir edition not found.' });
    return;
  }

  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(30, Math.max(1, Number(req.query.limit || 15)));
  const normalizeArabic = (str: string) =>
    str.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  const normQ = normalizeArabic(q).toLowerCase();

  const matches = quranCorpus.ayahs.filter((a) => {
    const txt = quranCorpus.getTafsirText(edition.id, a.id);
    return Boolean(txt && normalizeArabic(txt).toLowerCase().includes(normQ));
  });

  const offset = (page - 1) * limit;
  const results = matches.slice(offset, offset + limit).map((a) => ({
    ayahId: a.id,
    surahNumber: a.surahNumber,
    surahName: a.surahName,
    surahEnglishName: a.surahEnglishName,
    numberInSurah: a.numberInSurah,
    textUthmani: a.textUthmani,
    tafsirText: quranCorpus.getTafsirText(edition.id, a.id) || '',
  }));

  res.json({
    edition,
    query: q,
    pagination: {
      page,
      limit,
      total: matches.length,
      totalPages: Math.ceil(matches.length / limit),
    },
    results,
  });
});

router.get('/:editionId/surah/:surahNumber', (req, res) => {
  const { editionId } = req.params;
  const surahNumber = Number(req.params.surahNumber);
  const edition = quranCorpus.tafsirEditions.find((e) => e.id === editionId && e.isActive);
  const ayahs = quranCorpus.ayahsBySurah.get(surahNumber);
  if (!edition || !ayahs) {
    res.status(404).json({ error: 'Tafsir edition or Surah not found.' });
    return;
  }
  res.json({
    edition,
    surahNumber,
    entries: ayahs.map((a) => ({
      ayahId: a.id,
      numberInSurah: a.numberInSurah,
      text: quranCorpus.getTafsirText(edition.id, a.id) || '',
    })),
  });
});

router.get('/:editionId/ayah/:ayahNumber', (req, res) => {
  const { editionId } = req.params;
  const ayahId = Number(req.params.ayahNumber);
  const edition = quranCorpus.tafsirEditions.find((e) => e.id === editionId && e.isActive);
  const ayah = quranCorpus.ayahById.get(ayahId);
  if (!edition || !ayah) {
    res.status(404).json({ error: 'Tafsir edition or Ayah not found.' });
    return;
  }
  res.json({
    edition,
    ayahId,
    text: quranCorpus.getTafsirText(edition.id, ayah.id) || '',
  });
});

export default router;
