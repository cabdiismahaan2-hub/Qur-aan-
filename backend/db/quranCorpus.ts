import fs from 'fs';
import path from 'path';
import type { AyahItem, EditionMeta, ReciterInfo, RevelationType, SurahSummary } from '../../shared/types.ts';

interface RawQuranFile {
  surahs: Array<{
    number: number;
    name: string;
    englishName: string;
    englishNameTranslation: string;
    revelationType: RevelationType;
    ayahs: Array<{
      number: number;
      text: string;
      numberInSurah: number;
      juz: number;
      manzil: number;
      page: number;
      ruku: number;
      hizbQuarter: number;
      sajda: boolean | { id: number; recommended: boolean; obligatory: boolean };
    }>;
  }>;
}

function loadJson(filename: string): RawQuranFile {
  const filePath = path.resolve(process.cwd(), 'database', 'seed-data', filename);
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as RawQuranFile;
}

class QuranCorpus {
  readonly surahs: SurahSummary[] = [];
  readonly surahMap = new Map<number, SurahSummary>();
  readonly ayahs: AyahItem[] = [];
  readonly ayahById = new Map<number, AyahItem>();
  readonly ayahsBySurah = new Map<number, AyahItem[]>();
  readonly ayahsByJuz = new Map<number, AyahItem[]>();
  readonly ayahsByHizb = new Map<number, AyahItem[]>();
  readonly ayahsByPage = new Map<number, AyahItem[]>();

  private translationTexts = new Map<string, Map<number, string>>();
  private tafsirTexts = new Map<string, Map<number, string>>();

  readonly translationEditions: EditionMeta[] = [
    {
      id: 'en.sahih',
      language: 'en',
      languageName: 'English',
      name: 'Saheeh International',
      author: 'Saheeh International',
      source: 'AlQuran Cloud Verified Edition (en.sahih)',
      isActive: true,
    },
    {
      id: 'en.itani',
      language: 'en',
      languageName: 'English',
      name: 'The Clear Quran',
      author: 'Talal Itani',
      source: 'AlQuran Cloud Verified Edition (en.itani)',
      isActive: true,
    },
    {
      id: 'so.abduh',
      language: 'so',
      languageName: 'Somali',
      name: 'Tarjumada Soomaaliga',
      author: 'Mahmud Muhammad Abduh',
      source: 'AlQuran Cloud Verified Edition (so.abduh)',
      isActive: true,
    },
  ];

  readonly tafsirEditions: EditionMeta[] = [
    {
      id: 'ar.muyassar',
      language: 'ar',
      languageName: 'العربية',
      name: 'التفسير الميسر',
      author: 'مجمع الملك فهد لطباعة المصحف الشريف',
      source: 'King Fahad Complex via AlQuran Cloud (ar.muyassar)',
      isActive: true,
    },
    {
      id: 'ar.jalalayn',
      language: 'ar',
      languageName: 'العربية',
      name: 'تفسير الجلالين',
      author: 'جلال الدين المحلي وجلال الدين السيوطي',
      source: 'AlQuran Cloud Verified Edition (ar.jalalayn)',
      isActive: true,
    },
  ];

  readonly reciters: ReciterInfo[] = [
    {
      id: 'ar.alafasy',
      name: 'Mishary Rashid Alafasy',
      arabicName: 'مشاري راشد العفاسي',
      style: 'Murattal',
      bitrate: 128,
      audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.alafasy',
      surahAudioBaseUrl: 'https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy',
      surahAudioSupported: true,
      sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
      isActive: true,
    },
    {
      id: 'ar.abdulbasitmurattal',
      name: 'Abdul Basit Abdul Samad',
      arabicName: 'عبد الباسط عبد الصمد',
      style: 'Murattal',
      bitrate: 64,
      audioBaseUrl: 'https://cdn.islamic.network/quran/audio/64/ar.abdulbasitmurattal',
      surahAudioBaseUrl: 'https://cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal',
      surahAudioSupported: true,
      sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
      isActive: true,
    },
    {
      id: 'ar.husary',
      name: 'Mahmoud Khalil Al-Husary',
      arabicName: 'محمود خليل الحصري',
      style: 'Murattal',
      bitrate: 128,
      audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.husary',
      surahAudioBaseUrl: null,
      surahAudioSupported: false,
      sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
      isActive: true,
    },
    {
      id: 'ar.minshawi',
      name: 'Mohamed Siddiq El-Minshawi',
      arabicName: 'محمد صديق المنشاوي',
      style: 'Murattal',
      bitrate: 128,
      audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.minshawi',
      surahAudioBaseUrl: null,
      surahAudioSupported: false,
      sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
      isActive: true,
    },
    {
      id: 'ar.mahermuaiqly',
      name: 'Maher Al Muaiqly',
      arabicName: 'ماهر المعيقلي',
      style: 'Murattal',
      bitrate: 128,
      audioBaseUrl: 'https://cdn.islamic.network/quran/audio/128/ar.mahermuaiqly',
      surahAudioBaseUrl: null,
      surahAudioSupported: false,
      sourceAttribution: 'Islamic Network CDN (cdn.islamic.network)',
      isActive: true,
    },
  ];

