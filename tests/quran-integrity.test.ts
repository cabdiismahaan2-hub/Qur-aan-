import { describe, expect, it } from 'vitest';
import { quranCorpus } from '../backend/db/quranCorpus.ts';

describe('Holy Quran Corpus, Translations & Tafsir Integrity', () => {
  it('contains exact 114 Surahs and 6,236 Ayahs with zero duplicates or gaps', () => {
    expect(quranCorpus.surahs).toHaveLength(114);
    expect(quranCorpus.ayahs).toHaveLength(6236);

    const seenSurahNumbers = new Set<number>();
    const seenGlobalAyahIds = new Set<number>();

    for (let i = 0; i < quranCorpus.surahs.length; i += 1) {
      const s = quranCorpus.surahs[i];
      expect(s.number).toBe(i + 1);
      expect(seenSurahNumbers.has(s.number)).toBe(false);
      seenSurahNumbers.add(s.number);

      const surahAyahs = quranCorpus.ayahsBySurah.get(s.number) || [];
      expect(surahAyahs).toHaveLength(s.ayahCount);
      for (let j = 0; j < surahAyahs.length; j += 1) {
        expect(surahAyahs[j].numberInSurah).toBe(j + 1);
      }
    }

    for (let i = 0; i < quranCorpus.ayahs.length; i += 1) {
      const a = quranCorpus.ayahs[i];
      expect(a.id).toBe(i + 1);
      expect(seenGlobalAyahIds.has(a.id)).toBe(false);
      seenGlobalAyahIds.add(a.id);

      // Authentic Arabic Uthmani script must be non-empty and free of BOM
      expect(a.textUthmani.trim().length).toBeGreaterThan(0);
      expect(a.textUthmani.startsWith('\uFEFF')).toBe(false);
      expect(/[\u0600-\u06FF]/.test(a.textUthmani)).toBe(true);
    }
  });

  it('verifies complete Juz (1..30), Hizb (1..60), Page (1..604), and Sajdah metadata', () => {
    for (let juz = 1; juz <= 30; juz += 1) {
      expect((quranCorpus.ayahsByJuz.get(juz) || []).length).toBeGreaterThan(0);
    }
    for (let hizb = 1; hizb <= 60; hizb += 1) {
      expect((quranCorpus.ayahsByHizb.get(hizb) || []).length).toBeGreaterThan(0);
    }
    for (let page = 1; page <= 604; page += 1) {
      expect((quranCorpus.ayahsByPage.get(page) || []).length).toBeGreaterThan(0);
    }
    const sajdaAyahs = quranCorpus.ayahs.filter((a) => a.sajda);
    expect(sajdaAyahs).toHaveLength(15);
  });

  it('verifies complete Somali, English, and Arabic Tafsir coverage and source attributions', () => {
    expect(quranCorpus.translationEditions.map((e) => e.id)).toEqual([
      'en.sahih',
      'en.itani',
      'so.abduh',
    ]);
    expect(quranCorpus.tafsirEditions.map((e) => e.id)).toEqual(['ar.muyassar', 'ar.jalalayn']);

    for (const ed of quranCorpus.translationEditions) {
      expect(ed.source.trim().length).toBeGreaterThan(0);
      expect(ed.author.trim().length).toBeGreaterThan(0);
      for (const ayah of quranCorpus.ayahs) {
        const txt = quranCorpus.getTranslationText(ed.id, ayah.id);
        expect(txt && txt.trim().length > 0).toBe(true);
      }
    }

    for (const ed of quranCorpus.tafsirEditions) {
      expect(ed.source.trim().length).toBeGreaterThan(0);
      for (const ayah of quranCorpus.ayahs) {
        const txt = quranCorpus.getTafsirText(ed.id, ayah.id);
        expect(txt && txt.trim().length > 0).toBe(true);
      }
    }
  });
});
