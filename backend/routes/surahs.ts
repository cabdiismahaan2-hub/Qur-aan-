import { Router } from 'express';
import { quranCorpus } from '../db/quranCorpus.ts';

const router = Router();

router.get('/', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const revelation = String(req.query.revelation || '').trim();

  let list = quranCorpus.surahs;
  if (q) {
    list = list.filter(
      (s) =>
        s.englishName.toLowerCase().includes(q) ||
        s.englishMeaning.toLowerCase().includes(q) ||
        s.name.includes(q) ||
        String(s.number) === q,
    );
  }
  if (revelation === 'Meccan' || revelation === 'Medinan') {
    list = list.filter((s) => s.revelationType === revelation);
  }

  res.json({
    total: list.length,
    surahs: list,
    attribution: 'AlQuran Cloud Verified Uthmani Text (quran-uthmani)',
  });
});

router.get('/juz/:juzNumber', (req, res) => {
  const juzNumber = Number(req.params.juzNumber);
  if (!Number.isInteger(juzNumber) || juzNumber < 1 || juzNumber > 30) {
    res.status(400).json({ error: 'Juz number must be between 1 and 30.' });
    return;
  }
  const translations = String(req.query.translations || 'en.sahih,so.abduh')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const tafsirId = req.query.tafsir ? String(req.query.tafsir).trim() : undefined;

  const ayahs = (quranCorpus.ayahsByJuz.get(juzNumber) || []).map((a) =>
    quranCorpus.enrichAyah(a, translations, tafsirId),
  );
  res.json({ juzNumber, count: ayahs.length, ayahs });
});

router.get('/hizb/:hizbNumber', (req, res) => {
  const hizbNumber = Number(req.params.hizbNumber);
  if (!Number.isInteger(hizbNumber) || hizbNumber < 1 || hizbNumber > 60) {
    res.status(400).json({ error: 'Hizb number must be between 1 and 60.' });
    return;
  }
  const translations = String(req.query.translations || 'en.sahih,so.abduh')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const tafsirId = req.query.tafsir ? String(req.query.tafsir).trim() : undefined;

  const ayahs = (quranCorpus.ayahsByHizb.get(hizbNumber) || []).map((a) =>
    quranCorpus.enrichAyah(a, translations, tafsirId),
  );
  res.json({ hizbNumber, count: ayahs.length, ayahs });
});

router.get('/page/:pageNumber', (req, res) => {
  const pageNumber = Number(req.params.pageNumber);
  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 604) {
    res.status(400).json({ error: 'Page number must be between 1 and 604.' });
    return;
  }
  const translations = String(req.query.translations || 'en.sahih,so.abduh')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const tafsirId = req.query.tafsir ? String(req.query.tafsir).trim() : undefined;

  const ayahs = (quranCorpus.ayahsByPage.get(pageNumber) || []).map((a) =>
    quranCorpus.enrichAyah(a, translations, tafsirId),
  );
  res.json({ pageNumber, count: ayahs.length, ayahs });
});

router.get('/:number', (req, res) => {
  const surahNumber = Number(req.params.number);
  const surah = quranCorpus.surahMap.get(surahNumber);
  if (!surah) {
    res.status(404).json({ error: 'Surah not found. Valid range is 1 to 114.' });
    return;
  }

  const translations = String(req.query.translations || 'en.sahih,so.abduh')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const tafsirId = req.query.tafsir ? String(req.query.tafsir).trim() : undefined;
  const page = Math.max(1, Number(req.query.page || 1));
  const limit = Math.min(300, Math.max(1, Number(req.query.limit || 300)));

  const allAyahs = quranCorpus.ayahsBySurah.get(surahNumber) || [];
  const offset = (page - 1) * limit;
  const paged = allAyahs.slice(offset, offset + limit).map((a) =>
    quranCorpus.enrichAyah(a, translations, tafsirId),
  );

  res.json({
    surah,
    pagination: {
      page,
      limit,
      total: allAyahs.length,
      totalPages: Math.ceil(allAyahs.length / limit),
    },
    ayahs: paged,
  });
});

export default router;
