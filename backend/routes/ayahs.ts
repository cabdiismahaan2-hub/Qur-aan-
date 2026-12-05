import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';

const router = Router();

router.get('/daily', (_req, res) => {
  // Deterministic daily ayah derived from UTC calendar date
  const now = new Date();
  const daySeed = Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 86400000);
  const index = daySeed % quranCorpus.ayahs.length;
  const baseAyah = quranCorpus.ayahs[index];
  const enriched = quranCorpus.enrichAyah(baseAyah, ['en.sahih', 'so.abduh'], 'ar.muyassar');
  const surah = quranCorpus.surahMap.get(baseAyah.surahNumber);

  res.json({
    date: now.toISOString().slice(0, 10),
    surah,
    ayah: enriched,
  });
});

router.get('/search', (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) {
    res.status(400).json({ error: 'Search query must be at least 2 characters.' });
    return;
  }
  const edition = String(req.query.edition || 'en.sahih').trim();
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(50, Math.max(1, Number(req.query.limit || 20)));
  const lowerQ = q.toLowerCase();

  // Strip Arabic diacritics for flexible Arabic search without altering stored Uthmani text
  const normalizeArabic = (str: string) =>
    str.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '');
  const normalizedQ = normalizeArabic(q);

  const matches = quranCorpus.ayahs.filter((a) => {
    if (normalizeArabic(a.textUthmani).includes(normalizedQ)) return true;
    const tr = quranCorpus.getTranslationText(edition, a.id);
    if (tr && tr.toLowerCase().includes(lowerQ)) return true;
    const so = quranCorpus.getTranslationText('so.abduh', a.id);
    return Boolean(so && so.toLowerCase().includes(lowerQ));
  });

  const offset = (page - 1) * limit;
  const results = matches
    .slice(offset, offset + limit)
    .map((a) => quranCorpus.enrichAyah(a, [edition, 'so.abduh', 'en.sahih']));

  res.json({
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

router.get('/global/:ayahNumber', (req, res) => {
  const id = Number(req.params.ayahNumber);
  const ayah = quranCorpus.ayahById.get(id);
  if (!ayah) {
    res.status(404).json({ error: 'Ayah not found. Valid global range is 1 to 6236.' });
    return;
  }
  const translations = String(req.query.translations || 'en.sahih,so.abduh').split(',').filter(Boolean);
  const tafsirId = req.query.tafsir ? String(req.query.tafsir) : 'ar.muyassar';
  res.json({ ayah: quranCorpus.enrichAyah(ayah, translations, tafsirId) });
});

router.get('/:surahNumber/:ayahNumber', (req, res) => {
  const surahNumber = Number(req.params.surahNumber);
  const ayahNumber = Number(req.params.ayahNumber);
  const ayah = quranCorpus.getAyahBySurahAndNumber(surahNumber, ayahNumber);
  if (!ayah) {
    res.status(404).json({ error: 'Ayah not found for the specified Surah.' });
    return;
  }
  const translations = String(req.query.translations || 'en.sahih,so.abduh').split(',').filter(Boolean);
  const tafsirId = req.query.tafsir ? String(req.query.tafsir) : 'ar.muyassar';
  res.json({ ayah: quranCorpus.enrichAyah(ayah, translations, tafsirId) });
});

export default router;
