import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';
import { store } from '../db/store.ts';

const router = Router();

router.get('/', async (_req, res, next) => {
  try {
    const allEditions = await store.listTafsirEditions();
    const editions = allEditions.filter((e) => e.isActive);
    res.json({ editions });
  } catch (err) {
    next(err);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const editionId = String(req.query.editionId || 'ar.muyassar').trim();
    if (q.length < 2 || q.length > 120) {
      res.status(400).json({ error: 'Search query must be between 2 and 120 characters.' });
      return;
    }
    const allEditions = await store.listTafsirEditions();
    const edition = allEditions.find((e) => e.id === editionId && e.isActive);
    if (!edition) {
      res.status(404).json({ error: 'Tafsir edition not found.' });
      return;
    }

    const rawPage = Number(req.query.page ?? 1);
    const rawLimit = Number(req.query.limit ?? 15);
    const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
    const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(30, Math.floor(rawLimit)) : 15;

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
    const allEditions = await store.listTafsirEditions();
    const edition = allEditions.find((e) => e.id === editionId && e.isActive);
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
    const allEditions = await store.listTafsirEditions();
    const edition = allEditions.find((e) => e.id === editionId && e.isActive);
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
  } catch (err) {
    next(err);
  }
});

export default router;