  constructor() {
    const uthmani = loadJson('quran-uthmani.json');
    for (const s of uthmani.surahs) {
      const firstAyah = s.ayahs[0];
      const summary: SurahSummary = {
        number: s.number,
        name: s.name,
        englishName: s.englishName,
        englishMeaning: s.englishNameTranslation,
        revelationType: s.revelationType,
        ayahCount: s.ayahs.length,
        startPage: firstAyah?.page ?? 1,
        startJuz: firstAyah?.juz ?? 1,
      };
      this.surahs.push(summary);
      this.surahMap.set(s.number, summary);

      const surahAyahs: AyahItem[] = [];
      for (const a of s.ayahs) {
        const item: AyahItem = {
          id: a.number,
          surahNumber: s.number,
          surahName: s.name,
          surahEnglishName: s.englishName,
          numberInSurah: a.numberInSurah,
          textUthmani: a.text.replace(/^\uFEFF/, ''),
          juz: a.juz,
          manzil: a.manzil,
          page: a.page,
          ruku: a.ruku,
          hizbQuarter: a.hizbQuarter,
          sajda: Boolean(a.sajda),
        };
        this.ayahs.push(item);
        this.ayahById.set(item.id, item);
        surahAyahs.push(item);

        const juzList = this.ayahsByJuz.get(item.juz) || [];
        juzList.push(item);
        this.ayahsByJuz.set(item.juz, juzList);

        const hizbNumber = Math.ceil(item.hizbQuarter / 4);
        const hizbList = this.ayahsByHizb.get(hizbNumber) || [];
        hizbList.push(item);
        this.ayahsByHizb.set(hizbNumber, hizbList);

        const pageList = this.ayahsByPage.get(item.page) || [];
        pageList.push(item);
        this.ayahsByPage.set(item.page, pageList);
      }
      this.ayahsBySurah.set(s.number, surahAyahs);
    }

    this.loadTranslation('en.sahih', 'en-sahih.json');
    this.loadTranslation('en.itani', 'en-itani.json');
    this.loadTranslation('so.abduh', 'so-abduh.json');
    this.loadTafsir('ar.muyassar', 'ar-muyassar.json');
    this.loadTafsir('ar.jalalayn', 'ar-jalalayn.json');
  }

  private loadTranslation(editionId: string, filename: string) {
    const data = loadJson(filename);
    const map = new Map<number, string>();
    for (const s of data.surahs) {
      for (const a of s.ayahs) {
        map.set(a.number, a.text);
      }
    }
    this.translationTexts.set(editionId, map);
  }

  private loadTafsir(editionId: string, filename: string) {
    const data = loadJson(filename);
    const map = new Map<number, string>();
    for (const s of data.surahs) {
      for (const a of s.ayahs) {
        map.set(a.number, a.text);
      }
    }
    this.tafsirTexts.set(editionId, map);
  }

  getTranslationText(editionId: string, ayahId: number): string | undefined {
    return this.translationTexts.get(editionId)?.get(ayahId);
  }

  getTafsirText(editionId: string, ayahId: number): string | undefined {
    return this.tafsirTexts.get(editionId)?.get(ayahId);
  }

  enrichAyah(ayah: AyahItem, translationIds: string[], tafsirId?: string): AyahItem {
    const translations: Record<string, string> = {};
    for (const edId of translationIds) {
      const txt = this.getTranslationText(edId, ayah.id);
      if (txt) translations[edId] = txt;
    }

    let tafsir: AyahItem['tafsir'] = null;
    if (tafsirId) {
      const ed = this.tafsirEditions.find((t) => t.id === tafsirId && t.isActive);
      const txt = this.getTafsirText(tafsirId, ayah.id);
      if (ed && txt) {
        tafsir = {
          editionId: ed.id,
          editionName: ed.name,
          author: ed.author,
          text: txt,
        };
      }
    }

    return {
      ...ayah,
      translations,
      tafsir,
    };
  }

  getAyahBySurahAndNumber(surahNumber: number, ayahNumber: number): AyahItem | undefined {
    const list = this.ayahsBySurah.get(surahNumber);
    if (!list) return undefined;
    return list.find((a) => a.numberInSurah === ayahNumber);
  }
}

export const quranCorpus = new QuranCorpus();
